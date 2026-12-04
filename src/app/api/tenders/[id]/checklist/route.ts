import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { checkedDocuments } = body;

    const { data: tender, error } = await supabase
      .from("tenders")
      .select("organization_id")
      .eq("id", id)
      .single();

    if (error || !tender) {
      return NextResponse.json({ error: "Appel d'offre introuvable" }, { status: 404 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("organization_id")
      .eq("id", user.id)
      .single();

    if (!profile || profile.organization_id !== tender.organization_id) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 403 });
    }

    const { data: analysis, error: analysisError } = await supabase
      .from("tender_analyses")
      .select("id")
      .eq("tender_id", id)
      .single();

    if (analysisError || !analysis) {
      return NextResponse.json({ error: "Analyse introuvable" }, { status: 404 });
    }

    const { error: updateError } = await supabase
      .from("tender_analyses")
      .update({
        required_documents: checkedDocuments,
      })
      .eq("id", analysis.id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Erreur serveur" }, { status: 500 });
  }
}
