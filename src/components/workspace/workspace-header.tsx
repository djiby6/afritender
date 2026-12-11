"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { getCloudConfig, getCurrentUser } from "@/lib/afritender-cloud";
import { loadUserWorkspace, getActiveSessionEmail } from "@/lib/afritender-storage";
import { Gauge } from "lucide-react";
import { Link } from "@/components/ui/link";

const FREE_MONTHLY_LIMIT = 5;
const PRO_MONTHLY_LIMIT = 50;

type PlanName = "free" | "pro" | "cabinet";

interface WorkspaceHeaderProps {
  onAccountClick?: () => void;
  onViewOffersClick?: () => void;
}

function normalizePlan(val: unknown, fallback: PlanName = "free"): PlanName {
  return val === "free" || val === "pro" || val === "cabinet" ? val : fallback;
}

function limitForPlanName(plan: PlanName): number {
  if (plan === "cabinet") return Infinity;
  if (plan === "pro") return PRO_MONTHLY_LIMIT;
  return FREE_MONTHLY_LIMIT;
}

export function WorkspaceHeader({ onAccountClick, onViewOffersClick }: WorkspaceHeaderProps) {
  const { user, session, isSupabaseConfigured } = useAuth();
  const [cloudUser, setCloudUser] = useState<any>(null);
  const [cloudConfig, setCloudConfig] = useState<{ configured: boolean } | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string | null>(null);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<{
    plan: PlanName;
    usage: number;
    limit: number;
    loading: boolean;
  } | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [checklistLength, setChecklistLength] = useState(0);
  const [fitScore, setFitScore] = useState<number>(0);
  const [verdict, setVerdict] = useState<string>("En attente d'analyse");

  const resolvedEmail = (
    cloudUser?.email ||
    (session?.user?.email as string | undefined) ||
    (user?.email as string | undefined) ||
    (!isSupabaseConfigured ? getActiveSessionEmail() : undefined) ||
    ""
  ).trim();

  const loadSubscription = useCallback(async (targetEmail: string) => {
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail) return;

    setSubscription((prev) => ({
      ...(prev ?? { plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT }),
      loading: true,
    }));

    try {
      const [planRes, usageRes] = await Promise.all([
        fetch(`/api/workspace/plan?email=${encodeURIComponent(cleanEmail)}`, {
          cache: "no-store",
        }),
        fetch(`/api/workspace/usage?email=${encodeURIComponent(cleanEmail)}`, {
          cache: "no-store",
        }),
      ]);

      const planData = planRes.ok ? await planRes.json() : {};
      const usageData = usageRes.ok ? await usageRes.json() : {};

      const resolvedPlan = normalizePlan(
        usageData.plan,
        normalizePlan(planData.plan, "free")
      );
      const resolvedLimit =
        typeof usageData.limit === "number"
          ? usageData.limit
          : limitForPlanName(resolvedPlan);
      const resolvedUsage =
        typeof usageData.usage === "number" && usageData.usage >= 0
          ? usageData.usage
          : 0;

      setPersistError(null);
      setSubscription({
        plan: resolvedPlan,
        usage: resolvedUsage,
        limit: resolvedLimit,
        loading: false,
      });
    } catch {
      setPersistError("Synchronisation du quota indisponible");
      setSubscription((prev) => ({
        plan: prev?.plan ?? "free",
        usage: prev?.usage ?? 0,
        limit: prev?.limit ?? FREE_MONTHLY_LIMIT,
        loading: false,
      }));
    }
  }, []);

  const setScoreFromWorkspace = useCallback((ws: any) => {
    const active = ws?.analyses?.[0];
    setFitScore(typeof active?.fitScore === "number" ? active.fitScore : 0);
    setVerdict(active?.verdict ?? "En attente d'analyse");
    const list = Array.isArray(ws?.checklist) ? ws.checklist : [];
    setCompletedCount(list.filter((c: any) => Boolean(c?.done ?? c?.completed)).length);
    setChecklistLength(list.length);
  }, []);

  const reloadData = useCallback(
    async (explicitEmail?: string) => {
      const targetEmail = (
        explicitEmail ||
        cloudUser?.email ||
        (session?.user?.email as string | undefined) ||
        (user?.email as string | undefined) ||
        (!isSupabaseConfigured ? getActiveSessionEmail() : undefined) ||
        ""
      ).trim();

      if (!isSupabaseConfigured) {
        setCloudConfig({ configured: false });
        setCloudSyncStatus("Mode local (sauvegarde navigateur)");
        setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
        const ws = loadUserWorkspace(targetEmail || undefined);
        setScoreFromWorkspace(ws);
        return;
      }

      const config = getCloudConfig();
      setCloudConfig(config);

      let cu = cloudUser;
      if (!cu && config.configured) {
        cu = await getCurrentUser();
        if (cu) setCloudUser(cu);
      }

      const activeEmail = (cu?.email || targetEmail).trim();

      if (config.configured && cu?.email) {
        setCloudSyncStatus("Connecté via Supabase");
        await loadSubscription(cu.email);
        const ws = loadUserWorkspace(cu.email);
        setScoreFromWorkspace(ws);
      } else if (activeEmail) {
        setCloudSyncStatus(config.configured ? "Session locale" : "Mode local (sauvegarde navigateur)");
        await loadSubscription(activeEmail);
        const ws = loadUserWorkspace(activeEmail);
        setScoreFromWorkspace(ws);
      } else {
        setCloudSyncStatus("Mode local (sauvegarde navigateur)");
        setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
        const ws = loadUserWorkspace();
        setScoreFromWorkspace(ws);
      }
    },
    [cloudUser, isSupabaseConfigured, loadSubscription, session, setScoreFromWorkspace, user]
  );

  useEffect(() => {
    reloadData();
  }, [reloadData]);

  useEffect(() => {
    let mounted = true;
    const fetchAdminStatus = async () => {
      try {
        const res = await fetch("/api/admin/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (mounted) setIsAdmin(Boolean(data?.isAdmin));
        } else {
          if (mounted) setIsAdmin(false);
        }
      } catch {
        if (mounted) setIsAdmin(false);
      }
    };
    fetchAdminStatus();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const handleWorkspaceChange = (event: Event) => {
      const customEvent = event as CustomEvent<{
        usage?: number;
        limit?: number;
        plan?: PlanName;
        email?: string;
      }>;

      if (typeof customEvent.detail?.usage === "number") {
        setSubscription((prev) => {
          const nextPlan = customEvent.detail?.plan ?? prev?.plan ?? "free";
          return {
            plan: nextPlan,
            usage: customEvent.detail!.usage!,
            limit:
              typeof customEvent.detail?.limit === "number"
                ? customEvent.detail.limit
                : prev?.limit ?? limitForPlanName(nextPlan),
            loading: false,
          };
        });
      }

      reloadData(customEvent.detail?.email);
    };

    const handleSessionChange = () => {
      const nextEmail =
        (session?.user?.email as string | undefined) ||
        (user?.email as string | undefined) ||
        getActiveSessionEmail();
      if (!nextEmail) {
        setCloudUser(null);
        setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
        const ws = loadUserWorkspace();
        setScoreFromWorkspace(ws);
      } else {
        reloadData(nextEmail);
      }
    };

    window.addEventListener("afritender-workspace-change", handleWorkspaceChange);
    window.addEventListener("afritender-session-change", handleSessionChange);
    window.addEventListener("storage", handleSessionChange);

    return () => {
      window.removeEventListener("afritender-workspace-change", handleWorkspaceChange);
      window.removeEventListener("afritender-session-change", handleSessionChange);
      window.removeEventListener("storage", handleSessionChange);
    };
  }, [reloadData, session, setScoreFromWorkspace, user]);

  const isAdminResolved = isAdmin === true;
  const planLabel =
    subscription?.plan === "pro"
      ? "Plan Pro"
      : subscription?.plan === "cabinet"
        ? "Plan Cabinet"
        : "Gratuit";
  const effectiveLimit =
    subscription?.limit ?? limitForPlanName(subscription?.plan ?? "free");
  const usageText =
    subscription?.plan === "cabinet" || !Number.isFinite(effectiveLimit)
      ? "Analyses illimitées"
      : `${subscription?.usage ?? 0} / ${effectiveLimit} analyses utilisées ce mois`;

  return (
    <div className="w-full overflow-x-hidden bg-slate-950 border-b border-slate-800 text-slate-100">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2.5 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-950 px-2 py-1 min-w-0 max-w-full">
                <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider shrink-0">
                  {cloudUser || resolvedEmail
                    ? cloudConfig?.configured
                      ? "Connecté via Supabase"
                      : "Connecté"
                    : "Mode local"}
                </span>
                {cloudSyncStatus && (
                  <span
                    className={`hidden sm:inline ${
                      cloudSyncStatus.startsWith("Erreur")
                        ? "text-red-400"
                        : "text-slate-400"
                    }`}
                  >
                    · {cloudSyncStatus}
                  </span>
                )}
                {persistError && (
                  <span className="text-red-400 bg-red-900/20 px-1.5 py-0.5 rounded border border-red-900/30">
                    {persistError}
                  </span>
                )}
                {resolvedEmail ? (
                  <span className="font-medium text-slate-300 break-all">
                    {resolvedEmail}
                  </span>
                ) : (
                  <span className="text-slate-500">Sauvegarde navigateur</span>
                )}
              </div>

              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-medium text-slate-300 border border-slate-700 shrink-0">
                Dossier : {completedCount}/{checklistLength} pièces prêtes
              </span>

              {subscription?.loading ? (
                <span className="rounded-full bg-slate-800/70 px-2.5 py-0.5 font-medium text-slate-400 border border-slate-700 shrink-0">
                  Chargement…
                </span>
              ) : subscription?.plan === "free" ? (
                <span className="rounded-full bg-amber-900/20 px-2.5 py-0.5 font-medium text-amber-400 border border-amber-900/30 shrink-0">
                  Analyses : {usageText}
                </span>
              ) : subscription?.plan === "pro" ? (
                <span className="rounded-full bg-emerald-900/20 px-2.5 py-0.5 font-medium text-emerald-400 border border-emerald-900/30 shrink-0">
                  {planLabel} — {usageText}
                </span>
              ) : (
                <span className="rounded-full bg-purple-900/20 px-2.5 py-0.5 font-medium text-purple-400 border border-purple-900/30 shrink-0">
                  Plan Cabinet — Analyses illimitées
                </span>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onAccountClick}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-semibold text-slate-200 hover:bg-slate-800 hover:border-slate-600 transition"
                >
                  {cloudUser || resolvedEmail ? "Compte" : "Se connecter"}
                </button>
                {isAdminResolved && (
                  <Link
                    href="/admin"
                    className="rounded-md border border-emerald-800/60 bg-emerald-950/40 px-2 py-1 font-medium text-emerald-300 hover:bg-emerald-900/40 transition"
                  >
                    Admin
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-1.5 flex flex-col sm:flex-row sm:items-baseline sm:gap-2.5 min-w-0">
              <h2 className="text-sm sm:text-base font-bold min-w-0 break-words text-white shrink-0">
                <span className="text-gradient-afri">
                  Espace PME &amp; Analyse d&apos;Appels d&apos;Offres
                </span>
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Configurez votre profil une seule fois, analysez un avis d&apos;appel d&apos;offres et suivez vos scores Go/No-Go.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5">
            <div className="flex items-center gap-1.5 text-emerald-400 min-w-0">
              <Gauge className="h-4 w-4 shrink-0" />
              <div className="leading-tight min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                  Score d&apos;adéquation
                </p>
                <p className="text-[11px] text-emerald-400 truncate">
                  {verdict}
                </p>
              </div>
            </div>

            <div className="flex items-baseline gap-0.5 shrink-0">
              <span className="text-lg sm:text-xl font-extrabold text-slate-100">
                {fitScore}
              </span>
              <span className="text-xs font-semibold text-slate-500">/100</span>
            </div>

            {onViewOffersClick && (
              <button
                type="button"
                onClick={onViewOffersClick}
                className="shrink-0 whitespace-nowrap rounded-md border border-amber-600 bg-amber-500 px-2.5 py-1 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
              >
                Voir les offres
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
