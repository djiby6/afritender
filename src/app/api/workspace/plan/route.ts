import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Plan = "free" | "pro" | "cabinet";

async function resolveAuthenticatedEmail(
  req: NextRequest
): Promise<{
  email: string;
  error?: { status: number; message: string };
}> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return { email: "", error: { status: 401, message: "Non authentifié" } };
  }

  const sessionEmail = user.email.trim().toLowerCase();
  const { searchParams } = new URL(req.url);
  const provided = searchParams.get("email")?.trim();

  if (provided && provided.toLowerCase() !== sessionEmail) {
    return {
      email: sessionEmail,
      error: { status: 403, message: "Accès interdit à ce compte" },
    };
  }

  return { email: provided || sessionEmail };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await resolveAuthenticatedEmail(req);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const normalizedEmail = auth.email.trim().toLowerCase();

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error("[workspace/plan] SUPABASE_SERVICE_ROLE_KEY manquant");
      return NextResponse.json(
        { error: "Configuration serveur manquante" },
        { status: 500 }
      );
    }

    const supabaseAdmin = createAdminClient();

    const { data: usersData, error: listError } =
      await supabaseAdmin.auth.admin.listUsers();

    if (listError) throw listError;

    const found = (usersData?.users ?? []).find(
      (u: { email?: string | null }) =>
        u.email?.trim().toLowerCase() === normalizedEmail
    );

    if (!found || !found.id) {
      return NextResponse.json({ plan: "free" });
    }

    const { data: workspace, error: wsError } = await supabaseAdmin
      .from("user_workspaces")
      .select("workspace_data")
      .eq("user_id", found.id)
      .limit(1);

    if (wsError) throw wsError;

    const plan =
      workspace?.[0]?.workspace_data &&
      typeof workspace[0].workspace_data === "object" &&
      "plan" in workspace[0].workspace_data
        ? (workspace[0].workspace_data as Record<string, unknown>).plan
        : "free";

    const validPlan =
      plan === "free" || plan === "pro" || plan === "cabinet"
        ? (plan as Plan)
        : "free";

    return NextResponse.json({ plan: validPlan });
  } catch (error) {
    console.error("[workspace/plan] Erreur interne:", error);
    const message = error instanceof Error ? error.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
