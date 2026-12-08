"use client";

import React, { useEffect, useState } from "react";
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

export function WorkspaceHeader({ onAccountClick, onViewOffersClick }: WorkspaceHeaderProps) {
  const { user, session, isSupabaseConfigured } = useAuth();
  const [cloudUser, setCloudUser] = useState<any>(null);
  const [cloudConfig, setCloudConfig] = useState<{ configured: boolean } | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string | null>(null);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<{ plan: PlanName; usage: number; limit: number; loading: boolean } | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [checklistLength, setChecklistLength] = useState(0);
  const [fitScore, setFitScore] = useState<number>(0);
  const [verdict, setVerdict] = useState<string>("En attente d'analyse");

  const loadSubscription = async (email: string) => {
    setSubscription((prev) => ({ ...(prev ?? { plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT }), loading: true }));
    try {
      const [planRes, usageRes] = await Promise.all([
        fetch(`/api/workspace/plan?email=${encodeURIComponent(email)}`),
        fetch(`/api/workspace/usage?email=${encodeURIComponent(email)}`),
      ]);
      const planData = await planRes.json();
      const usageData = await usageRes.json();
      setSubscription({
        plan:
          usageData.plan === "free" ||
          usageData.plan === "pro" ||
          usageData.plan === "cabinet"
            ? usageData.plan
            : (planData.plan ?? "free"),
        usage: typeof usageData.usage === "number" ? usageData.usage : 0,
        limit: typeof usageData.limit === "number" ? usageData.limit : FREE_MONTHLY_LIMIT,
        loading: false,
      });
    } catch {
      setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
    }
  };

  const setScoreFromWorkspace = (ws: any) => {
    const active = ws.analyses?.[0];
    setFitScore(active?.fitScore ?? 0);
    setVerdict(active?.verdict ?? "En attente d'analyse");
  };

  const reloadData = async (email: string) => {
    if (isSupabaseConfigured) {
      const config = getCloudConfig();
      setCloudConfig(config);

      let cu = cloudUser;
      if (!cu && config.configured) {
        let retries = 0;
        while (!cu && retries < 15) {
          cu = await getCurrentUser();
          retries++;
          if (!cu) await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }
      setCloudUser(cu || null);

      if (config.configured && cu) {
        setCloudSyncStatus("Connecté via Supabase");
        await loadSubscription(cu.email);
        const ws = loadUserWorkspace(cu.email);
        setCompletedCount(ws.checklist.filter((c: any) => c.done).length);
        setChecklistLength(ws.checklist.length);
        setScoreFromWorkspace(ws);
      } else if (!config.configured) {
        setCloudSyncStatus("Mode local (sauvegarde navigateur)");
        setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
        const ws = loadUserWorkspace();
        setCompletedCount(ws.checklist.filter((c: any) => c.done).length);
        setChecklistLength(ws.checklist.length);
        setScoreFromWorkspace(ws);
      } else if (getActiveSessionEmail()) {
        try {
          const planRes = await fetch(`/api/workspace/plan?email=${encodeURIComponent(getActiveSessionEmail()!)}`);
          const planData = await planRes.json();
          if (planData.ok && planData.plan !== "free") {
            const ws = loadUserWorkspace(getActiveSessionEmail()!);
            const updated = { ...ws, plan: planData.plan };
            setCompletedCount(updated.checklist.filter((c: any) => c.done).length);
            setChecklistLength(updated.checklist.length);
            setScoreFromWorkspace(updated);
          }
        } catch {
          // Ignorer, on reste sur le forfait par défaut
        }
        await loadSubscription(getActiveSessionEmail()!);
        const ws = loadUserWorkspace(getActiveSessionEmail()!);
        setCompletedCount(ws.checklist.filter((c: any) => c.done).length);
        setChecklistLength(ws.checklist.length);
        setScoreFromWorkspace(ws);
      }
    } else {
      setCloudConfig({ configured: false });
      setCloudSyncStatus("Mode local (sauvegarde navigateur)");
      setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
      const ws = loadUserWorkspace();
      setCompletedCount(ws.checklist.filter((c: any) => c.done).length);
      setChecklistLength(ws.checklist.length);
      setScoreFromWorkspace(ws);
    }
  };

  useEffect(() => {
    const init = async () => {
      const email = cloudUser?.email || getActiveSessionEmail() || (session?.user?.email as string | undefined);
      if (!email) {
        setCloudSyncStatus(isSupabaseConfigured ? "Mode local (sauvegarde navigateur)" : null);
        setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
        const ws = loadUserWorkspace();
        setCompletedCount(ws.checklist.filter((c: any) => c.done).length);
        setChecklistLength(ws.checklist.length);
        setScoreFromWorkspace(ws);
        return;
      }
      await reloadData(email);
    };
    init();
  }, [isSupabaseConfigured, user, session]);

  // Écouter les changements d'espace de travail (ex: nouvelle analyse lancée
  // depuis TenderWorkspace) pour recharger le compteur depuis Supabase.
  useEffect(() => {
    const handleWorkspaceChange = () => {
      const email = cloudUser?.email || getActiveSessionEmail() || (session?.user?.email as string | undefined);
      if (email) {
        reloadData(email);
      }
    };

    const handleSessionChange = () => {
      const email = cloudUser?.email || getActiveSessionEmail() || (session?.user?.email as string | undefined);
      if (email) {
        reloadData(email);
      } else {
        setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
        setCloudUser(null);
        setCloudSyncStatus(null);
        setCompletedCount(0);
        setChecklistLength(0);
        setFitScore(0);
        setVerdict("En attente d'analyse");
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
  }, [cloudUser, session]);

  const email = cloudUser?.email || (session?.user?.email as string | undefined) || getActiveSessionEmail();
  const isAdmin = email === "marketingdj12@gmail.com";
  const planLabel = subscription?.plan === "pro" ? "Plan Pro" : subscription?.plan === "cabinet" ? "Plan Cabinet" : "Gratuit";
  const usageText = subscription?.plan === "cabinet" ? "Analyses illimitées" : `${subscription?.usage ?? 0} / ${subscription?.limit ?? FREE_MONTHLY_LIMIT} analyses utilisées ce mois`;

  return (
    <div className="bg-slate-900/90 backdrop-blur-sm border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-950/80 p-4 shadow-sm md:grid-cols-3 md:items-center min-w-0">
          <div className="md:col-span-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
                <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">
                  {cloudUser ? (cloudConfig?.configured ? "Connecté via Supabase" : "Connecté") : "Mode local"}
                </span>
                {cloudSyncStatus && (
                  <span
                    className={`text-xs font-medium ${cloudSyncStatus.startsWith("Erreur") ? "text-red-400" : "text-slate-400"}`}
                  >
                    {cloudSyncStatus}
                  </span>
                )}
                {persistError && (
                  <span className="text-xs font-medium text-red-400 bg-red-900/20 px-2 py-0.5 rounded border border-red-900/30">
                    ⚠ {persistError}
                  </span>
                )}
                {cloudUser ? (
                  <span className="text-xs font-medium text-slate-300 truncate max-w-xs">
                    {email}
                  </span>
                ) : (
                  <span className="text-xs font-medium text-slate-500">
                    Sauvegarde navigateur
                  </span>
                )}
              </div>
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300 border border-slate-700">
                Dossier : {completedCount}/{checklistLength} pièces prêtes
              </span>
              {subscription?.loading ? (
                <span className="rounded-full px-3 py-1 text-xs font-medium text-slate-500">
                  Chargement du quota…
                </span>
              ) : subscription?.plan === "free" ? (
                <span className="rounded-full bg-amber-900/20 px-3 py-1 text-xs font-medium text-amber-400 border border-amber-900/30">
                  Analyses : {usageText}
                </span>
              ) : subscription?.plan === "pro" ? (
                <span className="rounded-full bg-emerald-900/20 px-3 py-1 text-xs font-medium text-emerald-400 border border-emerald-900/30">
                  {planLabel} — {usageText}
                </span>
              ) : (
                <span className="rounded-full bg-purple-900/20 px-3 py-1 text-xs font-medium text-purple-400 border border-purple-900/30">
                  Plan Cabinet — Analyses illimitées
                </span>
              )}
              <button
                type="button"
                onClick={onAccountClick}
                className="ml-2 flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:border-slate-600"
              >
                {cloudUser ? "Compte" : "Se connecter"}
              </button>
              {isAdmin && (
                <Link href="/admin" className="ml-2 text-xs text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-medium">
                  Admin
                </Link>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold sm:text-xl min-w-0 break-words text-white">
              <span className="text-gradient-afri">
                Espace PME & Analyse d&apos;Appels d&apos;Offres
              </span>
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Configurez votre profil une seule fois, analysez un avis d&apos;appel
              d&apos;offres et suivez vos scores Go/No-Go dans un espace unifié.
            </p>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-3 md:justify-end min-w-0 w-full">
            <div className="flex items-center gap-2 text-emerald-400 min-w-0">
              <Gauge className="h-6 w-6" />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
                  Score d&apos;adéquation
                </p>
                <p className="text-xs text-emerald-400 truncate min-w-0">
                  {verdict}
                </p>
              </div>
            </div>
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="text-2xl font-extrabold text-slate-100">
                {fitScore}
              </span>
              <span className="text-sm font-semibold text-slate-500"> / 100</span>
            </div>
            {onViewOffersClick && (
              <button
                type="button"
                onClick={onViewOffersClick}
                className="ml-2 flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-lg border border-amber-600 bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400 hover:shadow-md"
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
