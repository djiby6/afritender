"use client";

import * as React from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { AuthButton } from "@/components/auth/auth-button";
import { TenderWorkspace } from "@/components/workspace/tender-workspace";
import {
  ArrowUp,
  ChevronRight,
  Clock,
  CreditCard,
  LayoutDashboard,
  ShieldCheck,
  History,
  X,
  Play,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  loadUserWorkspace,
  TenderAnalysisRecord,
} from "@/lib/afritender-storage";

export interface TenderHistoryItem {
  id: string;
  title: string;
  reference_number?: string | null;
  authority_name?: string | null;
  country?: string | null;
  sector?: string | null;
  budget_estimate?: number | null;
  currency?: string | null;
  submission_deadline?: string | null;
  guarantee_amount?: number | null;
  file_url?: string | null;
  raw_text?: string | null;
  status: string;
  go_no_go_score?: number | null;
  recommendation?: string | null;
  created_at: string;
}

export default function Home() {
  const { session, isSupabaseConfigured } =
    useAuth();

  const [showHistory, setShowHistory] = React.useState(false);
  const [history, setHistory] = React.useState<TenderHistoryItem[]>([]);
  const [localAnalyses, setLocalAnalyses] = React.useState<TenderAnalysisRecord[]>([]);
  const [historyLoading, setHistoryLoading] = React.useState(false);
  const [historyError, setHistoryError] = React.useState("");

  const loadHistory = async () => {
    if (!isSupabaseConfigured || !session) return;
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const response = await fetch("/api/tenders");
      if (response.ok) {
        const data = await response.json();
        setHistory(data.tenders || []);
      } else {
        setHistoryError(`Erreur HTTP ${response.status}`);
      }
    } catch (e: any) {
      setHistoryError(e?.message || "Impossible de charger l'historique");
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadLocalAnalyses = () => {
    const workspace = loadUserWorkspace();
    setLocalAnalyses(workspace.analyses);
  };

  const handleLoadLocalAnalysis = (analysis: TenderAnalysisRecord) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("afritender-load-history-analysis", {
          detail: { analysis },
        })
      );
    }
    setShowHistory(false);
  };

  const loadTenderAnalysis = async (tenderId: string) => {
    try {
      const response = await fetch(`/api/tenders/${tenderId}`);
      if (response.ok) {
        const data = await response.json();
        // The TenderWorkspace handles its own analysis display; 
        // this could open a specific analysis if wired up.
      }
    } catch {
      // Ignore errors
    }
  };

  React.useEffect(() => {
    if (session) {
      loadHistory();
    }
    loadLocalAnalyses();
  }, [session, isSupabaseConfigured]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <img
                src="/images/afritender-logo.png.png"
                alt="Logo AfriTender"
                className="h-12 sm:h-14 w-auto object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(4,120,87,0.25)]"
              />
              <div>
                <p className="text-xs text-emerald-200 font-medium leading-tight">
                  L’intelligence des appels d’offres en Afrique
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="text-xs text-white border-slate-600">
                <Clock className="mr-1.5 h-3 w-3" /> V1 - Bêta
              </Badge>
              <div className="text-sm text-slate-300">PME Afrique • DAO / RFP</div>
              {isSupabaseConfigured && (
                <div className="flex items-center gap-3">
                  <AuthButton />
                  <Button variant="outline" size="sm" className="text-slate-900" onClick={() => setShowHistory(true)}>
                    <History className="mr-1.5 h-4 w-4" /> Historique
                  </Button>
                  {session?.user?.email === "marketingdj12@gmail.com" && (
                    <a
                      href="/admin"
                      className="text-xs text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-medium"
                    >
                      Admin
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Présentation courte */}
      <section className="mx-auto my-8 max-w-7xl px-4 py-8 space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 md:p-8 text-white shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className="flex-1">
              <h2 className="text-2xl md:text-3xl font-bold mb-3">
                Analysez vos appels d'offres en quelques clics
              </h2>
              <p className="text-slate-300 mb-6">
                AfriTender aide les PME africaines (BTP, IT, fournitures, conseil)
                à évaluer rapidement leur éligibilité aux marchés publics et
                bailleurs. Score Go/No-GO, checklist des pièces, clauses
                éliminatoires et exigences financières.
              </p>
              <div className="flex flex-wrap gap-3">
                <span className="inline-flex items-center rounded-full bg-slate-700/50 px-3 py-1 text-xs text-slate-300 font-medium">
                  XOF • MAD • EUR • USD
                </span>
              </div>
            </div>

          </div>
        </div>

        <TenderWorkspace />
      </section>

      <footer className="border-t border-slate-200 bg-white py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-slate-500">
            AfriTender • Plateforme d'analyse automatisée d'appels d'offres publics et bailleurs
          </p>
          <p className="text-sm text-slate-400">
            Devise supportées : XOF (FCFA), MAD, EUR, USD
          </p>
        </div>
      </footer>

      {/* Historique des appels d'offres (cloud) */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <History className="h-5 w-5 text-emerald-700" />
                Historique des appels d'offres
              </h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="rounded-full p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                aria-label="Fermer"
              >
                <span className="text-xs font-bold">×</span>
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {historyLoading && (
                <p className="text-sm text-slate-500 text-center py-4">
                  Chargement de l'historique…
                </p>
              )}
              {historyError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 mb-4">
                  {historyError}
                </div>
              )}
              {!historyLoading && !historyError &&
                history.length === 0 &&
                localAnalyses.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
                  Aucun appel d'offres enregistré dans l'historique pour le
                  moment.
                </p>
              )}
              {!historyLoading && !historyError &&
                (history.length > 0 || localAnalyses.length > 0) && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                        <th className="py-2.5 pr-4">Intitulé</th>
                        <th className="py-2.5 pr-4">Autorité contractante</th>
                        <th className="py-2.5 pr-4">Pays</th>
                        <th className="py-2.5 pr-4">Source</th>
                        <th className="py-2.5 pr-4">Statut</th>
                        <th className="py-2.5 pr-4">Score Go/No-Go</th>
                        <th className="py-2.5 text-right">Créé le</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.map((t) => (
                        <tr key={t.id} className="hover:bg-slate-50 cursor-pointer">
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {t.title}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {t.authority_name || "Non précisée"}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {t.country || "—"}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100"
                            >
                              Cloud
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                t.status === "analyzed"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {t.status}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {t.go_no_go_score != null ? `${t.go_no_go_score}/100` : "—"}
                          </td>
                          <td className="py-3 text-right text-slate-600">
                            {new Date(t.created_at).toLocaleDateString("fr-FR")}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                loadTenderAnalysis(t.id);
                              }}
                              className="text-xs text-slate-600 hover:text-emerald-700 underline underline-offset-4"
                            >
                              Voir
                            </button>
                          </td>
                        </tr>
                      ))}
                      {localAnalyses.map((a) => (
                        <tr
                          key={a.id}
                          className="hover:bg-slate-50 cursor-pointer"
                          onClick={() => handleLoadLocalAnalysis(a)}
                        >
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            {a.title}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {a.authority}
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            —
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100"
                            >
                              Local
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                a.fitScore >= 75
                                  ? "bg-emerald-100 text-emerald-700"
                                  : a.fitScore >= 50
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {a.verdict}
                            </span>
                          </td>
                          <td className="py-3 pr-4 text-slate-600">
                            {a.fitScore}/100
                          </td>
                          <td className="py-3 text-right text-slate-600">
                            {a.createdAt}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLoadLocalAnalysis(a);
                              }}
                              className="flex items-center gap-1 text-xs text-emerald-700 font-semibold"
                            >
                              <Play className="h-3 w-3" /> Charger
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
