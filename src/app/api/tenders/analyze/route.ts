import { NextRequest, NextResponse } from "next/server";
import { analyzeTenderDocument, DocumentAnalysisSchema } from "@/lib/ai/tender-analyzer";
import { createServerClient } from "@/lib/supabase/server";

function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfParse = require("pdf-parse");
      pdfParse(buffer)
        .then((data: { text: string }) => resolve(data.text || ""))
        .catch(reject);
    } catch (err) {
      reject(err);
    }
  });
}

async function getOrganizationId(supabase: any, userId: string): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", userId)
    .single();
  return profile?.organization_id ?? null;
}

async function ensureOrganizationAndProfile(
  supabase: any,
  user: any,
  orgProfile: any
): Promise<string | null> {
  const existingOrgId = await getOrganizationId(supabase, user.id);
  if (existingOrgId) return existingOrgId;

  const { data: org, error: orgError } = await supabase
    .from("organizations")
    .insert({
      name: orgProfile.organizationName || "Organisation",
      country: orgProfile.country,
      sector: orgProfile.sector,
      annual_revenue: orgProfile.annualRevenue,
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

  return org.id;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const contentType = req.headers.get("content-type") ?? "";

    let rawText = "";
    let orgProfile: any = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      const profileRaw = formData.get("profile") as string | null;

      if (profileRaw) {
        try {
          orgProfile = JSON.parse(profileRaw);
        } catch {
          orgProfile = null;
        }
      }

      if (file) {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        rawText = await extractTextFromPdfBuffer(buffer);
      } else if (formData.get("text")) {
        rawText = String(formData.get("text"));
      }
    } else {
      const body = await req.json();
      rawText = body.rawText || body.text || "";
      orgProfile = body.profile || null;
    }

    if (!rawText || rawText.trim().length === 0) {
      return NextResponse.json({ error: "Aucun texte fourni pour l'analyse." }, { status: 400 });
    }

    const profile: any = orgProfile ?? {
      organizationName: "Entreprise démo",
      country: "Sénégal",
      sector: "BTP",
      currency: "XOF",
    };

    const analysis = await analyzeTenderDocument(rawText, profile);
    const validated = DocumentAnalysisSchema.parse(analysis);

    let tenderId: string | null = null;
    let organizationId: string | null = null;

    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (user) {
      organizationId = await ensureOrganizationAndProfile(supabase, user, profile);

      if (organizationId) {
        const keyInformation = validated.keyInformation || {};
        const { data: tender, error: tenderError } = await supabase
          .from("tenders")
          .insert({
            organization_id: organizationId,
            title: keyInformation.contractingAuthority || "Appel d'offres",
            reference_number: keyInformation.referenceNumber || null,
            authority_name: keyInformation.contractingAuthority || null,
            country: keyInformation.country || profile.country,
            sector: profile.sector,
            budget_estimate: null,
            currency: profile.currency,
            submission_deadline: keyInformation.submissionDeadline || null,
            guarantee_amount: null,
            file_url: null,
            raw_text: rawText,
            status: "analyzed",
          })
          .select("id")
          .single();

        if (!tenderError && tender) {
          tenderId = tender.id;

          const eligibilityCriteria = {
            goNoGoScore: validated.goNoGoScore,
            recommendation: validated.recommendation,
            minAnnualRevenue: keyInformation.minAnnualRevenue,
          };

          const requiredDocuments = validated.administrativeChecklist || [];
          const disqualifyingClauses = (validated.alerts || [])
            .filter((a: any) => a.type === "eliminatory_clause")
            .map((a: any) => a.title);

          const financialRequirements = {
            bidGuarantee: keyInformation.bidGuarantee,
            minAnnualRevenue: keyInformation.minAnnualRevenue,
          };

          await supabase.from("tender_analyses").insert({
            tender_id: tenderId,
            go_no_go_score: validated.goNoGoScore,
            recommendation: validated.recommendation,
            executive_summary: validated.executiveSummary,
            eligibility_criteria: eligibilityCriteria,
            required_documents: requiredDocuments,
            disqualifying_clauses: disqualifyingClauses,
            financial_requirements: financialRequirements,
          });
        }
      }
    }

    return NextResponse.json({
      success: true,
      analysis: validated,
      tenderId,
      organizationId,
    });
  } catch (error: any) {
    console.error("Analyze endpoint error:", error);
    return NextResponse.json(
      { error: error?.message || "Erreur lors de l'analyse de l'appel d'offre." },
      { status: 500 }
    );
  }
}
