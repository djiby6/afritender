import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/admin";
import { createRateLimiter, extractIp } from "@/lib/rate-limit";

type Plan = "free" | "pro" | "cabinet";

const setPlanLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  keyPrefix: "api:admin:set-plan",
  message: "Trop de requêtes d'administration, veuillez réessayer plus tard.",
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    // 1. Vérifier l'appelant via le token Bearer (Supabase Auth Admin)
    const authHeader = req.headers.get("authorization");
    const token =
      authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;

    if (!token) {
      return NextResponse.json(
        { error: "Token d'authentification requis" },
        { status: 401 }
      );
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        {
          error:
            "Configuration serveur manquante : SUPABASE_SERVICE_ROLE_KEY est requise",
        },
        { status: 500 }
      );
    }

    if (!process.env.ADMIN_EMAIL) {
      return NextResponse.json(
        { error: "Configuration serveur manquante : ADMIN_EMAIL est requise" },
        { status: 500 }
      );
    }

    const supabaseAdmin = createAdminClient();
    const { data: { user }, error: getUserError } =
      await supabaseAdmin.auth.getUser(token);

    if (getUserError || !user || !isAdminEmail(user.email)) {
      return NextResponse.json(
        { error: "Accès réservé à l'administrateur" },
        { status: 403 }
      );
    }

    const ip = extractIp(req);
    const adminEmail = user.email ?? "";
    const setPlanLimitResult = await setPlanLimiter(req, `${ip}:${adminEmail}`);
    if (!setPlanLimitResult.success) {
      console.error(
        "[api/admin/set-plan] Rate limit dépassé pour",
        adminEmail,
        "IP:",
        ip
      );
      return NextResponse.json(
        { error: "Trop de requêtes d'administration, veuillez réessayer plus tard." },
        { status: 429 }
      );
    }

    // 2. Lire le corps de la requête
    const body = (await req.json()) as {
      email?: string;
      plan?: Plan;
    };
    const { email, plan } = body;

    if (!email || !plan) {
      return NextResponse.json(
        { error: "Adresse e-mail et forfait requis" },
        { status: 400 }
      );
    }

    // 3. Rechercher l'utilisateur cible par son adresse e-mail (avec pagination,
    //    correspondance insensible à la casse sur email.trim().toLowerCase())
    const normalizedEmail = email.trim().toLowerCase();
    let targetUser: { id: string; email?: string | null } | null = null;
    let page = 1;
    const perPage = 1000;
    while (true) {
      const { data: usersData, error: listError } =
        await supabaseAdmin.auth.admin.listUsers({ page, perPage });

      if (listError) throw listError;

      const users = usersData?.users ?? [];
      const found = users.find(
        (u: { email?: string | null }) =>
          u.email?.trim().toLowerCase() === normalizedEmail
      );

      if (found) {
        targetUser = found;
        break;
      }

      if (users.length === 0 || users.length < perPage) break;
      page++;
      if (page > 100) break; // sécurité contre boucle infinie
    }

    // Si l'utilisateur n'existe pas encore dans Auth, le créer automatiquement.
    if (!targetUser || !targetUser.id) {
      const { data: createdData, error: createError } =
        await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          email_confirm: true,
        });

      if (createError) throw createError;

      targetUser = createdData?.user
        ? { id: createdData.user.id, email: createdData.user.email }
        : null;

      if (!targetUser || !targetUser.id) {
        return NextResponse.json(
          { error: `Impossible de créer l'utilisateur "${normalizedEmail}"` },
          { status: 500 }
        );
      }
    }

    // 4. Lire le workspace existant ou partir d'un objet vide
    const { data: existing, error: selError } = await supabaseAdmin
      .from("user_workspaces")
      .select("workspace_data")
      .eq("user_id", targetUser.id)
      .limit(1);

    if (selError) throw selError;

    const existingData =
      (existing?.[0]?.workspace_data as Record<string, unknown> | null) ?? {};
    const updatedData = { ...existingData, plan };

    // 5. Mettre à jour (ou créer) la ligne user_workspaces en conservant le reste des données
    const { error: upsertError } = await supabaseAdmin
      .from("user_workspaces")
      .upsert(
        {
          user_id: targetUser.id,
          workspace_data: updatedData,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) throw upsertError;

    return NextResponse.json({
      ok: true,
      plan,
      email: normalizedEmail,
      userId: targetUser.id,
    });
  } catch (error) {
    console.error("[api/admin/set-plan] Erreur interne:", error);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
