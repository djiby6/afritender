import { NextRequest, NextResponse } from "next/server";
import {
  analyzeTenderDocument,
  DocumentAnalysisSchema,
  OrganizationProfile,
} from "@/lib/ai/tender-analyzer";
import { createServerClient } from "@/lib/supabase/server";
import { createRateLimiter, extractIp } from "@/lib/rate-limit";

type ServerClient = Awaited<ReturnType<typeof createServerClient>>;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo
const MAX_EXTRACTED_CHARS = 200_000;
const PDF_PARSE_TIMEOUT_MS = 15_000;

const PDF_MAGIC = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D]); // "%PDF-"

const analyzeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  keyPrefix: "api:tenders:analyze",
  message: "Trop d'analyses en cours, veuillez réessayer plus tard.",
});

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Extraction timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function isPdfBuffer(buffer: Buffer): boolean {
  if (buffer.length < PDF_MAGIC.length) return false;
  for (let i = 0; i < PDF_MAGIC.length; i++) {
    if (buffer[i] !== PDF_MAGIC[i]) return false;
  }
  return true;
}

function looksLikeValidText(buffer: Buffer): boolean {
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const text = decoder.decode(buffer);
  if (text.length === 0) return false;
  let controlChars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 32 && code !== 10 && code !== 13 && code !== 9) {
      controlChars++;
    }
  }
  return controlChars / text.length < 0.3;
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfParse = require("pdf-parse");
  const data = await withTimeout(
    new Promise<{ text: string }>((resolve, reject) => {
      pdfParse(buffer)
        .then((res: { text: string }) => resolve(res))
        .catch(reject);
    }),
    PDF_PARSE_TIMEOUT_MS
  );
  return (data.text || "").slice(0, MAX_EXTRACTED_CHARS);
}

async function extractTextFromTxtBuffer(buffer: Buffer): Promise<string> {
  const decoder = new TextDecoder("utf-8", { fatal: false });
  return decoder.decode(buffer).slice(0, MAX_EXTRACTED_CHARS);
}

async function resolveOrganizationId(
  supabase: ServerClient,
  userId: string
): Promise<string | null> {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", userId)
    .single();

  if (error || !profile) return null;
  return (profile.organization_id as string | null) ?? null;
}

async function ensureOrganizationAndProfile(
  supabase: ServerClient,
  user: { id: string; email: string | null },
  orgProfile: OrganizationProfile
): Promise<string | null> {
  const existingOrgId = await resolveOrganizationId(supabase, user.id);
  if (existingOrgId) return existingOrgId;

  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .insert({
      name: orgProfile.organizationName || "Organisation",
      country: orgProfile.country,
      sector: orgProfile.sector,
      annual_revenue: orgProfile.annualRevenue ?? null,
      currency: orgProfile.currency,
      certifications: orgProfile.certifications || [],
    })
    .select("id")
    .single();

  if (orgError || !org) return null;

  const { error: profileError } = await supabase
    .from("profiles")
    .upsert({
      id: user.id,
      organization_id: org.id,
      full_name: user.email || "Utilisateur",
      role: "user",
    });

  if (profileError) return null;

  return org.id as string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const contentType = req.headers.get("content-type") ?? "";

    let rawText = "";
    let orgProfile: OrganizationProfile | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const profileRaw = formData.get("profile") as string | null;

      if (profileRaw) {
        try {
          const parsed = JSON.parse(profileRaw) as Partial<OrganizationProfile>;
          orgProfile = {
            organizationName: parsed.organizationName || "",
            country: parsed.country || "",
            sector: parsed.sector || "",
            annualRevenue: parsed.annualRevenue,
            currency: parsed.currency || "XOF",
            certifications: parsed.certifications || [],
          };
        } catch {
          orgProfile = null;
        }
      }

      if (file) {
        // 1. Limite de taille déclarée par le navigateur
        if (typeof file.size === "number" && file.size > MAX_FILE_SIZE) {
          return NextResponse.json(
            { error: `Fichier trop volumineux (${Math.round(file.size / 1024 / 1024)} Mo). Limite : 10 Mo.` },
            { status: 413 }
          );
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        // 2. Limite de taille réelle du buffer lu
        if (buffer.byteLength > MAX_FILE_SIZE) {
          return NextResponse.json(
            { error: "Fichier trop volumineux. Limite : 10 Mo." },
            { status: 413 }
          );
        }

        const fileName = (file.name || "").toLowerCase();

        if (fileName.endsWith(".pdf")) {
          // 3. Vérification des magic bytes PDF
          if (!isPdfBuffer(buffer)) {
            return NextResponse.json(
              { error: "Le fichier ne semble pas être un PDF valide." },
              { status: 415 }
            );
          }
          rawText = await extractTextFromPdfBuffer(buffer);
        } else if (fileName.endsWith(".txt")) {
          // 3. Vérification que le contenu est du texte lisible
          if (!looksLikeValidText(buffer)) {
            return NextResponse.json(
              { error: "Le fichier texte ne semble pas lisible ou encodé en UTF-8." },
              { status: 415 }
            );
          }
          rawText = await extractTextFromTxtBuffer(buffer);
        } else {
          return NextResponse.json(
            { error: "Type de fichier non supporté. Utilisez un PDF ou un fichier texte (.txt)." },
            { status: 415 }
          );
        }

        if (!rawText || rawText.trim().length < 10) {
          return NextResponse.json(
            { error: "Aucun texte exploitable n'a pu être extrait du fichier." },
            { status: 400 }
          );
        }
      } else if (formData.get("text")) {
        rawText = String(formData.get("text"));
      }
    } else {
      const body = (await req.json()) as {
        rawText?: string;
        text?: string;
        profile?: Partial<OrganizationProfile>;
      };
      rawText = body.rawText || body.text || "";
      if (body.profile) {
        orgProfile = {
          organizationName: body.profile.organizationName || "",
          country: body.profile.country || "",
          sector: body.profile.sector || "",
          annualRevenue: body.profile.annualRevenue,
          currency: body.profile.currency || "XOF",
          certifications: body.profile.certifications || [],
        };
      }
    }

    if (!rawText || rawText.trim().length === 0) {
      return NextResponse.json(
        { error: "Aucun texte fourni pour l'analyse." },
        { status: 400 }
      );
    }

    const profile: OrganizationProfile = orgProfile ?? {
      organizationName: "Entreprise démo",
      country: "Sénégal",
      sector: "BTP",
      currency: "XOF",
    };

    const analysis = await analyzeTenderDocument(rawText, profile);
    const validated = DocumentAnalysisSchema.parse(analysis);

    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Non authentifié" },
        { status: 401 }
      );
    }

    const ip = extractIp(req);
    const analyzeLimitResult = await analyzeLimiter(req, `${ip}:${user.id}`);
    if (!analyzeLimitResult.success) {
      console.error(
        "[tenders/analyze POST] Rate limit dépassé pour user",
        user.id,
        "IP:",
        ip
      );
      return NextResponse.json(
        { error: "Trop d'analyses en cours, veuillez réessayer plus tard." },
        { status: 429 }
      );
    }

    const organizationId = await ensureOrganizationAndProfile(
      supabase,
      { id: user.id, email: user.email ?? null },
      profile
    );

    if (!organizationId) {
      console.error(
        "[tenders/analyze POST] Impossible de résoudre l'organisation de l'utilisateur"
      );
      return NextResponse.json(
        { error: "Erreur serveur" },
        { status: 500 }
      );
    }

    let tenderId: string | null = null;

    const keyInformation = validated.keyInformation as Record<string, unknown>;
    const { data: tender, error: tenderError } = await supabase
      .from("tenders")
      .insert({
        organization_id: organizationId,
        title:
          (keyInformation.contractingAuthority as string | undefined) ||
          "Appel d'offres",
        reference_number: (keyInformation.referenceNumber as
          | string
          | undefined) ?? null,
        authority_name: (keyInformation.contractingAuthority as
          | string
          | undefined) ?? null,
        country:
          (keyInformation.country as string | undefined) || profile.country,
        sector: profile.sector,
        budget_estimate: null,
        currency: profile.currency,
        submission_deadline: (keyInformation.submissionDeadline as
          | string
          | undefined) ?? null,
        guarantee_amount: null,
        file_url: null,
        raw_text: rawText,
        status: "analyzed",
      })
      .select("id")
      .single();

    if (tenderError) {
      console.error(
        "[tenders/analyze POST] Erreur insertion tender:",
        tenderError
      );
      return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }

    if (tender) {
      tenderId = tender.id;

      const eligibilityCriteria = {
        goNoGoScore: validated.goNoGoScore,
        recommendation: validated.recommendation,
        minAnnualRevenue: keyInformation.minAnnualRevenue,
      };

      const requiredDocuments = (validated.administrativeChecklist as
        | unknown[]
        | undefined) || [];
      const disqualifyingClauses = (
        validated.alerts as unknown as Array<{ type: string; title: string }>
      )
        ?.filter((a) => a.type === "eliminatory_clause")
        .map((a) => a.title) || [];

      const financialRequirements = {
        bidGuarantee: keyInformation.bidGuarantee,
        minAnnualRevenue: keyInformation.minAnnualRevenue,
      };

      const { error: analysisInsertError } = await supabase
        .from("tender_analyses")
        .insert({
          tender_id: tenderId,
          go_no_go_score: validated.goNoGoScore,
          recommendation: validated.recommendation,
          executive_summary: validated.executiveSummary,
          eligibility_criteria: eligibilityCriteria,
          required_documents: requiredDocuments,
          disqualifying_clauses: disqualifyingClauses,
          financial_requirements: financialRequirements,
        });

      if (analysisInsertError) {
        console.error(
          "[tenders/analyze POST] Erreur insertion analyse:",
          analysisInsertError
        );
        return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      analysis: validated,
      tenderId,
      organizationId,
    });
  } catch (error) {
    console.error("[tenders/analyze POST] Erreur interne:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'analyse de l'appel d'offre." },
      { status: 500 }
    );
  }
}
