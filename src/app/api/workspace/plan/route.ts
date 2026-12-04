import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Plan = "free" | "pro" | "cabinet";

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json(
        { error: "Paramètre e-mail requis" },
        { status: 400 }
      );
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: "Configuration serveur manquante" },
        { status: 500 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const supabaseAdmin = createAdminClient();

    const { data: usersData, error: listError } =
      await supabaseAdmin.auth.admin.listUsers();

    if (listError) throw listError;

    const found = (usersData?.users ?? []).find(
      (u: { email?: string | null }) =>
        u.email?.trim().toLowerCase() === normalizedEmail
    );

    if (!found || !found.id) {
      return NextResponse.json({
        plan: "free",
      });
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

    return NextResponse.json({
      plan: validPlan,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur serveur" },
      { status: 500 }
    );
  }
}
