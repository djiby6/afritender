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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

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
  const [historyLoading, setHistoryLoading] = React.useState(false);

  const loadHistory = async () => {
    if (!isSupabaseConfigured || !session) return;
    setHistoryLoading(true);
    try {
      const response = await fetch("/api/tenders");
      if (response.ok) {
        const data = await response.json();
        setHistory(data.tenders || []);
      }
    } catch {
      // Ignore history load errors in demo mode
    } finally {
      setHistoryLoading(false);
    }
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
              <Badge variant="outline" className="text-xs">
                <Clock className="mr-1.5 h-3 w-3" /> V1 - Bêta
              </Badge>
              <div className="text-sm text-slate-300">PME Afrique • DAO / RFP</div>
              {isSupabaseConfigured && (
                <div className="flex items-center gap-3">
                  <AuthButton />
                  <Button variant="outline" size="sm" onClick={() => setShowHistory(true)}>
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
    </div>
  );
}
