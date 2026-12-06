import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Plan = "free" | "pro" | "cabinet";

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function readWorkspaceRaw(workspace: any[]): Record<string, unknown> {
  return workspace?.[0]?.workspace_data &&
    typeof workspace[0].workspace_data === "object"
    ? (workspace[0].workspace_data as Record<string, unknown>)
    : {};
}

function planFromRaw(raw: Record<string, unknown>): Plan {
  return raw.plan === "free" || raw.plan === "pro" || raw.plan === "cabinet"
    ? (raw.plan as Plan)
    : "free";
}

function limitForPlan(plan: Plan): number {
  return plan === "cabinet" ? Infinity : plan === "pro" ? 50 : 5;
}

function monthlyCountFromRaw(raw: Record<string, unknown>): number {
  const key = getCurrentMonthKey();
  return typeof raw.monthlyAnalysisCount === "object" &&
    raw.monthlyAnalysisCount !== null &&
    !Array.isArray(raw.monthlyAnalysisCount)
    ? (raw.monthlyAnalysisCount as Record<string, number>)[key] || 0
    : 0;
}

async function resolveUserByEmail(
  supabaseAdmin: ReturnType<typeof createAdminClient>,
  email: string
) {
  const { data: usersData, error: listError } =
    await supabaseAdmin.auth.admin.listUsers();
  if (listError) throw listError;
  return (usersData?.users ?? []).find(
    (u: { email?: string | null }) =>
      u.email?.trim().toLowerCase() === email
  );
}

function requireServiceRole(): NextResponse | null {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Configuration serveur manquante" },
      { status: 500 }
    );
  }
  return null;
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

    const configError = requireServiceRole();
    if (configError) return configError;

    const normalizedEmail = email.trim().toLowerCase();
    const supabaseAdmin = createAdminClient();

    const found = await resolveUserByEmail(supabaseAdmin, normalizedEmail);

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

    const raw = readWorkspaceRaw(workspace);
    const plan = planFromRaw(raw);

    return NextResponse.json({
      plan,
      usage: monthlyCountFromRaw(raw),
      limit: limitForPlan(plan),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur serveur" },
      { status: 500 }
    );
  }
}

/**
 * Incrémentation côté serveur et source de vérité du compteur mensuel.
 * Indépendante de l'état client (cloudUser / localStorage) : seule l'adresse
 * e-mail et la clé de service sont requises. Résiste aux suppressions de
 * dossiers (le compteur ne décrémente jamais) et aux rechargements (F5).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json(
        { error: "Paramètre e-mail requis" },
        { status: 400 }
      );
    }

    const configError = requireServiceRole();
    if (configError) return configError;

    const normalizedEmail = email.trim().toLowerCase();
    const supabaseAdmin = createAdminClient();

    const found = await resolveUserByEmail(supabaseAdmin, normalizedEmail);

    if (!found || !found.id) {
      return NextResponse.json({
        plan: "free",
        usage: 0,
        limit: 5,
      });
    }

    const monthKey = getCurrentMonthKey();
    const { data: workspace, error: wsError } = await supabaseAdmin
      .from("user_workspaces")
      .select("workspace_data")
      .eq("user_id", found.id)
      .limit(1);

    if (wsError) throw wsError;

    const raw = readWorkspaceRaw(workspace);
    const plan = planFromRaw(raw);
    const stored = monthlyCountFromRaw(raw);
    const nextUsage = stored + 1;

    const existingCounts =
      typeof raw.monthlyAnalysisCount === "object" &&
      raw.monthlyAnalysisCount !== null &&
      !Array.isArray(raw.monthlyAnalysisCount)
        ? (raw.monthlyAnalysisCount as Record<string, number>)
        : {};

    const updatedData = {
      ...raw,
      monthlyAnalysisCount: {
        ...existingCounts,
        [monthKey]: nextUsage,
      },
    };

    const { error: upsertError } = await supabaseAdmin
      .from("user_workspaces")
      .upsert(
        {
          user_id: found.id,
          workspace_data: updatedData,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) throw upsertError;

    return NextResponse.json({
      plan,
      usage: nextUsage,
      limit: limitForPlan(plan),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Erreur serveur" },
      { status: 500 }
    );
  }
}
