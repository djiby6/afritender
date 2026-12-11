import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createServerClient>>;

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

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  void _req;
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const organizationId = await resolveOrganizationId(supabase, user.id);
    if (!organizationId) {
      return NextResponse.json(
        { error: "Appel d'offre introuvable" },
        { status: 404 }
      );
    }

    const { id } = await params;

    const { data: tender, error } = await supabase
      .from("tenders")
      .select(`
        *,
        tender_analyses (*)
      `)
      .eq("id", id)
      .eq("organization_id", organizationId)
      .single();

    if (error || !tender) {
      return NextResponse.json(
        { error: "Appel d'offre introuvable" },
        { status: 404 }
      );
    }

    const analysis = tender.tender_analyses?.[0];
    if (!analysis) {
      return NextResponse.json(
        { error: "Aucune analyse trouvée" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      tender: {
        id: tender.id,
        title: tender.title,
        reference_number: tender.reference_number,
        authority_name: tender.authority_name,
        country: tender.country,
        sector: tender.sector,
        status: tender.status,
        raw_text: tender.raw_text,
        created_at: tender.created_at,
      },
      analysis: {
        goNoGoScore: analysis.go_no_go_score,
        recommendation: analysis.recommendation,
        executiveSummary: analysis.executive_summary,
        keyInformation: {
          contractingAuthority: tender.authority_name,
          referenceNumber: tender.reference_number,
          country: tender.country,
          submissionDeadline: tender.submission_deadline,
          bidGuarantee: tender.guarantee_amount
            ? String(tender.guarantee_amount)
            : undefined,
          minAnnualRevenue:
            (analysis.eligibility_criteria as Record<string, unknown> | null)
              ?.minAnnualRevenue,
        },
        administrativeChecklist:
          (analysis.required_documents as unknown[] | null) || [],
        alerts:
          (analysis.disqualifying_clauses as string[] | null || []).map(
            (title: string) => ({
              type: "eliminatory_clause",
              title,
              description: "Clause éliminatoire détectée",
              severity: "high",
            })
          ),
        justification:
          (analysis.eligibility_criteria as
            | Record<string, unknown>
            | null)?.justification || "",
      },
    });
  } catch (error) {
    console.error("[tenders/[id] GET] Erreur interne:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}
