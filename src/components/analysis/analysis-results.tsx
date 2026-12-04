"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  Building2,
  Check,
  Clock,
  CreditCard,
  FileText,
  GitBranch,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

export interface AnalysisResult {
  goNoGoScore: number;
  recommendation: "GO" | "CONDITIONAL_GO" | "NO_GO";
  justification: string;
  keyInformation: {
    contractingAuthority: string;
    referenceNumber?: string;
    country: string;
    submissionDeadline?: string;
    bidGuarantee?: string;
    minAnnualRevenue?: string;
  };
  administrativeChecklist: Array<{
    document: string;
    criticality: "eliminatoire" | "standard";
    required: boolean;
    description?: string;
  }>;
  alerts: Array<{
    type: "eliminatory_clause" | "financial_risk" | "administrative_risk" | "info";
    title: string;
    description: string;
    severity: "high" | "medium" | "low";
  }>;
  executiveSummary: string;
}

function RecommendationBadge({ recommendation }: { recommendation: AnalysisResult["recommendation"] }) {
  const config: Record<string, { color: string; bg: string; border: string }> = {
    GO: { color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200" },
    CONDITIONAL_GO: { color: "text-amber-700", bg: "bg-amber-50", border: "border-amber-200" },
    NO_GO: { color: "text-red-700", bg: "bg-red-50", border: "border-red-200" },
  };
  const c = config[recommendation];
  const labels: Record<string, string> = {
    GO: "GO - Soumission recommandée",
    CONDITIONAL_GO: "CONDITIONNEL - Sous réserves",
    NO_GO: "NO-GO - Déconseillé",
  };
  return (
    <Badge className={`px-4 py-2 text-sm font-bold ${c.color} ${c.bg} ${c.border}`}>
      {labels[recommendation]}
    </Badge>
  );
}

export function AnalysisResults({ analysis }: { analysis: AnalysisResult }) {
  const [checkedDocs, setCheckedDocs] = React.useState<Set<string>>(new Set());

  const toggleDoc = (doc: string) => {
    setCheckedDocs((prev) => {
      const next = new Set(prev);
      if (next.has(doc)) next.delete(doc);
      else next.add(doc);
      return next;
    });
  };

  const scoreColor =
    analysis.goNoGoScore >= 70 ? "text-emerald-600" : analysis.goNoGoScore >= 50 ? "text-amber-600" : "text-red-600";

  return (
    <div className="space-y-6">
      {/* Header with score & recommendation */}
      <Card className="border-slate-900">
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <CardTitle>Résultat de l'analyse</CardTitle>
            <p className="text-sm text-slate-500">
              Évaluation de l'adéquation entreprise / appel d'offres
            </p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="text-3xl font-bold {scoreColor}">{analysis.goNoGoScore} / 100</div>
            <RecommendationBadge recommendation={analysis.recommendation} />
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="prose prose-sm max-w-none text-slate-700">
            {analysis.justification}
          </div>
        </CardContent>
      </Card>

      {/* Executive Summary */}
      <Card>
        <CardHeader>
          <CardTitle>
            <FileText className="mr-2 h-5 w-5 text-slate-900" /> Synthèse exécutive
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-700">{analysis.executiveSummary}</p>
        </CardContent>
      </Card>

      {/* Key Information */}
      <Card>
        <CardHeader>
          <CardTitle>
            <Building2 className="mr-2 h-5 w-5 text-slate-900" /> Informations clés
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-50 p-4 rounded-lg">
            <p className="text-xs font-semibold text-slate-500 uppercase">Autorité contractante</p>
            <p className="text-slate-700">{analysis.keyInformation.contractingAuthority}</p>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg">
            <p className="text-xs font-semibold text-slate-500 uppercase">Référence</p>
            <p className="text-slate-700">{analysis.keyInformation.referenceNumber ?? "Non précisée"}</p>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg">
            <p className="text-xs font-semibold text-slate-500 uppercase">Pays</p>
            <p className="text-slate-700">{analysis.keyInformation.country}</p>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg">
            <p className="text-xs font-semibold text-slate-500 uppercase">Date limite</p>
            <p className="text-slate-700">{analysis.keyInformation.submissionDeadline ?? "Non précisée"}</p>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg">
            <p className="text-xs font-semibold text-slate-500 uppercase">Caution de soumission</p>
            <p className="text-slate-700">{analysis.keyInformation.bidGuarantee ?? "Non précisée"}</p>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg">
            <p className="text-xs font-semibold text-slate-500 uppercase">CA minimum exigé</p>
            <p className="text-slate-700">{analysis.keyInformation.minAnnualRevenue ?? "Non précisé"}</p>
          </div>
        </CardContent>
      </Card>

      {/* Financial Requirements */}
      <Card>
        <CardHeader>
          <CardTitle>
            <CreditCard className="mr-2 h-5 w-5 text-slate-900" /> Exigences financières & cautions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50 p-4 rounded-lg">
              <p className="text-xs font-semibold text-slate-500 uppercase">Caution provisoire</p>
              <p className="text-slate-700">{analysis.keyInformation.bidGuarantee ?? "À vérifier dans le DAO"}</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-lg">
              <p className="text-xs font-semibold text-slate-500 uppercase">Chiffre d'affaires minimum</p>
              <p className="text-slate-700">{analysis.keyInformation.minAnnualRevenue ?? "À vérifier dans le DAO"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Eliminatory Clauses & Alerts */}
      {analysis.alerts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              <ShieldAlert className="mr-2 h-5 w-5 text-red-600" />
              Alertes & risques
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analysis.alerts.map((alert, i) => {
              const isEliminatory = alert.type === "eliminatory_clause";
              const isHighRisk = alert.severity === "high";
              return (
                <div
                  key={i}
                  className={`p-4 rounded-lg border-l-4 ${
                    isEliminatory || isHighRisk
                      ? "bg-red-50 border-red-500"
                      : alert.severity === "medium"
                      ? "bg-amber-50 border-amber-500"
                      : "bg-slate-50 border-slate-500"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 {isEliminatory || isHighRisk ? 'text-red-600' : alert.severity === 'medium' ? 'text-amber-600' : 'text-slate-600'}" />
                    <div>
                      <p className={`font-semibold sm:text-sm {isEliminatory ? 'text-red-800' : alert.severity === 'medium' ? 'text-amber-800' : 'text-slate-800'}`}>
                        {alert.title}
                      </p>
                      <p className="text-sm text-slate-600 mt-0.5">{alert.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Administrative Checklist */}
      <Card>
        <CardHeader>
          <CardTitle>
            <UserCheck className="mr-2 h-5 w-5 text-slate-900" />
            Checklist des pièces administratives
          </CardTitle>
          <p className="text-xs text-slate-500">
            Cochez les documents à réunir. Rouge = éliminatoire.
          </p>
        </CardHeader>
        <CardContent className="space-y-2">
          {analysis.administrativeChecklist.map((doc, i) => {
            const isEliminatory = doc.criticality === "eliminatoire";
            const isChecked = checkedDocs.has(doc.document);
            return (
              <div
                key={i}
                className={`flex items-start gap-3 p-3 rounded-lg border ${
                  isEliminatory ? "border-red-200 bg-red-50/50" : "border-slate-200 bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleDoc(doc.document)}
                  className={`mt-1 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 ${
                    isChecked ? "bg-slate-900 border-slate-900" : ""
                  }`}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold uppercase ${
                      isEliminatory ? "text-red-700" : "text-slate-500"
                    }`}>{isEliminatory ? "Éliminatoire" : "Standard"}</span>
                    <span className="text-xs text-slate-400">{doc.required ? "• Obligatoire" : "• Optionnel"}</span>
                  </div>
                  <p className={`text-sm font-medium ${isEliminatory ? "text-slate-900" : "text-slate-700"}`}>
                    {doc.document}
                  </p>
                  {doc.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{doc.description}</p>
                  )}
                </div>
              </div>
            );
          })}
          <p className="text-xs text-slate-500 mt-2">
            {checkedDocs.size} / {analysis.administrativeChecklist.length} documents préparés
          </p>
        </CardContent>
      </Card>
    </div>
  );
}