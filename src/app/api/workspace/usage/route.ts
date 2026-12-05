import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Plan = "free" | "pro" | "cabinet";

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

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
      // Aucun compte : usage nul, plan gratuit par défaut.
      return NextResponse.json({
        plan: "free",
        usage: 0,
        limit: 5,
      });
    }

    const { data: workspace, error: wsError } = await supabaseAdmin
      .from("user_workspaces")
      .select("workspace_data")
      .eq("user_id", found.id)
      .limit(1);

    if (wsError) throw wsError;

    const raw =
      workspace?.[0]?.workspace_data &&
      typeof workspace[0].workspace_data === "object"
        ? (workspace[0].workspace_data as Record<string, unknown>)
        : {};

    const plan =
      raw.plan === "free" || raw.plan === "pro" || raw.plan === "cabinet"
        ? (raw.plan as Plan)
        : "free";

    const monthlyCount =
      typeof raw.monthlyAnalysisCount === "object" &&
      raw.monthlyAnalysisCount !== null &&
      !Array.isArray(raw.monthlyAnalysisCount)
        ? (raw.monthlyAnalysisCount as Record<string, number>)[
            getCurrentMonthKey()
          ] || 0
        : 0;

    const limit =
      plan === "cabinet"
        ? Infinity
        : plan === "pro"
        ? 50
        : 5;

    return NextResponse.json({
      plan,
      usage: monthlyCount,
      limit,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur serveur" },
      { status: 500 }
    );
  }
}
