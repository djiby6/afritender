import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRateLimiter, extractIp } from "@/lib/rate-limit";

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
  const providedQuery = searchParams.get("email")?.trim();

  let providedBody: string | null = null;
  if (req.method === "POST") {
    try {
      const body = (await req.clone().json()) as { email?: string };
      providedBody = body?.email?.trim() || null;
    } catch {
      // Corps non-JSON ou absent : ignoré
    }
  }

  const provided = providedQuery || providedBody;

  if (provided && provided.toLowerCase() !== sessionEmail) {
    return {
      email: sessionEmail,
      error: { status: 403, message: "Accès interdit à ce compte" },
    };
  }

  return { email: provided || sessionEmail };
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function readWorkspaceRaw(workspace: { workspace_data?: unknown }[]): Record<string, unknown> {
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

const usageLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  keyPrefix: "api:workspace:usage",
  message: "Trop de requêtes de quota, veuillez réessayer plus tard.",
});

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

    const configError = requireServiceRole();
    if (configError) return configError;

    const supabaseAdmin = createAdminClient();

    const found = await resolveUserByEmail(supabaseAdmin, normalizedEmail);

    if (!found || !found.id) {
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
  } catch (error) {
    console.error("[workspace/usage GET] Erreur interne:", error);
    const message = error instanceof Error ? error.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * Incrémentation côté serveur et source de vérité du compteur mensuel.
 * Réservée au propriétaire du compte authentifié.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await resolveAuthenticatedEmail(req);
    if (auth.error) {
      return NextResponse.json(
        { error: auth.error.message },
        { status: auth.error.status }
      );
    }

    const normalizedEmail = auth.email.trim().toLowerCase();

    const ip = extractIp(req);
    const usageLimitResult = await usageLimiter(req, `${ip}:${normalizedEmail}`);
    if (!usageLimitResult.success) {
      console.error(
        "[workspace/usage POST] Rate limit dépassé pour",
        normalizedEmail,
        "IP:",
        ip
      );
      return NextResponse.json(
        { error: "Trop de requêtes de quota, veuillez réessayer plus tard." },
        { status: 429 }
      );
    }

    const configError = requireServiceRole();
    if (configError) return configError;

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
  } catch (error) {
    console.error("[workspace/usage POST] Erreur interne:", error);
    const message = error instanceof Error ? error.message : "Erreur serveur";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
