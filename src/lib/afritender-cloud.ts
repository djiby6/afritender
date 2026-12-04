"use client";

import { createClient, SupabaseClient } from "@supabase/supabase-js";

export type CloudMode = "local" | "cloud";

export interface CloudUser {
  id: string;
  email: string;
  createdAt?: string;
}

export interface CloudConfig {
  mode: CloudMode;
  configured: boolean;
  provider?: "supabase" | "firebase";
}

export interface CloudSyncResult {
  ok: boolean;
  error?: string;
}

/* ========================================================================
   Configuration & client Supabase (lazy, sans erreur SSR si vars absentes)
   ======================================================================== */

function getEnv(key: string): string | undefined {
  if (typeof process !== "undefined" && process.env) {
    return process.env[key as keyof NodeJS.ProcessEnv] as
      | string
      | undefined;
  }
  return undefined;
}

function getCloudConfigInternal(): CloudConfig {
  const url = getEnv("NEXT_PUBLIC_SUPABASE_URL");
  const key = getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  if (url && key && url.startsWith("http")) {
    return { mode: "cloud", configured: true, provider: "supabase" };
  }
  return { mode: "local", configured: false };
}

export function getCloudConfig(): CloudConfig {
  return getCloudConfigInternal();
}

let supabaseClient: SupabaseClient | null = null;
let supabaseClientResolved = false;

function getSupabaseClient(): SupabaseClient | null {
  if (supabaseClientResolved) return supabaseClient;
  supabaseClientResolved = true;

  const config = getCloudConfigInternal();
  if (config.mode !== "cloud" || typeof window === "undefined") {
    supabaseClient = null;
    return null;
  }

  const url = getEnv("NEXT_PUBLIC_SUPABASE_URL")!;
  const key = getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY")!;
  try {
    supabaseClient = createClient(url, key);
  } catch {
    supabaseClient = null;
  }
  return supabaseClient;
}

/* ========================================================================
   Authentification via Supabase Auth (avec repli local sûr)
   ======================================================================== */

export async function signInWithEmail(
  email: string,
  password: string
): Promise<CloudSyncResult> {
  const config = getCloudConfigInternal();
  if (config.mode !== "cloud") {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "afritender_direct_session",
          JSON.stringify({ email: email.trim().toLowerCase() })
        );
        window.dispatchEvent(new Event("afritender-session-change"));
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
    }
  }

  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Client Supabase non initialisé" };
  }

  try {
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (data.user) {
      return {
        ok: true,
      };
    }
    throw new Error("Aucun utilisateur retourné");
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string
): Promise<CloudSyncResult> {
  const config = getCloudConfigInternal();
  if (config.mode !== "cloud") {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "afritender_direct_session",
          JSON.stringify({ email: email.trim().toLowerCase() })
        );
        window.dispatchEvent(new Event("afritender-session-change"));
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
    }
  }

  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Client Supabase non initialisé" };
  }

  try {
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (data.user) {
      return { ok: true };
    }
    throw new Error("Aucun utilisateur créé");
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
  }
}

export async function signOut(): Promise<CloudSyncResult> {
  const config = getCloudConfigInternal();
  try {
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut();
    }
  } catch {
    // Ignorer les erreurs de déconnexion cloud, on nettoie local quand même
  }

  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("afritender_direct_session");
      window.dispatchEvent(new Event("afritender-session-change"));
      window.dispatchEvent(new Event("afritender-workspace-change"));
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
  }
}

export async function getCurrentUser(): Promise<CloudUser | null> {
  const config = getCloudConfigInternal();
  if (config.mode !== "cloud") {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("afritender_direct_session");
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { email?: string };
        if (typeof parsed.email === "string" && parsed.email.trim()) {
          return {
            id: "local-" + parsed.email.trim(),
            email: parsed.email.trim().toLowerCase(),
          };
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  const sb = getSupabaseClient();
  if (!sb) return null;

  try {
    const { data } = await sb.auth.getUser();
    const user = data.user;
    if (!user || !user.email) return null;
    return {
      id: user.id,
      email: user.email,
      createdAt: user.created_at,
    };
  } catch {
    return null;
  }
}

/* ========================================================================
   Synchronisation workspace sur table Supabase `user_workspaces`
   ======================================================================== */

const WORKSPACE_TABLE = "user_workspaces";

export async function syncWorkspaceToCloud(
  userId: string,
  data: unknown
): Promise<CloudSyncResult> {
  const config = getCloudConfigInternal();
  if (config.mode !== "cloud") {
    return { ok: true };
  }

  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Client Supabase non initialisé" };
  }

  try {
    const { error } = await sb.from(WORKSPACE_TABLE).upsert(
      {
        user_id: userId,
        workspace_data: data,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
  }
}

export async function pullWorkspaceFromCloud(userId: string): Promise<{
  ok: boolean;
  data?: unknown;
  error?: string;
}> {
  const config = getCloudConfigInternal();
  if (config.mode !== "cloud") {
    return { ok: true, data: undefined };
  }

  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, error: "Client Supabase non initialisé" };
  }

  try {
    const { data, error } = await sb
      .from(WORKSPACE_TABLE)
      .select("workspace_data")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return { ok: true, data: data?.workspace_data ?? undefined };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur inconnue" };
  }
}

/* ========================================================================
   Récupération du forfait par e-mail (côté serveur, contourne le RLS)
   Utilisé quand l'utilisateur a une session localStorage mais pas de
   session Supabase Auth active.
   ======================================================================== */

export interface WorkspacePlanResult {
  ok: boolean;
  plan: "free" | "pro" | "cabinet";
  error?: string;
}

export async function fetchWorkspacePlanByEmail(
  email: string
): Promise<WorkspacePlanResult> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const res = await fetch(
      `/api/workspace/plan?email=${encodeURIComponent(normalizedEmail)}`,
      { cache: "no-store" }
    );
    if (!res.ok) {
      return {
        ok: false,
        plan: "free",
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      plan?: string;
    };
    const validPlan =
      data.plan === "free" || data.plan === "pro" || data.plan === "cabinet"
        ? data.plan
        : "free";
    return {
      ok: true,
      plan: validPlan,
    };
  } catch (e) {
    return {
      ok: false,
      plan: "free",
      error: e instanceof Error ? e.message : "Erreur inconnue",
    };
  }
}
