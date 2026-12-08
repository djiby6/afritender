"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { getCloudConfig, getCurrentUser, fetchWorkspacePlanByEmail } from "@/lib/afritender-cloud";
import { getAnalysesUsedThisMonth, loadUserWorkspace, getActiveSessionEmail } from "@/lib/afritender-storage";
import { Gauge } from "lucide-react";
import { Link } from "@/components/ui/link";

const FREE_MONTHLY_LIMIT = 5;
const PRO_MONTHLY_LIMIT = 50;

type PlanName = "free" | "pro" | "cabinet";

interface WorkspaceHeaderProps {
  onAccountClick?: () => void;
}

export function WorkspaceHeader({ onAccountClick }: WorkspaceHeaderProps) {
  const { user, session, isSupabaseConfigured } = useAuth();
  const [cloudUser, setCloudUser] = useState<any>(null);
  const [subscription, setSubscription] = useState<{ plan: PlanName; usage: number; limit: number; loading: boolean } | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string | null>(null);
  const [persistError, setPersistError] = useState<string | null>(null);
  const [completedCount, setCompletedCount] = useState(0);
  const [checklistLength, setChecklistLength] = useState(0);
  const [activeAnalysisVerdict, setActiveAnalysisVerdict] = useState<string>("En attente d'analyse");

  useEffect(() => {
    const init = async () => {
      if (!isSupabaseConfigured) return;
      try {
        const cu = await getCurrentUser();
        setCloudUser(cu || null);
        const email = cu?.email || getActiveSessionEmail() || (session?.user?.email as string | undefined);
        if (email) {
          try {
            const ws = loadUserWorkspace(email);
            const planResult = await fetchWorkspacePlanByEmail(email);
            const plan: PlanName = planResult.ok ? planResult.plan : "free";
            const usage = getAnalysesUsedThisMonth(ws);
            const limit = plan === "pro" ? PRO_MONTHLY_LIMIT : plan === "cabinet" ? 999999 : FREE_MONTHLY_LIMIT;
            setSubscription({ plan, usage, limit, loading: false });
            setCompletedCount(ws.checklist.filter((c: any) => c.done).length);
            setChecklistLength(ws.checklist.length);
          } catch {
            setSubscription({ plan: "free", usage: 0, limit: FREE_MONTHLY_LIMIT, loading: false });
          }
        }
      } catch {
        setCloudUser(null);
      }
    };
    init();
  }, [isSupabaseConfigured, user, session]);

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
                  {cloudUser ? (getCloudConfig().configured ? "Connecté via Supabase" : "Connecté") : "Mode local"}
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
                  {activeAnalysisVerdict}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
