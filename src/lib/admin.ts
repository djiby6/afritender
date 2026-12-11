import { createServerClient } from "./supabase/server";

type ServerClient = Awaited<ReturnType<typeof createServerClient>>;

/**
 * Vérifie si une adresse e-mail correspond à l'administrateur configuré
 * côté serveur uniquement (variable d'environnement non publique).
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!adminEmail) return false;
  return email.trim().toLowerCase() === adminEmail.trim().toLowerCase();
}

/**
 * Résout l'utilisateur connecté et indique s'il est administrateur.
 * À utiliser exclusivement côté serveur (routes API / Server Components).
 */
export async function requireAdminUser(
  supabase: ServerClient
): Promise<{
  user: { id: string; email: string | null } | null;
  isAdmin: boolean;
}> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { user: null, isAdmin: false };
  }
  return {
    user: { id: user.id, email: user.email ?? null },
    isAdmin: isAdminEmail(user.email),
  };
}
