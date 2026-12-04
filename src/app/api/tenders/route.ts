import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ tenders: [] });
    }

    const { data: tenders, error } = await supabase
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

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const mapped = (tenders || []).map((t: any) => ({
      id: t.id,
      title: t.title,
      reference_number: t.reference_number,
      authority_name: t.authority_name,
      country: t.country,
      status: t.status,
      go_no_go_score: t.tender_analyses?.[0]?.go_no_go_score ?? null,
      recommendation: t.tender_analyses?.[0]?.recommendation ?? null,
      created_at: t.created_at,
    }));

    return NextResponse.json({ tenders: mapped });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Erreur serveur" }, { status: 500 });
  }
}
