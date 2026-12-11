import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createServerClient>>;

interface TenderRow {
  id: string;
  title: string;
  reference_number: string | null;
  authority_name: string | null;
  country: string | null;
  sector: string | null;
  status: string;
  created_at: string;
  tender_analyses?: Array<{
    go_no_go_score: number | null;
    recommendation: string | null;
    created_at: string;
  }> | null;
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

export async function GET(_req: NextRequest): Promise<NextResponse> {
  void _req;
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const organizationId = await resolveOrganizationId(supabase, user.id);

    let query = supabase
      .from("tenders")
      .select(`
        id,
        title,
        reference_number,
        authority_name,
        country,
        sector,
        status,
        created_at,
        tender_analyses (
          go_no_go_score,
          recommendation,
          created_at
        )
      `)
      .order("created_at", { ascending: false });

    if (organizationId) {
      query = query.eq("organization_id", organizationId);
    }

    const { data: tenders, error } = await query;

    if (error) {
      console.error("[tenders GET] Erreur base de données:", error);
      return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
    }

    const mapped = (tenders ?? []).map((t: TenderRow) => ({
      id: t.id,
      title: t.title,
      reference_number: t.reference_number,
      authority_name: t.authority_name,
      country: t.country,
      status: t.status,
      go_no_go_score:
        t.tender_analyses?.[0]?.go_no_go_score ?? null,
      recommendation:
        t.tender_analyses?.[0]?.recommendation ?? null,
      created_at: t.created_at,
    }));

    return NextResponse.json({ tenders: mapped });
  } catch (error) {
    console.error("[tenders GET] Erreur interne:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
