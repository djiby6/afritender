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

export async function PATCH(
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
    const body = await _req.json();
    const { checkedDocuments } = body as { checkedDocuments?: unknown };

    const { data: tender, error: tenderError } = await supabase
      .from("tenders")
      .select("id, organization_id")
      .eq("id", id)
      .eq("organization_id", organizationId)
      .single();

    if (tenderError || !tender) {
      return NextResponse.json(
        { error: "Appel d'offre introuvable" },
        { status: 404 }
      );
    }

    const { data: analysis, error: analysisError } = await supabase
      .from("tender_analyses")
      .select("id")
      .eq("tender_id", id)
      .single();

    if (analysisError || !analysis) {
      return NextResponse.json(
        { error: "Analyse introuvable" },
        { status: 404 }
      );
    }

    const { error: updateError } = await supabase
      .from("tender_analyses")
      .update({
        required_documents: checkedDocuments,
      })
      .eq("id", analysis.id);

    if (updateError) {
      console.error(
        "[tenders/[id]/checklist PATCH] Erreur mise à jour:",
        updateError
      );
      return NextResponse.json(
        { error: "Erreur serveur" },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[tenders/[id]/checklist PATCH] Erreur interne:", error);
    return NextResponse.json(
      { error: "Erreur serveur" },
      { status: 500 }
    );
  }
}
