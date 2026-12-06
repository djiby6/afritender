"use client";

import React, { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import jsPDF from "jspdf";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSearch,
  FileText,
  Gauge,
  Plus,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  getActiveSessionEmail,
  getDefaultWorkspaceData,
  getAnalysesUsedThisMonth,
  canRunAnalysis,
  incrementMonthlyAnalysisCount,
  FREE_MONTHLY_LIMIT,
  PRO_MONTHLY_LIMIT,
  loadUserWorkspace,
  OrganizationProfile,
  saveUserWorkspace,
  TenderAnalysisRecord,
  TenderChecklistItem,
  Currency,
  CURRENCY_LABELS,
  COUNTRY_DEFAULT_CURRENCY,
  UserWorkspaceData,
} from "@/lib/afritender-storage";
import {
  getCloudConfig,
  signInWithEmail,
  signUpWithEmail,
  signOut,
  getCurrentUser,
  syncWorkspaceToCloud,
  pullWorkspaceFromCloud,
  fetchWorkspacePlanByEmail,
  CloudUser,
  CloudConfig,
  WorkspacePlanResult,
} from "@/lib/afritender-cloud";

/* ========================================================================
   Coordonnées de contact (variables d'environnement avec valeurs par défaut)
   ======================================================================== */

export const CONTACT_WHATSAPP =
  typeof process !== "undefined" && process.env
    ? (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP as string | undefined)
    : undefined;
export const CONTACT_WHATSAPP_DEFAULT = "212773591012";

export const CONTACT_EMAIL =
  typeof process !== "undefined" && process.env
    ? (process.env.NEXT_PUBLIC_CONTACT_EMAIL as string | undefined)
    : undefined;
export const CONTACT_EMAIL_DEFAULT = "marketingdj12@gmail.com";

function getContactWhatsApp(): string {
  return CONTACT_WHATSAPP ?? CONTACT_WHATSAPP_DEFAULT;
}

function getContactEmail(): string {
  return CONTACT_EMAIL ?? CONTACT_EMAIL_DEFAULT;
}

/* ========================================================================
   Tarifs localisés selon la devise du profil PME
   ======================================================================== */

interface PlanPrice {
  label: string;      // ex. "0 FCFA", "15 000 FCFA / mois"
  period: string;     // ex. "/ mois"
}

interface LocalizedPlans {
  free: PlanPrice;
  pro: PlanPrice;
  cabinet: PlanPrice;
}

function getLocalizedPlans(currency: Currency): LocalizedPlans {
  const isAfricanWest = currency === "XOF" || currency === "XAF";
  const isMorocco = currency === "MAD";
  const isEURorUSD =
    currency === "EUR" || currency === "USD";

  if (isAfricanWest) {
    return {
      free: { label: "0 FCFA", period: "" },
      pro: { label: "15 000 FCFA", period: "/ mois" },
      cabinet: { label: "75 000 FCFA", period: "/ mois" },
    };
  }
  if (isMorocco) {
    return {
      free: { label: "0 MAD", period: "" },
      pro: { label: "250 MAD", period: "/ mois" },
      cabinet: { label: "1 200 MAD", period: "/ mois" },
    };
  }
  // EUR / USD / autres devises : fallback en EUR
  return {
    free: { label: "0 €", period: "" },
    pro: { label: "29 €", period: "/ mois" },
    cabinet: { label: "79 €", period: "/ mois" },
  };
}

function formatCurrencyLabel(currency: Currency): string {
  const labels: Record<Currency, string> = {
    XOF: "FCFA",
    XAF: "FCFA",
    MAD: "MAD",
    DZD: "DZD",
    TND: "TND",
    LYD: "LYD",
    EGP: "EGP",
    MRU: "MRU",
    SDG: "SDG",
    SSP: "SSP",
    CVE: "CVE",
    GMD: "GMD",
    GHS: "GHS",
    GNF: "GNF",
    LRD: "LRD",
    NGN: "NGN",
    SLE: "SLE",
    CDF: "CDF",
    STN: "STN",
    BIF: "BIF",
    KMF: "KMF",
    DJF: "DJF",
    ERN: "ERN",
    ETB: "ETB",
    KES: "KES",
    MGA: "MGA",
    MUR: "MUR",
    RWF: "RWF",
    SCR: "SCR",
    SOS: "SOS",
    TZS: "TZS",
    UGX: "UGX",
    ZAR: "ZAR",
    AOA: "AOA",
    BWP: "BWP",
    LSL: "LSL",
    MWK: "MWK",
    MZN: "MZN",
    NAD: "NAD",
    SZL: "SZL",
    ZMW: "ZMW",
    ZWG: "ZWG",
    EUR: "€",
    USD: "$",
  };
  return labels[currency] ?? currency;
}

const PLAN_RANK: Record<"free" | "pro" | "cabinet", number> = {
  free: 0,
  pro: 1,
  cabinet: 2,
};

function highestPlan(
  a: "free" | "pro" | "cabinet",
  b: "free" | "pro" | "cabinet"
): "free" | "pro" | "cabinet" {
  return PLAN_RANK[a] >= PLAN_RANK[b] ? a : b;
}

const SAMPLE_BTP_TEXT = `AVIS D'APPEL D'OFFRES OUVERT N° 042/2026/BTP
Autorité contractante : Agence d'Aménagement et d'Infrastructures Publiques
Objet : Fourniture et pose de trappes de visite étanches, cloisons sèches et faux plafonds pour 12 bâtiments administratifs.
Date limite de dépôt : 2026-12-18
Exigences financières : Chiffre d'affaires annuel moyen des trois dernières années au moins égal à 100 000 000 XOF. Caution de soumission de 2 500 000 XOF.
Clauses éliminatoires :
- Absence du Registre de Commerce (RCCM) ou attestation fiscale valide.
- Non-présentation d'au moins deux attestations de bonne exécution dans le secteur BTP / second œuvre.
- Absence d'agrément technique ou certification qualité (ISO 9001 ou équivalent).`;

const SAMPLE_IT_TEXT = `AVIS D'APPEL D'OFFRES NATIONAL N° 118/2026/IT
Autorité contractante : Direction Générale de la Modernisation Numérique
Objet : Développement d'un portail web de dématérialisation, hébergement cloud sécurisé et maintenance applicative.
Date limite de dépôt : 2027-01-15
Exigences financières : Chiffre d'affaires annuel minimum de 50 000 000 XOF. Garantie de bonne exécution de 5% du montant du marché.
Clauses éliminatoires :
- Absence d'immatriculation fiscale et sociale à jour.
- Moins de 2 références vérifiables en développement web ou intégration logicielle.
- Dépôt hors délai ou offre financière non signée.`;

function formatReadableFileTitle(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ")
    .replace(/\b(PDF|TXT|DOC|XLS)\b/gi, (m) => m.toUpperCase());
}

const AFRICAN_COUNTRIES: string[] = [
  "Afrique du Sud",
  "Algérie",
  "Angola",
  "Bénin",
  "Botswana",
  "Burkina Faso",
  "Burundi",
  "Cameroun",
  "Cap-Vert",
  "Comores",
  "Congo",
  "Côte d'Ivoire",
  "Djibouti",
  "Égypte",
  "Érythrée",
  "Eswatini",
  "Éthiopie",
  "Gabon",
  "Gambie",
  "Ghana",
  "Guinée",
  "Guinée équatoriale",
  "Guinée-Bissau",
  "Kenya",
  "Lesotho",
  "Liberia",
  "Libye",
  "Madagascar",
  "Malawi",
  "Mali",
  "Maroc",
  "Maurice",
  "Mauritanie",
  "Mozambique",
  "Namibie",
  "Niger",
  "Nigeria",
  "Ouganda",
  "République centrafricaine",
  "République démocratique du Congo",
  "Rwanda",
  "São Tomé-et-Principe",
  "Sénégal",
  "Seychelles",
  "Sierra Leone",
  "Somalie",
  "Soudan",
  "Soudan du Sud",
  "Tanzanie",
  "Tchad",
  "Togo",
  "Tunisie",
  "Zambie",
  "Zimbabwe",
];

function getDeadlineBadge(deadline: string | undefined): {
  label: string;
  variant: "expired" | "today" | "urgent" | "soon" | "ok" | "none";
} | null {
  if (!deadline) {
    return { label: "Échéance à préciser", variant: "none" };
  }

  const parsed = Date.parse(deadline);
  if (Number.isNaN(parsed)) {
    return { label: "Échéance à préciser", variant: "none" };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadlineDate = new Date(parsed);
  deadlineDate.setHours(0, 0, 0, 0);

  const diffDays = Math.round(
    (deadlineDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays < 0) {
    return { label: "Expiré", variant: "expired" };
  }
  if (diffDays === 0) {
    return { label: "Aujourd'hui", variant: "today" };
  }
  if (diffDays <= 3) {
    return { label: `J-${diffDays} • Urgent`, variant: "urgent" };
  }
  if (diffDays <= 7) {
    return { label: `J-${diffDays}`, variant: "soon" };
  }
  return { label: `J-${diffDays}`, variant: "ok" };
}

function evaluateTenderLocally(
  rawText: string,
  profile: OrganizationProfile,
  completedChecklistCount: number,
  totalChecklistCount: number,
  isUnreadablePdf = false
): Omit<TenderAnalysisRecord, "id" | "createdAt"> {
  const lower = rawText.toLowerCase();
  const isUnreadable = /isunreadablepdf/.test(lower);

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const objectLine = lines.find((l) => /^objet\s*:/i.test(l));
  const title = objectLine
    ? objectLine.replace(/^objet\s*:\s*/i, "").slice(0, 120)
    : (lines[1] || lines[0] || "Appel d'offres analysé").slice(0, 120);

  const authorityLine = lines.find((l) =>
    /^(?:autorit[ée]\s+contractante|ma[îi]tre\s+d'ouvrage|organisme)\s*:\s*(.+)$/im.test(l)
  );
  const authority = authorityLine
    ? authorityLine.replace(/^(?:autorit[ée]\s+contractante|ma[îi]tre\s+d'ouvrage|organisme)\s*:\s*/i, "").trim().slice(0, 90)
    : "Autorité contractante non précisée";

  const dateMatch = rawText.match(/(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/);
  const deadline = dateMatch ? dateMatch[1] : "Non précisée";

  let score = 30;

  let financialPoints = 0;
  const recommendations: string[] = [];

  // 1. Adéquation sectorielle (jusqu'à +30 pts)
  const sectorLower = profile.sector.toLowerCase();
  const isBtpDoc = /(btp|trappe|cloison|b[âa]timent|travaux|g[ée]nie civil|construction|plafond)/i.test(lower);
  const isItDoc = /(web|logiciel|informatique|num[ée]rique|portail|cloud|d[ée]veloppement|it\b|r[ée]seau)/i.test(lower);
  const isElecDoc = /([ée]lectrique|basse tension|tableau|c[âa]blage|[ée]nergie)/i.test(lower);

  const sectorMatches =
    (isBtpDoc && /(btp|construction|travaux|b[âa]timent|second)/i.test(sectorLower)) ||
    (isItDoc && /(it|web|informatique|num[ée]rique|d[ée]veloppement|logiciel)/i.test(sectorLower)) ||
    (isElecDoc && /([ée]lectro|[ée]lectri|[ée]nergie|maintenance)/i.test(sectorLower)) ||
    (sectorLower.length > 2 && lower.includes(sectorLower.split(/[\s/]+/)[0]));
  const sectorPoints = sectorMatches ? 30 : 10;

  if (sectorMatches) {
    score += 30;
  } else {
    score += 10;
    recommendations.push(
      `Vérifiez la correspondance entre votre secteur (« ${profile.sector || "non renseigné"} ») et l'objet du marché, ou envisagez un groupement.`
    );
  }

  // 2. Capacité financière (jusqu'à +20 pts)
  const revenue = Number.parseFloat(profile.annualRevenue.replace(/[^\d.]/g, "")) || 0;
  if (revenue >= 100_000_000) {
    score += 20;
    financialPoints = 20;
  } else if (revenue >= 40_000_000) {
    score += 14;
    financialPoints = 14;
    recommendations.push(
      "Chiffre d'affaires intermédiaire : vérifiez le seuil minimum exigé dans le DAO."
    );
  } else {
    score += 6;
    financialPoints = 6;
    recommendations.push(
      "Renseignez votre chiffre d'affaires annuel réel ou préparez une attestation de capacité financière bancaire."
    );
  }

  // 3. Complétude administrative & checklist (jusqu'à +15 pts)
  const checklistRatio =
    totalChecklistCount > 0 ? completedChecklistCount / totalChecklistCount : 0;
  const checklistPoints = Math.round(checklistRatio * 10);
  score += checklistPoints;
  let adminPoints = 0;
  if (profile.companyName.trim() && profile.registrationNumber.trim()) {
    score += 5;
    adminPoints = 5;
  } else {
    recommendations.push(
      "Complétez le nom de l'entreprise et le N° RCCM / ICE / NINEA dans votre profil."
    );
  }
  const dossierPoints = checklistPoints + adminPoints;

  if (completedChecklistCount < totalChecklistCount) {
    recommendations.push(
      `${totalChecklistCount - completedChecklistCount} pièce(s) restante(s) sur ${totalChecklistCount} dans la checklist de soumission.`
    );
  }

  // 4. Agréments / Certifications (jusqu'à +5 pts)
  let certifPoints = 0;
  if (profile.certifications.trim()) {
    score += 5;
    certifPoints = 5;
  } else if (/(iso|agr[ée]ment|certification|qualibat)/i.test(lower)) {
    recommendations.push(
      "Le DAO mentionne des agréments ou certifications : ajoutez les vôtres dans le profil PME."
    );
  }

  const finalScore = Math.min(
    isUnreadable ? 62 : 100,
    Math.max(0, score)
  );
  const verdict: TenderAnalysisRecord["verdict"] =
    finalScore >= 75 ? "GO" : finalScore >= 50 ? "GO SOUS RÉSERVE" : "NO-GO";

  const eliminatoryClauses: string[] = [];
  const financialRequirements: string[] = [];

  for (const rawLine of lines) {
    let line = rawLine.replace(/^[-•*]\s*/, "").trim();

    // Ignorer les titres de section seuls
    if (/^(clauses\s+éliminatoires|exigences\s+financières)\s*:?\s*$/i.test(line)) {
      continue;
    }

    // Retirer les préfixes de section en début de ligne
    line = line.replace(/^(exigences\s+financières\s*:\s*|clauses\s+éliminatoires\s*:\s*)/i, "").trim();

    if (!line) continue;

    const lowerLine = line.toLowerCase();

    // 1. Priorité aux exigences techniques / administratives (pièces critiques)
    const isEliminatory = /(attestation|bonne exécution|référence|marchés? similaires|rccm|fiscale|quitus|agr[eé]ment|certification|non-présentation|absence|hors d[ée]lai|sign[ée]e|pièce|document requis)/i.test(line);

    // 2. Exigence financière uniquement si c'est réellement financier
    //    (chiffre d'affaires, caution, garantie, capacité financière, montant avec devise)
    //    ET que ce n'est pas une attestation de bonne exécution ou référence technique
    const isFinancial = /(chiffre d'affaires|caution|garantie|capacit[ée] financi[èe]re)/i.test(line)
      || /(xof|fcfa|mad|eur|usd|[€$])/.test(line) && !isEliminatory;

    if (isEliminatory) {
      eliminatoryClauses.push(line);
    } else if (isFinancial) {
      financialRequirements.push(line);
    }
  }

  // Dédupliquer
  const dedupedEliminatory = Array.from(new Set(eliminatoryClauses)).slice(0, 4);
  const dedupedFinancial = Array.from(new Set(financialRequirements)).slice(0, 3);

  if (dedupedEliminatory.length === 0) {
    dedupedEliminatory.push(
      "Pièces administratives légales à jour (RCCM / ICE / NINEA, quitus fiscal et social).",
      "Respect strict de la date et de l'heure limite de dépôt des plis."
    );
  }

  if (dedupedFinancial.length === 0) {
    dedupedFinancial.push(
      `Vérifier le montant de la caution de soumission et les états financiers exigés (${profile.currency}).`
    );
  }

  const eliminatoryClausesFinal = dedupedEliminatory;
  const financialRequirementsFinal = dedupedFinancial;

  if (recommendations.length === 0) {
    recommendations.push(
      "Profil bien aligné avec le dossier : finalisez la vérification des pièces de la checklist avant dépôt."
    );
  }

  if (isUnreadable) {
    recommendations.push(
      "Ce fichier semble illisible (PDF scanné ou encodage compressé). Copiez-collez le texte de l'avis d'appel d'offres (autorité, date limite, CA requis, pièces éliminatoires) pour affiner le score."
    );
  }

  return {
    title,
    authority,
    deadline,
    fitScore: finalScore,
    verdict,
    eliminatoryClauses: eliminatoryClausesFinal,
    financialRequirements: financialRequirementsFinal,
    recommendations,
    scoreBreakdown: [
      { label: "Base", points: 30, maxPoints: 30 },
      { label: "Secteur", points: sectorPoints, maxPoints: 30 },
      { label: "Capacité financière", points: financialPoints, maxPoints: 20 },
      { label: "Dossier & checklist", points: dossierPoints, maxPoints: 15 },
      { label: "Certifications", points: certifPoints, maxPoints: 5 },
    ],
  };
}

export function TenderWorkspace() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<UserWorkspaceData>(
    getDefaultWorkspaceData
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [tenderText, setTenderText] = useState("");
  const [isUnreadablePdf, setIsUnreadablePdf] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeAnalysis, setActiveAnalysis] =
    useState<TenderAnalysisRecord | null>(null);

  const [newChecklistLabel, setNewChecklistLabel] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualAuthority, setManualAuthority] = useState("");
  const [manualDeadline, setManualDeadline] = useState("");
  const [manualScore, setManualScore] = useState("80");
  const [currencyManuallySet, setCurrencyManuallySet] = useState(false);
  const [showAccompanimentPanel, setShowAccompanimentPanel] = useState(false);
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>({
    mode: "local",
    configured: false,
  });
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [showOffersPanel, setShowOffersPanel] = useState(false);
  const [showAccountPanel, setShowAccountPanel] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authNotice, setAuthNotice] = useState("");
  const [authError, setAuthError] = useState("");
  const [cloudSyncStatus, setCloudSyncStatus] = useState("");
  const [persistError, setPersistError] = useState<string | null>(null);
  const [quotaNotice, setQuotaNotice] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<{
    plan: "free" | "pro" | "cabinet";
    usage: number;
    limit: number;
    loading: boolean;
  } | null>(null);

  const [filterVerdict, setFilterVerdict] = useState<
    "Tous" | "GO" | "GO SOUS RÉSERVE" | "NO-GO"
  >("Tous");
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthority, setEditAuthority] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editScore, setEditScore] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const supabase = React.useMemo(() => createClient(), []);

  const refreshWorkspace = (forcedEmail?: string | null) => {
    // Pour les utilisateurs connectés via Supabase, getActiveSessionEmail()
    // retourne null (la clé afritender_direct_session n'est renseignée qu'en
    // mode hors cloud). On utilise donc cloudUser.email (ou l'email forcé
    // passé en argument pour contourner l'état React pas encore flushé) comme
    // source de vérité pour lire/ecrire sous la bonne clé localStorage.
    const email = forcedEmail ?? cloudUser?.email ?? getActiveSessionEmail();
    setUserEmail(email);
    // Lire depuis la clé email (compte connecté) ET depuis la clé invité
    // (analyses faites avant connexion), puis fusionner sans doublons.
    const loaded = loadUserWorkspace(email);
    const guestData = loadUserWorkspace();
    const loadedIds = new Set(loaded.analyses.map((a) => a.id));
    const mergedAnalyses = [
      ...loaded.analyses,
      ...guestData.analyses.filter((a) => a.id && !loadedIds.has(a.id)),
    ];
    const merged = { ...loaded, analyses: mergedAnalyses };
    setWorkspace(merged);
    // Détecter si la devise a été forcée manuellement (diffère du défaut du pays)
    const defaultCurrency = COUNTRY_DEFAULT_CURRENCY[merged.profile.country];
    setCurrencyManuallySet(
      defaultCurrency ? merged.profile.currency !== defaultCurrency : true
    );
    if (merged.analyses.length > 0) {
      setActiveAnalysis((prev) =>
        prev && merged.analyses.some((a) => a.id === prev.id)
          ? merged.analyses.find((a) => a.id === prev.id) ?? merged.analyses[0]
          : merged.analyses[0]
      );
    } else {
      setActiveAnalysis(null);
    }
  };

  const loadSubscription = async (email?: string | null) => {
    const targetEmail = email ?? cloudUser?.email ?? userEmail ?? getActiveSessionEmail();
    if (!targetEmail) {
      setSubscription({ plan: "free", usage: 0, limit: 5, loading: false });
      return;
    }
    setSubscription((prev) => ({
      ...(prev ?? { plan: "free", usage: 0, limit: 5 }),
      loading: true,
    }));
    try {
      const [planRes, usageRes] = await Promise.all([
        fetch(`/api/workspace/plan?email=${encodeURIComponent(targetEmail)}`),
        fetch(`/api/workspace/usage?email=${encodeURIComponent(targetEmail)}`),
      ]);
      const planData = await planRes.json();
      const usageData = await usageRes.json();
      setSubscription({
        plan:
          usageData.plan === "free" ||
          usageData.plan === "pro" ||
          usageData.plan === "cabinet"
            ? usageData.plan
            : planData.plan ?? "free",
        usage: typeof usageData.usage === "number" ? usageData.usage : 0,
        limit: typeof usageData.limit === "number" ? usageData.limit : 5,
        loading: false,
      });
    } catch {
      setSubscription({ plan: "free", usage: 0, limit: 5, loading: false });
    }
  };

  const handleCountryChange = (value: string) => {
    setWorkspace({
      ...workspace,
      profile: { ...workspace.profile, country: value },
    });
    if (!currencyManuallySet) {
      const defaultCurrency = COUNTRY_DEFAULT_CURRENCY[value];
      if (defaultCurrency) {
        setWorkspace((prev) => ({
          ...prev,
          profile: { ...prev.profile, currency: defaultCurrency },
        }));
      }
    }
  };

  useEffect(() => {
    refreshWorkspace();

    // Initialisation cloud (mode local par défaut, sans erreur si non configuré)
    const config = getCloudConfig();
    setCloudConfig(config);
    const initCloud = async () => {
      // Récupérer l'utilisateur avec retry : getCurrentUser() peut retourner
      // null au premier rendu (F5) si la session Supabase n'est pas encore
      // restaurée. On retente jusqu'à 15 fois avec un délai de 800ms.
      let user = await getCurrentUser();
      let retries = 0;
      while (!user && config.configured && retries < 15) {
        await new Promise((resolve) => setTimeout(resolve, 800));
        user = await getCurrentUser();
        retries++;
      }
      setCloudUser(user);

      if (user) {
        // Recharger le workspace avec la bonne clé email dès que cloudUser est connu.
        // On passe user.email directement (état React pas encore flushé après
        // setCloudUser) pour éviter de lire la clé invité vide.
        refreshWorkspace(user.email ?? getActiveSessionEmail() ?? undefined);
        if (config.configured) {
          setCloudSyncStatus("Connecté via Supabase");
          await loadWorkspaceFromCloudAuthoritative(user.email, user.id);
          // Re-synchroniser l'état après le chargement cloud pour garantir que
          // les analyses locales + cloud sont toutes présentes.
          refreshWorkspace(user.email);
          await loadSubscription(user.email);
        }
      } else if (!config.configured) {
        setCloudSyncStatus("Mode local (sauvegarde navigateur)");
      } else if (getActiveSessionEmail()) {
        // Session localStorage présente mais pas de session Supabase Auth :
        // récupérer le forfait depuis le serveur par e-mail.
        const planResult = await fetchWorkspacePlanByEmail(
          getActiveSessionEmail()!
        );
        if (planResult.ok && planResult.plan !== "free") {
          const updated = {
            ...workspace,
            plan: planResult.plan,
          };
          setWorkspace(updated);
          if (getActiveSessionEmail()) {
            saveUserWorkspace(updated, getActiveSessionEmail()!);
          }
          setCloudSyncStatus("Forfait récupéré depuis le cloud");
        } else if (!planResult.ok) {
          setCloudSyncStatus(
            `Erreur récupération forfait : ${planResult.error || "inconnue"}`
          );
        }
      }
      // Dernière tentative d'hydratation : si l'espace est encore vide,
      // tenter une fois de plus avec l'email disponible.
      if (workspace.analyses.length === 0) {
        const retryEmail = user?.email ?? getActiveSessionEmail();
        if (retryEmail) {
          refreshWorkspace(retryEmail);
        }
      }
      await loadSubscription(user?.email ?? getActiveSessionEmail());
    };
    initCloud();

    // Écouter les changements d'authentification Supabase pour recharger le workspace
    const authListener = supabase?.auth?.onAuthStateChange(
      async (_event: string, session: any) => {
        const user = session?.user
          ? { id: session.user.id, email: session.user.email ?? null }
          : null;
        setCloudUser(user ?? null);
        if (user?.id && config.configured) {
          setCloudSyncStatus("Connecté via Supabase");
          await loadWorkspaceFromCloudAuthoritative(user.email, user.id);
          refreshWorkspace(user.email);
          await loadSubscription(user.email);
        } else if (user) {
          // Utilisateur connu (mode local ou session restaurée) : hydrater
          // immédiatement depuis la bonne clé localStorage.
          setCloudSyncStatus("Connecté");
          refreshWorkspace(user.email);
          await loadSubscription(user.email);
        } else if (getActiveSessionEmail()) {
          const planResult = await fetchWorkspacePlanByEmail(
            getActiveSessionEmail()!
          );
          if (planResult.ok && planResult.plan !== "free") {
            const updated = {
              ...workspace,
              plan: planResult.plan,
            };
            setWorkspace(updated);
            if (getActiveSessionEmail()) {
              saveUserWorkspace(updated, getActiveSessionEmail()!);
            }
          } else if (!planResult.ok) {
            setCloudSyncStatus(
              `Erreur récupération forfait : ${planResult.error || "inconnue"}`
            );
          }
        }
      }
    );

    const onRefreshWorkspace = () => refreshWorkspace();
    window.addEventListener("afritender-session-change", onRefreshWorkspace);
    window.addEventListener("afritender-workspace-change", onRefreshWorkspace);
    window.addEventListener("storage", onRefreshWorkspace);

    return () => {
      window.removeEventListener(
        "afritender-session-change",
        onRefreshWorkspace
      );
      window.removeEventListener(
        "afritender-workspace-change",
        onRefreshWorkspace
      );
      window.removeEventListener("storage", onRefreshWorkspace);
      authListener?.data.subscription.unsubscribe();
    };
  }, [supabase]);

  const loadWorkspaceFromCloudAuthoritative = async (
    email: string | null,
    userId: string
  ) => {
    // Partie depuis le localStorage comme base (préserve les analyses locales)
    const localData = loadUserWorkspace(email);
    // S'assurer que les analyses locales (clé invité incluse) sont toujours
    // présentes, même si la clé email est vide ou absente (défense en profondeur).
    const guestData = loadUserWorkspace();
    const localIds = new Set(localData.analyses.map((a) => a.id));
    const mergedLocalAnalyses = [
      ...localData.analyses,
      ...guestData.analyses.filter((a) => a.id && !localIds.has(a.id)),
    ];
    let data: UserWorkspaceData = { ...localData, analyses: mergedLocalAnalyses };

    const result = await pullWorkspaceFromCloud(userId);
    if (
      result.ok &&
      result.data &&
      typeof result.data === "object" &&
      result.data !== null
    ) {
      const cloud = result.data as Record<string, unknown>;
      const rawPlan =
        typeof cloud.plan === "string" &&
        (cloud.plan === "free" ||
          cloud.plan === "pro" ||
          cloud.plan === "cabinet")
          ? cloud.plan
          : "free";

      // Fusionner les champs cloud par-dessus les données locales
      if (cloud.profile && typeof cloud.profile === "object") {
        data.profile = {
          ...data.profile,
          ...(cloud.profile as Partial<OrganizationProfile>),
        };
      }
      if (Array.isArray(cloud.checklist)) data.checklist = cloud.checklist;
      // Fusionner les analyses locales et cloud par id (sans doublons) au lieu
      // de remplacer l'historique local par le tableau cloud.
      if (Array.isArray(cloud.analyses)) {
        const localIds = new Set(data.analyses.map((a) => a.id));
        data.analyses = [
          ...data.analyses,
          ...cloud.analyses.filter((a) => a.id && !localIds.has(a.id)),
        ];
      }
      if (
        cloud.monthlyAnalysisCount &&
        typeof cloud.monthlyAnalysisCount === "object" &&
        !Array.isArray(cloud.monthlyAnalysisCount)
      ) {
        // Fusionner les compteurs mensuels locaux et cloud sans jamais
        // laisser une valeur cloud (0 ou ancienne) écraser un compteur local
        // plus récent. On prend le maximum par clef de mois.
        const cloudCounts = cloud.monthlyAnalysisCount as Record<string, number>;
        const mergedCounts: Record<string, number> = {
          ...data.monthlyAnalysisCount,
        };
        for (const [monthKey, cloudCount] of Object.entries(cloudCounts)) {
          const localCount = mergedCounts[monthKey] ?? 0;
          if (cloudCount > localCount) {
            mergedCounts[monthKey] = cloudCount;
          }
        }
        data.monthlyAnalysisCount = mergedCounts;
      }
      // Le plan Supabase est la source de vérité absolue
      data.plan = rawPlan;
    } else if (!result.ok) {
      // Erreur cloud : conserver les données locales mais signaler l'erreur
      setCloudSyncStatus(`Erreur cloud : ${result.error || "inconnue"}`);
    } else if (email) {
      // Aucun enregistrement cloud : les données locales sont déjà dans `data`
      setCloudSyncStatus("Données locales (aucun enregistrement cloud)");
    }

    setWorkspace(data);
    setUserEmail(email);
    // Persister dans localStorage pour cohérence avec refreshWorkspace
    if (email) {
      saveUserWorkspace(data, email);
    }
  };

  const persistWorkspace = async (updated: UserWorkspaceData) => {
    // Le plan Supabase est la source de vérité : l'état local ne doit jamais
    // rétrograder un forfait pro/cabinet en free avant d'être synchronisé.
    let planToSave = updated.plan;
    if (cloudConfig.configured && cloudUser) {
      const pullResult = await pullWorkspaceFromCloud(cloudUser.id);
      if (
        pullResult.ok &&
        pullResult.data &&
        typeof pullResult.data === "object" &&
        pullResult.data !== null
      ) {
        const cloud = pullResult.data as Record<string, unknown>;
        const cloudPlan =
          typeof cloud.plan === "string" &&
          (cloud.plan === "free" ||
            cloud.plan === "pro" ||
            cloud.plan === "cabinet")
            ? cloud.plan
            : "free";
        if (PLAN_RANK[cloudPlan] > PLAN_RANK[planToSave]) {
          planToSave = cloudPlan;
        }
      }
    }
    const toSave = { ...updated, plan: planToSave };
    setWorkspace(toSave);
    setPersistError(null);
    // Persistance locale immédiate (compte authentifié OU invité) afin que
    // l'historique survive à un rechargement (F5).
    // Pour les utilisateurs Supabase, userEmail peut être null car
    // getActiveSessionEmail() ne renseigne pas la clé afritender_direct_session
    // en mode cloud ; on utilise donc cloudUser.email comme clé de premier recours.
    const saveEmail = cloudUser?.email ?? userEmail;
    const localOk = saveUserWorkspace(toSave, saveEmail);
    if (!localOk) {
      const msg = "Échec de la sauvegarde locale (localStorage).";
      setPersistError(msg);
      setCloudSyncStatus(msg);
      return;
    }
    // Synchronisation cloud si connecté et configuré.
    // Le compteur mensuel (monthlyAnalysisCount) est délibérément exclu de la
    // charge utile client : il est la source de vérité côté serveur via
    // POST /api/workspace/usage. L'inclure ici réinitialiserait le compteur
    // serveur à chaque suppression d'un dossier, édition ou enregistrement
    // de profil (dernière écriture côté client gagne).
    if (cloudConfig.configured && cloudUser) {
      const cloudPayload: Partial<UserWorkspaceData> = { ...toSave };
      delete cloudPayload.monthlyAnalysisCount;
      const cloudResult = await syncWorkspaceToCloud(cloudUser.id, cloudPayload);
      if (!cloudResult.ok) {
        const msg = `Échec de la synchronisation cloud : ${cloudResult.error || "inconnue"}`;
        setPersistError(msg);
        setCloudSyncStatus(msg);
        return;
      }
    }
  };

  const handleCloudAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setCloudLoading(true);
    setAuthNotice("");
    setAuthError("");
    try {
      const result =
        authMode === "signin"
          ? await signInWithEmail(authEmail, authPassword)
          : await signUpWithEmail(authEmail, authPassword);
      if (result.ok) {
        const user = await getCurrentUser();
        setCloudUser(user);
        if (user) {
          setCloudSyncStatus("Connecté via Supabase");
          await loadWorkspaceFromCloudAuthoritative(user.email, user.id);
        }
        setAuthNotice(
          authMode === "signin" ? "Connecté(e) avec succès" : "Compte créé avec succès"
        );
        setAuthEmail("");
        setAuthPassword("");
      } else {
        setAuthError(result.error || "Échec de l'authentification");
      }
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setCloudLoading(false);
    }
  };

  const handleCloudSignOut = async () => {
    setCloudLoading(true);
    try {
      await signOut();
      setCloudUser(null);
      setCloudSyncStatus("");
      setWorkspace(getDefaultWorkspaceData());
      setUserEmail(null);
      setAuthNotice("Déconnecté(e)");
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setCloudLoading(false);
    }
  };

  const handleSyncToCloud = async () => {
    setCloudLoading(true);
    try {
      if (!cloudUser) {
        setAuthError("Aucun utilisateur connecté");
        return;
      }
      const result = await syncWorkspaceToCloud(cloudUser.id, workspace);
      if (result.ok) {
        setAuthNotice("Synchronisation cloud réussie");
      } else {
        setAuthError(result.error || "Échec de la synchronisation");
      }
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setCloudLoading(false);
    }
  };

  const handlePullFromCloud = async () => {
    setCloudLoading(true);
    try {
      if (!cloudUser) {
        setAuthError("Aucun utilisateur connecté");
        return;
      }
      const result = await pullWorkspaceFromCloud(cloudUser.id);
      if (result.ok && result.data) {
        await loadWorkspaceFromCloudAuthoritative(cloudUser.email, cloudUser.id);
        setAuthNotice("Récupération cloud réussie");
      } else {
        setAuthError(result.error || "Aucune donnée cloud disponible");
      }
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setCloudLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistWorkspace(workspace);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleCopySummary = async () => {
    if (!activeAnalysis) return;

    const summary = [
      `Appel d'offres : ${activeAnalysis.title}`,
      `Autorité : ${activeAnalysis.authority}`,
      `Date limite : ${activeAnalysis.deadline}`,
      `Verdict : ${activeAnalysis.verdict}`,
      `Score : ${activeAnalysis.fitScore} / 100`,
      ...(activeAnalysis.notes ? [`Notes : ${activeAnalysis.notes}`] : []),
      ``,
      `Clauses éliminatoires :`,
      ...activeAnalysis.eliminatoryClauses.map((c) => `- ${c}`),
      ``,
      `Exigences financières :`,
      ...activeAnalysis.financialRequirements.map((r) => `- ${r}`),
      ``,
      `Recommandations :`,
      ...activeAnalysis.recommendations.map((r) => `- ${r}`),
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = summary;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand("copy");
      } catch {
        // Ignorer si la copie échoue totalement
      } finally {
        document.body.removeChild(textarea);
      }
    }

    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  const handleRecalculate = async () => {
    if (!activeAnalysis) return;

    setRecalculating(true);

    try {
      // Recalculer à partir du texte source conservé ou du texte actuel
      const sourceText = activeAnalysis.sourceText ?? tenderText.trim();

      if (!sourceText) {
        setRecalculating(false);
        return;
      }

      const completedCount = workspace.checklist.filter((i) => i.completed).length;
      const evaluated = evaluateTenderLocally(
        sourceText,
        workspace.profile,
        completedCount,
        workspace.checklist.length,
        false
      );

      const updatedRecord: TenderAnalysisRecord = {
        ...activeAnalysis,
        ...evaluated,
        createdAt: new Date().toLocaleDateString("fr-FR"),
        sourceText: activeAnalysis.sourceText ?? tenderText.trim(),
      };

      const updated: UserWorkspaceData = {
        ...workspace,
        analyses: workspace.analyses.map((a) =>
          a.id === activeAnalysis.id ? updatedRecord : a
        ),
      };

      setWorkspace(updated);
      setActiveAnalysis(updatedRecord);
      await persistWorkspace(updated);
    } finally {
      setRecalculating(false);
    }
  };

  const handleExportPdf = () => {
    if (!activeAnalysis) return;

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const setSectionTitle = (text: string) => {
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(text, margin, y);
      y += 7;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.5);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
    };

    const addParagraph = (text: string, indent = 0, lineHeight = 5) => {
      const lines = doc.splitTextToSize(text, contentWidth - indent);
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(lines, margin + indent, y);
      y += lines.length * lineHeight + 3;
    };

    const addList = (items: string[], emptyLabel = "Aucune") => {
      if (items.length === 0) {
        addParagraph(`• ${emptyLabel}`);
        return;
      }
      items.forEach((item) => {
        addParagraph(`• ${item}`, 0, 4.5);
      });
    };

    // En-tête
    doc.setFontSize(17);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(4, 120, 87);
    doc.text("AfriTender — Rapport d'analyse Go/No-Go", margin, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Généré le ${new Date().toLocaleDateString("fr-FR")}`,
      margin,
      y
    );
    y += 10;

    // Informations PME
    if (
      workspace.profile.companyName ||
      workspace.profile.registrationNumber ||
      workspace.profile.sector ||
      workspace.profile.country
    ) {
      setSectionTitle("Informations PME");
      const pmeLines: string[] = [];
      if (workspace.profile.companyName)
        pmeLines.push(`Entreprise : ${workspace.profile.companyName}`);
      if (workspace.profile.country)
        pmeLines.push(`Pays : ${workspace.profile.country}`);
      if (workspace.profile.registrationNumber)
        pmeLines.push(`N° d'enregistrement : ${workspace.profile.registrationNumber}`);
      if (workspace.profile.sector) pmeLines.push(`Secteur : ${workspace.profile.sector}`);
      pmeLines.forEach((line) => addParagraph(line));
      y += 2;
    }

    // Encadré récapitulatif
    const badge = getDeadlineBadge(activeAnalysis.deadline);
    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y, contentWidth, 32, 3, 3, "FD");
    y += 6;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text("Appel d'offres", margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    const titleLines = doc.splitTextToSize(activeAnalysis.title, contentWidth - 30);
    doc.text(titleLines, margin, y);
    y += titleLines.length * 4.5 + 3;

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Autorité contractante", margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    const authorityLines = doc.splitTextToSize(
      activeAnalysis.authority,
      contentWidth - 30
    );
    doc.text(authorityLines, margin, y);
    y += authorityLines.length * 4.5 + 3;

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Date limite", margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    const deadlineText = `${activeAnalysis.deadline}${
      badge ? ` — ${badge.label}` : ""
    }`;
    const deadlineLines = doc.splitTextToSize(deadlineText, contentWidth - 30);
    doc.text(deadlineLines, margin, y);
    y += deadlineLines.length * 4.5 + 7;

    // Verdict & score
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Verdict", margin, y);
    y += 4;
    const verdictColors: Record<string, [number, number, number]> = {
      GO: [22, 101, 52],
      "GO SOUS RÉSERVE": [146, 64, 14],
      "NO-GO": [153, 27, 27],
    };
    const verdictColor = verdictColors[activeAnalysis.verdict] ?? [100, 116, 139];
    doc.setFillColor(...verdictColor);
    doc.setTextColor(255, 255, 255);
    const verdictWidth = doc.getTextWidth(activeAnalysis.verdict) + 6;
    doc.roundedRect(margin, y - 2, verdictWidth, 6, 2, 2, "F");
    doc.text(activeAnalysis.verdict, margin + 3, y + 2);
    y += 10;

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Score", margin, y);
    y += 4;
    doc.setFontSize(26);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(`${activeAnalysis.fitScore}`, margin, y);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(" / 100", margin + doc.getTextWidth(`${activeAnalysis.fitScore}`) + 1, y + 1);
    y += 12;

    // Décomposition du score
    setSectionTitle("Décomposition du score");
    if (activeAnalysis.scoreBreakdown) {
      activeAnalysis.scoreBreakdown.forEach((item) => {
        doc.setFontSize(11);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(71, 85, 105);
        doc.text(item.label, margin, y);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(15, 23, 42);
        doc.text(`${item.points} / ${item.maxPoints}`, pageWidth - margin - 20, y);
        y += 5;
      });
      y += 3;
    } else {
      addParagraph("Non disponible");
    }

    // Clauses éliminatoires
    setSectionTitle("Clauses éliminatoires & pièces critiques");
    addList(activeAnalysis.eliminatoryClauses);

    // Exigences financières
    setSectionTitle("Exigences financières");
    addList(activeAnalysis.financialRequirements);

    // Recommandations
    setSectionTitle("Recommandations pour votre PME");
    addList(activeAnalysis.recommendations);

    // Notes
    if (activeAnalysis.notes) {
      setSectionTitle("Notes personnelles");
      addParagraph(activeAnalysis.notes);
    }

    // Préparation du dossier avant soumission
    setSectionTitle("Préparation du dossier avant soumission");
    const checkedCount = workspace.checklist.filter((i) => i.completed).length;
    const totalCount = workspace.checklist.length;
    const uncheckedItems = workspace.checklist.filter((i) => !i.completed);

    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Progression de la checklist : ${checkedCount} / ${totalCount}`,
      margin,
      y
    );
    y += 6;

    const statusText =
      checkedCount === totalCount
        ? "Dossier complet — Toutes les pièces sont cochées."
        : "Pièces à vérifier — Certaines pièces de la checklist ne sont pas encore cochées.";
    const statusColor = checkedCount === totalCount ? [22, 101, 52] : [146, 64, 14];
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(statusText, margin, y);
    y += 7;

    if (uncheckedItems.length > 0) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text("Éléments restants :", margin, y);
      y += 5;
      uncheckedItems.forEach((item) => {
        doc.setFontSize(10);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(71, 85, 105);
        doc.text(`• ${item.label}`, margin + 2, y);
        y += 4.5;
      });
      y += 3;
    }

    if (activeAnalysis.eliminatoryClauses.length > 0) {
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(153, 27, 27);
      doc.text(
        "⚠ Vérifiez les clauses éliminatoires avant le dépôt du dossier.",
        margin,
        y
      );
      y += 6;
    }

    // Pied de page
    y += 4;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    const footerText = "Généré par AfriTender — Rapport d'analyse Go/No-Go";
    doc.text(footerText, pageWidth / 2, y, { align: "center" });

    const safeTitle = activeAnalysis.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    doc.save(`afritender-rapport-go-no-go-${safeTitle || "dossier"}.pdf`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setIsUnreadablePdf(false);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let text = "";

      // Détecter un en-tête PDF
      const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46]); // "%PDF"
      const isPdf =
        bytes.length >= 4 &&
        bytes[0] === pdfHeader[0] &&
        bytes[1] === pdfHeader[1] &&
        bytes[2] === pdfHeader[2] &&
        bytes[3] === pdfHeader[3];

      if (isPdf) {
        // Extraire les segments lisibles (caractères imprimables ASCII) hors flux binaires bruts
        let readable = "";
        let current = "";
        for (let i = 0; i < bytes.length; i++) {
          const b = bytes[i];
          // Caractères imprimables : 32-126, plus saut de ligne / tab
          if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
            current += String.fromCharCode(b);
          } else {
            if (current.length >= 3) {
              readable += current + " ";
            }
            current = "";
          }
        }
        if (current.length >= 3) readable += current;

        text = readable
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 12000);

        const readableRatio = text.length / Math.max(bytes.length, 1);
        if (text.length < 40 || readableRatio < 0.02) {
          setIsUnreadablePdf(true);
          setTenderText(
            `[PDF ILLISIBLE] ${formatReadableFileTitle(file.name)}\n\nCe fichier PDF semble scanné ou compressé. Aucune requête textuelle exploitable n'a été extraite automatiquement. Veuillez copier-coller le texte de l'avis d'appel d'offres (autorité contractante, objet, date limite, exigences financières, clauses éliminatoires) ci-dessous pour obtenir un score d'adéquation fiable.\n\n---\nDocument : ${file.name}\nTaille : ${(bytes.length / 1024).toFixed(1)} Ko`
          );
          return;
        }
      } else {
        const decoder = new TextDecoder("utf-8", { fatal: false });
        text = decoder.decode(bytes).slice(0, 12000);
      }

      if (!text || text.trim().length < 10) {
        setIsUnreadablePdf(true);
        setTenderText(
          `[FICHIER ILLISIBLE] ${formatReadableFileTitle(file.name)}\n\nLe contenu extrait est trop court ou illisible. Veuillez copier-coller le texte de l'avis d'appel d'offres pour obtenir un score fiable.\n\n---\nDocument : ${file.name}`
        );
        return;
      }

      setIsUnreadablePdf(false);
      setTenderText(text);
    } catch {
      setIsUnreadablePdf(true);
      setTenderText(
        `[ERREUR DE LECTURE] ${formatReadableFileTitle(file.name)}\n\nImpossible de lire ce fichier. Veuillez copier-coller le texte de l'avis d'appel d'offres manuellement.\n\n---\nDocument : ${file.name}`
      );
    }
  };

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    const sourceText = tenderText.trim();
    if (!sourceText) return;

    const used = subscription?.usage ?? 0;
    const limit = subscription?.limit ?? 5;
    if (!canRunAnalysis(workspace) || used >= limit) {
      setQuotaNotice(
        `Quota mensuel atteint (${used} / ${limit} analyses utilisées). Passez au plan Cabinet pour des analyses illimitées.`
      );
      return;
    }

    setQuotaNotice(null);

    // Éviter un doublon exact consécutif (même titre et même score)
    const lastAnalysis = workspace.analyses[0];
    if (
      lastAnalysis &&
      lastAnalysis.title ===
        (sourceText.match(/^Objet\s*:\s*(.+)/im)?.[1]?.trim() ||
          sourceText.split("\n")[0]?.trim() ||
          "") &&
      lastAnalysis.fitScore ===
        evaluateTenderLocally(
          sourceText,
          workspace.profile,
          workspace.checklist.filter((i) => i.completed).length,
          workspace.checklist.length,
          isUnreadablePdf
        ).fitScore
    ) {
      setActiveAnalysis(lastAnalysis);
      return;
    }

    setAnalyzing(true);
    try {
      const completedCount = workspace.checklist.filter((i) => i.completed).length;
      const evaluated = evaluateTenderLocally(
        sourceText,
        workspace.profile,
        completedCount,
        workspace.checklist.length,
        isUnreadablePdf
      );

      const newRecord: TenderAnalysisRecord = {
        ...evaluated,
        id: `ao-${Date.now()}`,
        createdAt: new Date().toLocaleDateString("fr-FR"),
        sourceText,
      };

      // Le compteur est incrémenté sur l'espace courant (sans l'enregistrement
      // en cours pour éviter le double comptage à la toute première analyse),
      // puis le nouveau dossier est ajouté en tête de liste.
      const counted = incrementMonthlyAnalysisCount(workspace);
      const updated: UserWorkspaceData = {
        ...counted,
        analyses: [newRecord, ...workspace.analyses],
      };

      setActiveAnalysis(newRecord);
      await persistWorkspace(updated);
      // Mise à jour immédiate de l'interface avant la réponse serveur.
      setSubscription((prev) => (prev ? { ...prev, usage: prev.usage + 1 } : prev));
      // Source de vérité : incrémentation côté serveur, indépendante de
      // l'état client (cloudUser / localStorage). Réconciliation de l'affichage.
      try {
        const targetEmail = cloudUser?.email ?? userEmail ?? getActiveSessionEmail();
        if (targetEmail) {
          const incRes = await fetch(
            `/api/workspace/usage?email=${encodeURIComponent(targetEmail)}`,
            { method: "POST", cache: "no-store" }
          );
          if (incRes.ok) {
            const incData = await incRes.json();
            const validPlan =
              incData.plan === "free" ||
              incData.plan === "pro" ||
              incData.plan === "cabinet"
                ? incData.plan
                : "free";
            setSubscription((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                plan: validPlan,
                usage: typeof incData.usage === "number" ? incData.usage : prev.usage,
                limit:
                  validPlan === "cabinet"
                    ? Infinity
                    : typeof incData.limit === "number"
                    ? incData.limit
                    : prev.limit,
              };
            });
          }
        }
      } catch {
        // L'optimiste (+1) est conservé en cas d'échec serveur.
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleToggleChecklist = (id: string) => {
    const updated: UserWorkspaceData = {
      ...workspace,
      checklist: workspace.checklist.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      ),
    };
    persistWorkspace(updated);
  };

  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newChecklistLabel.trim();
    if (!label) return;

    const updated: UserWorkspaceData = {
      ...workspace,
      checklist: [
        ...workspace.checklist,
        { id: `item-${Date.now()}`, label, completed: false },
      ],
    };
    persistWorkspace(updated);
    setNewChecklistLabel("");
  };

  const handleDeleteChecklistItem = (id: string) => {
    const updated: UserWorkspaceData = {
      ...workspace,
      checklist: workspace.checklist.filter((item) => item.id !== id),
    };
    persistWorkspace(updated);
  };

  const handleAddManualRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualAuthority.trim()) return;

    const parsedScore = Math.min(
      100,
      Math.max(0, Number.parseInt(manualScore, 10) || 0)
    );

    const record: TenderAnalysisRecord = {
      id: `ao-${Date.now()}`,
      title: manualTitle.trim(),
      authority: manualAuthority.trim(),
      deadline: manualDeadline || "Non précisée",
      fitScore: parsedScore,
      verdict:
        parsedScore >= 75
          ? "GO"
          : parsedScore >= 50
          ? "GO SOUS RÉSERVE"
          : "NO-GO",
      eliminatoryClauses: [
        "Vérifier la validité du RCCM / ICE / NINEA et du quitus fiscal avant dépôt.",
      ],
      financialRequirements: [
        `Vérifier la caution de soumission et la capacité financière (${workspace.profile.currency}).`,
      ],
      recommendations: [
        "Dossier ajouté manuellement au suivi. Complétez la checklist associée.",
      ],
      createdAt: new Date().toLocaleDateString("fr-FR"),
    };

    const updated: UserWorkspaceData = {
      ...workspace,
      analyses: [record, ...workspace.analyses],
    };
    setActiveAnalysis(record);
    await persistWorkspace(updated);

    setManualTitle("");
    setManualAuthority("");
    setManualDeadline("");
    setManualScore("80");
  };

  const handleDeleteAnalysis = (id: string) => {
    const remaining = workspace.analyses.filter((item) => item.id !== id);
    const updated: UserWorkspaceData = {
      ...workspace,
      analyses: remaining,
    };
    if (activeAnalysis?.id === id) {
      setActiveAnalysis(remaining[0] ?? null);
    }
    persistWorkspace(updated);
  };

  const handleEditAnalysis = (ao: TenderAnalysisRecord) => {
    setEditingId(ao.id);
    setEditTitle(ao.title);
    setEditAuthority(ao.authority);
    setEditDeadline(ao.deadline);
    setEditScore(String(ao.fitScore));
    setEditNotes(ao.notes ?? "");
  };

  const handleCancelEditAnalysis = () => {
    setEditingId(null);
    setEditTitle("");
    setEditAuthority("");
    setEditDeadline("");
    setEditScore("");
    setEditNotes("");
  };

  const handleSaveEditAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;

    const parsedScore = Math.min(
      100,
      Math.max(0, Number.parseInt(editScore, 10) || 0)
    );
    const verdict: TenderAnalysisRecord["verdict"] =
      parsedScore >= 75
        ? "GO"
        : parsedScore >= 50
        ? "GO SOUS RÉSERVE"
        : "NO-GO";

    const existing = workspace.analyses.find((a) => a.id === editingId);
    if (!existing) {
      handleCancelEditAnalysis();
      return;
    }

    const updatedRecord: TenderAnalysisRecord = {
      ...existing,
      title: editTitle.trim(),
      authority: editAuthority.trim(),
      deadline: editDeadline || "Non précisée",
      fitScore: parsedScore,
      verdict,
      notes: editNotes.trim() || undefined,
    };

    const updated: UserWorkspaceData = {
      ...workspace,
      analyses: workspace.analyses.map((a) =>
        a.id === editingId ? updatedRecord : a
      ),
    };

    setWorkspace(updated);
    if (activeAnalysis?.id === editingId) {
      setActiveAnalysis(updatedRecord);
    }
    await persistWorkspace(updated);
    handleCancelEditAnalysis();
  };

  const completedCount = workspace.checklist.filter((i) => i.completed).length;
  const displayedScore = activeAnalysis ? activeAnalysis.fitScore : 0;

  const verdictCounts: Record<string, number> = {
    Tous: workspace.analyses.length,
    GO: workspace.analyses.filter((a) => a.verdict === "GO").length,
    "GO SOUS RÉSERVE": workspace.analyses.filter(
      (a) => a.verdict === "GO SOUS RÉSERVE"
    ).length,
    "NO-GO": workspace.analyses.filter((a) => a.verdict === "NO-GO").length,
  };

  const filteredAnalyses = workspace.analyses.filter((ao) => {
    const byVerdict =
      filterVerdict === "Tous" || ao.verdict === filterVerdict;
    const q = searchQuery.toLowerCase().trim();
    const bySearch =
      !q ||
      ao.title.toLowerCase().includes(q) ||
      ao.authority.toLowerCase().includes(q);
    return byVerdict && bySearch;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 bg-gradient-afri-soft min-h-[calc(100vh-4rem)]">
      {/* Bandeau statut & Score d'adéquation global */}
      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-3 md:items-center">
        <div className="md:col-span-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
              <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
                {cloudUser ? (cloudConfig.configured ? "Connecté via Supabase" : "Connecté") : "Mode local"}
              </span>
              {cloudSyncStatus && (
                <span
                  className={`text-xs font-medium ${cloudSyncStatus.startsWith("Erreur") ? "text-red-600" : "text-slate-500"}`}
                >
                  {cloudSyncStatus}
                </span>
              )}
              {persistError && (
                <span className="text-xs font-medium text-red-600 bg-red-50 px-2 py-0.5 rounded">
                  ⚠ {persistError}
                </span>
              )}
              {cloudUser ? (
                <span className="text-xs font-medium text-slate-800">
                  {cloudUser.email}
                </span>
              ) : (
                <span className="text-xs font-medium text-slate-500">
                  Sauvegarde navigateur
                </span>
              )}
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              Dossier : {completedCount}/{workspace.checklist.length} pièces prêtes
            </span>
            {subscription?.loading ? (
              <span className="rounded-full px-3 py-1 text-xs font-medium text-slate-500">
                Chargement du quota…
              </span>
            ) : subscription?.plan === "free" ? (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 border border-amber-200">
                Analyses : {subscription.usage} / {subscription.limit} utilisées ce mois
              </span>
            ) : subscription?.plan === "pro" ? (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 border border-emerald-200">
                Plan Pro — {subscription.usage} / {subscription.limit} analyses utilisées ce mois
              </span>
            ) : (
              <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-purple-800 border border-purple-200">
                Plan Cabinet — Analyses illimitées
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAccountPanel(true)}
              className="ml-2 flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {cloudUser ? "Compte" : "Se connecter"}
            </button>
            {cloudUser?.email === "marketingdj12@gmail.com" && (
              <a
                href="/admin"
                className="ml-2 text-xs text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-medium"
              >
                Admin
              </a>
            )}
          </div>
          <h2 className="mt-2 text-lg font-bold sm:text-xl min-w-0 break-words">
            <span className="text-gradient-afri">
              Espace PME & Analyse d&apos;Appels d&apos;Offres
            </span>
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Configurez votre profil une seule fois, analysez un avis d&apos;appel
            d&apos;offres et suivez vos scores Go/No-Go dans un espace unifié.
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-3 md:justify-end min-w-0 w-full">
          <div className="flex items-center gap-2 text-emerald-800 min-w-0">
            <Gauge className="h-6 w-6"/>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide">
                Score d&apos;adéquation
              </p>
              <p className="text-xs text-emerald-700 truncate min-w-0">
                {activeAnalysis ? activeAnalysis.verdict : "En attente d'analyse"}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end md:items-center gap-2 text-right min-w-0 w-full md:w-auto">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-extrabold text-slate-900">
                {displayedScore}
              </span>
              <span className="text-sm font-semibold text-slate-500"> / 100</span>
            </div>
            <div className="flex flex-wrap justify-center md:justify-end gap-2 mt-2 md:mt-0 min-w-0 w-full md:w-auto">
              <button
                type="button"
                onClick={() => setShowOffersPanel(true)}
                className="flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-lg border border-amber-600 bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400 hover:shadow-md"
              >
                Voir les offres
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Grille principale : Profil PME unifié + Analyse d'appel d'offres */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Colonne gauche : Profil PME + Checklist (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-1 flex items-center gap-2 text-emerald-700">
              <Building2 className="h-5 w-5"/>
              <h3 className="text-lg font-bold text-slate-900">
                Profil PME & Organisation
              </h3>
            </div>
            <p className="mb-4 text-xs text-slate-500">
              Paramètres utilisés pour évaluer votre éligibilité aux marchés.
            </p>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nom de l&apos;entreprise
                </label>
                <input
                  type="text"
                  value={workspace.profile.companyName}
                  onChange={(e) =>
                    setWorkspace({
                      ...workspace,
                      profile: { ...workspace.profile, companyName: e.target.value },
                    })
                  }
                  placeholder="Ex: Baobab Digital SARL"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pays
                  </label>
                  <select
                    value={workspace.profile.country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {AFRICAN_COUNTRIES.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    N° RCCM / ICE / NINEA
                  </label>
                  <input
                    type="text"
                    value={workspace.profile.registrationNumber}
                    onChange={(e) =>
                      setWorkspace({
                        ...workspace,
                        profile: {
                          ...workspace.profile,
                          registrationNumber: e.target.value,
                        },
                      })
                    }
                    placeholder="SN-DKR-2026-B-456"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Secteur d&apos;activité
                </label>
                <input
                  type="text"
                  value={workspace.profile.sector}
                  onChange={(e) =>
                    setWorkspace({
                      ...workspace,
                      profile: { ...workspace.profile, sector: e.target.value },
                    })
                  }
                  placeholder="BTP / Construction, IT, Électricité..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Devise
                  </label>
                  <select
                    value={workspace.profile.currency}
                    onChange={(e) => {
                      setCurrencyManuallySet(true);
                      setWorkspace({
                        ...workspace,
                        profile: { ...workspace.profile, currency: e.target.value as Currency },
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {Object.entries(CURRENCY_LABELS).map(([code, label]) => (
                      <option key={code} value={code as Currency}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Chiffre d&apos;affaires annuel
                  </label>
                  <input
                    type="text"
                    value={workspace.profile.annualRevenue}
                    onChange={(e) =>
                      setWorkspace({
                        ...workspace,
                        profile: {
                          ...workspace.profile,
                          annualRevenue: e.target.value,
                        },
                      })
                    }
                    placeholder="150000000"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Agréments / Certifications
                </label>
                <input
                  type="text"
                  value={workspace.profile.certifications}
                  onChange={(e) =>
                    setWorkspace({
                      ...workspace,
                      profile: {
                        ...workspace.profile,
                        certifications: e.target.value,
                      },
                    })
                  }
                  placeholder="ISO 9001, Qualibat, Agrément État"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                {savedNotice ? (
                  <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4"/>
                    Profil enregistré
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    {userEmail ? "Sauvegarde liée à votre compte" : "Connectez-vous pour persister"}
                  </span>
                )}

                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-full btn-gradient-afri px-4 py-2 text-xs font-semibold text-white transition"
                >
                  <Save className="h-3.5 w-3.5"/>
                  Enregistrer le profil
                </button>
              </div>
            </form>
          </div>

          {/* Checklist de soumission */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700">
                <ClipboardList className="h-5 w-5"/>
                <h3 className="text-lg font-bold text-slate-900">
                  Checklist de Soumission
                </h3>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {completedCount}/{workspace.checklist.length}
              </span>
            </div>

            <div className="mb-3 space-y-2">
              {workspace.checklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2"
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-slate-800">
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => handleToggleChecklist(item.id)}
                      className="h-4 w-4 accent-emerald-700"
                    />
                    <span
                      className={
                        item.completed ? "text-slate-400 line-through" : undefined
                      }
                    >
                      {item.label}
                    </span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleDeleteChecklistItem(item.id)}
                    aria-label="Supprimer"
                    className="text-slate-400 transition hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4"/>
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddChecklistItem} className="flex gap-2">
              <input
                type="text"
                value={newChecklistLabel}
                onChange={(e) => setNewChecklistLabel(e.target.value)}
                placeholder="Ajouter une pièce requise..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center gap-1 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-600"
              >
                <Plus className="h-4 w-4"/>
                Ajouter
              </button>
            </form>
          </div>
        </div>

        {/* Colonne droite : Analyse d'appel d'offres + Résultats Go/No-Go (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-700">
                <FileSearch className="h-5 w-5"/>
                <h3 className="text-lg font-bold text-slate-900">
                  Analyse d&apos;appel d&apos;offres
                </h3>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUploadedFileName(null);
                    setTenderText(SAMPLE_BTP_TEXT);
                  }}
                  className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Exemple BTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadedFileName(null);
                    setTenderText(SAMPLE_IT_TEXT);
                  }}
                  className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Exemple IT
                </button>
              </div>
            </div>

            <p className="mb-4 text-xs text-slate-500">
              Importez un avis d&apos;appel d&apos;offres, collez son texte ou chargez un
              exemple pour calculer votre score Go/No-Go.
            </p>

            <form onSubmit={handleRunAnalysis} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <FileText className="h-4 w-4 text-emerald-700"/>
                  <span>
                    {uploadedFileName
                      ? `Fichier sélectionné : ${uploadedFileName}`
                      : "Importer un fichier PDF ou TXT d'avis d'appel d'offres"}
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.doc,.docx"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Upload className="h-3.5 w-3.5"/>
                  Parcourir
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Texte de l&apos;avis d&apos;appel d&apos;offres
                </label>
                <textarea
                  rows={6}
                  value={tenderText}
                  onChange={(e) => setTenderText(e.target.value)}
                  placeholder="Collez ici le texte de l'avis d'appel d'offres..."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                {quotaNotice && (
                  <div className="mb-3 w-full rounded-lg border border-red-200 bg-red-50 p-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5"/>
                      <div className="text-sm text-red-800">
                        <p className="font-semibold mb-1">
                          Quota mensuel atteint
                        </p>
                        <p className="text-xs">{quotaNotice}</p>
                      </div>
                    </div>
                  </div>
                )}
                {!canRunAnalysis(workspace) && (workspace.plan === "free" || workspace.plan === "pro") && (
                  <div className="mb-3 w-full rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5"/>
                      <div className="text-sm text-amber-800">
                        <p className="font-semibold mb-1">
                          {workspace.plan === "pro"
                            ? `Quota mensuel Pro atteint ({PRO_MONTHLY_LIMIT} analyses)`
                            : `Quota mensuel gratuit atteint ({FREE_MONTHLY_LIMIT} analyses)`}
                        </p>
                        <p className="text-xs">
                          {workspace.plan === "pro"
                            ? "Passez au plan <strong>Cabinet</strong> pour bénéficier d'analyses illimitées."
                            : "Passez au plan <strong>Pro</strong> ou demandez un accompagnement pour continuer à lancer de nouvelles analyses."}
                          Vos analyses existantes restent accessibles.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                <button
                  type="submit"
                  disabled={analyzing || !tenderText.trim() || !canRunAnalysis(workspace)}
                  className="flex items-center gap-2 rounded-full btn-gradient-afri px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4"/>
                  {analyzing ? "Analyse en cours..." : "Lancer l'analyse"}
                </button>
              </div>
            </form>
          </div>

          {/* Résultats d'analyse détaillés */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-slate-900">
                Résultats d&apos;analyse Go/No-Go
              </h3>
              <div className="flex items-center gap-2">
                {activeAnalysis && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      title="Copier le résumé"
                      className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        copiedNotice ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {copiedNotice ? (
                        <span className="text-emerald-700 font-bold">Copié !</span>
                      ) : (
                        <>
                          <span className="h-3 w-3 mr-1">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect width="9" height="9" x="1" y="1" rx="2" ry="2"></rect>
                              <path d="M5 5h4v4H5z"></path>
                            </svg>
                          </span>
                          Copier le résumé
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleRecalculate}
                      disabled={recalculating}
                      title="Recalculer le score"
                      className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        recalculating ? "bg-amber-50 border-amber-200 text-amber-800" : "border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {recalculating ? (
                        <span className="text-amber-700 font-bold">Recalcul...</span>
                      ) : (
                        <>
                          <span className="h-3 w-3 mr-1">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M4 4v5h5m-2 2l-3-3m3 3l3-3"></path>
                            </svg>
                          </span>
                          Recalculer
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      title="Exporter le rapport (.pdf)"
                      className="flex items-center gap-1 rounded-full btn-gradient-afri px-3 py-1 text-xs font-semibold text-white transition"
                    >
                      <Download className="h-3 w-3 mr-1"/>
                      Exporter (.pdf)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAccompanimentPanel(true)}
                      title="Demander un accompagnement dossier"
                      className="flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                    >
                      <ClipboardList className="h-3 w-3 mr-1"/>
                      Demander accompagnement
                    </button>
                  </>
                )}
                {activeAnalysis && (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold text-white ${
                      activeAnalysis.verdict === "GO"
                        ? "badge-gradient-go"
                        : activeAnalysis.verdict === "GO SOUS RÉSERVE"
                        ? "badge-gradient-reserve"
                        : "badge-gradient-nogo"
                    }`}
                  >
                    {activeAnalysis.verdict} • {activeAnalysis.fitScore}/100
                  </span>
                )}
              </div>
            </div>

            {!activeAnalysis ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                Aucune analyse sélectionnée. Cliquez sur <strong>Exemple BTP</strong> ou{" "}
                <strong>Exemple IT</strong> puis sur <strong>Lancer l&apos;analyse</strong>{" "}
                pour voir l&apos;évaluation complète.
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="font-bold text-slate-900">{activeAnalysis.title}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Autorité : {activeAnalysis.authority} • Date limite :{" "}
                    {activeAnalysis.deadline}
                    {(() => {
                      const badge = getDeadlineBadge(activeAnalysis.deadline);
                      if (!badge || badge.variant === "none") return null;
                      const variantMap: Record<
                        string,
                        string
                      > = {
                        expired: "badge-deadline-expired",
                        today: "badge-deadline-today",
                        urgent: "badge-deadline-urgent",
                        soon: "badge-deadline-soon",
                        ok: "badge-deadline-ok",
                        none: "bg-slate-100 text-slate-700",
                      };
                      return (
                        <span
                          className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${variantMap[badge.variant]}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </p>
                  {activeAnalysis.notes && (
                    <p className="mt-1 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Notes :</span>{" "}
                      {activeAnalysis.notes}
                    </p>
                  )}
                  {activeAnalysis.scoreBreakdown && (
                    <div className="mt-3 space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        Décomposition du score
                      </p>
                      {activeAnalysis.scoreBreakdown.map((item) => (
                        <div key={item.label} className="flex items-center justify-between gap-2">
                          <div className="flex flex-col">
                            <span className="text-xs text-slate-600">
                              {item.label}
                            </span>
                            <span className="text-xs font-medium text-slate-800">
                              {item.points} / {item.maxPoints}
                            </span>
                          </div>
                          <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden ml-2">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(
                                  0,
                                  Math.min(100, (item.points / item.maxPoints) * 100)
                                )}%`,
                                background:
                                  "linear-gradient(90deg, #10b981 0%, #0ea5e9 100%)",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                      <div className="flex items-center justify-between mt-1 border-t border-slate-200 pt-1">
                        <span className="text-xs font-bold text-slate-900">
                          Total
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          {activeAnalysis.fitScore} / 100
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-red-700">
                    <AlertTriangle className="h-4 w-4"/>
                    Clauses éliminatoires & pièces critiques
                  </h4>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                    {activeAnalysis.eliminatoryClauses.map((clause, idx) => (
                      <li key={idx}>{clause}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                    Exigences financières
                  </h4>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                    {activeAnalysis.financialRequirements.map((req, idx) => (
                      <li key={idx}>{req}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-emerald-700">
                    Recommandations pour votre PME
                  </h4>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                    {activeAnalysis.recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4">
                  <div className="border border-slate-200 rounded-xl bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="mb-0 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                        <ClipboardList className="h-3.5 w-3.5"/>
                        Préparation du dossier avant soumission
                      </h4>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          completedCount === workspace.checklist.length
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {completedCount === workspace.checklist.length
                          ? "Dossier complet"
                          : "Pièces à vérifier"}
                      </span>
                    </div>
                    <div className="mb-3">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-600">
                          Progression checklist
                        </span>
                        <span className="text-slate-900 font-medium">
                          {completedCount} / {workspace.checklist.length}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full"
                          style={{
                            width: `${Math.max(
                              0,
                              Math.min(
                                100,
                                (completedCount /
                                  Math.max(workspace.checklist.length, 1)) *
                                  100
                              )
                            )}%`,
                            background:
                              "linear-gradient(90deg, #10b981 0%, #0ea5e9 100%)",
                          }}
                        />
                      </div>
                    </div>
                    {completedCount < workspace.checklist.length ? (
                      <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                        {workspace.checklist
                          .filter((item) => !item.completed)
                          .map((item) => (
                            <li key={item.id}>
                              {item.label} <span className="text-slate-400 text-[10px]">— en attente</span>
                            </li>
                          ))}
                        {activeAnalysis.eliminatoryClauses.length > 0 ? (
                          <li className="mt-2 text-amber-700 font-semibold">
                            ⚠ Vérifiez les clauses éliminatoires avant dépôt
                          </li>
                        ) : null}
                      </ul>
                    ) : (
                      <p className="text-xs text-emerald-700 font-medium">
                        ✓ Toutes les pièces de la checklist sont cochées. Vous
                        pouvez préparer le dépôt.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Panneau d'accompagnement dossier */}
      {showAccompanimentPanel && activeAnalysis && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                Demande d'accompagnement dossier
              </h3>
              <button
                type="button"
                onClick={() => setShowAccompanimentPanel(false)}
                className="rounded-full p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                aria-label="Fermer"
              >
                <span className="text-xs font-bold">×</span>
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <p className="text-sm text-slate-600 mb-4">
                Récapitulatif de votre demande à transmettre à l'équipe AfriTender
              </p>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between border-b pb-1">
                  <span className="text-slate-500">Appel d'offres</span>
                  <span className="text-slate-900 font-medium">
                    {activeAnalysis.title}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-1">
                  <span className="text-slate-500">Autorité contractante</span>
                  <span className="text-slate-900 font-medium">
                    {activeAnalysis.authority}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-1">
                  <span className="text-slate-500">Date limite</span>
                  <span className="text-slate-900 font-medium">
                    {activeAnalysis.deadline}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-1">
                  <span className="text-slate-500">Verdict & Score</span>
                  <span className="text-slate-900 font-medium">
                    {activeAnalysis.verdict} ({activeAnalysis.fitScore}/100)
                  </span>
                </div>
                <div className="flex justify-between border-b pb-1">
                  <span className="text-slate-500">PME</span>
                  <span className="text-slate-900 font-medium">
                    {workspace.profile.companyName || "Non renseignée"}
                  </span>
                </div>
                <div className="border-b pb-1">
                  <span className="block text-slate-500 mb-1">
                    Pièces non cochées (checklist)
                  </span>
                  <ul className="list-disc pl-4 text-slate-700 space-y-1">
                    {workspace.checklist
                      .filter((i) => !i.completed)
                      .map((i) => (
                        <li key={i.id}>{i.label}</li>
                      ))}
                    {workspace.checklist.every((i) => i.completed) && (
                      <li className="text-emerald-700 text-xs">
                        Aucune — checklist complète
                      </li>
                    )}
                  </ul>
                </div>
              </div>
              <div className="mt-6 flex items-center gap-3">
                <span className="text-xs text-slate-400">
                  Copiez ce résumé ou envoyez directement :
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const requestText = [
                      `Demande d'accompagnement dossier - AfriTender`,
                      ``,
                      `Appel d'offres : ${activeAnalysis.title}`,
                      `Autorité contractante : ${activeAnalysis.authority}`,
                      `Date limite : ${activeAnalysis.deadline}`,
                      `Verdict : ${activeAnalysis.verdict} (${activeAnalysis.fitScore}/100)`,
                      `PME : ${workspace.profile.companyName || "Non renseignée"}`,
                      ``,
                      `Pièces non cochées :`,
                      ...workspace.checklist
                        .filter((i) => !i.completed)
                        .map((i) => `- ${i.label}`),
                      ...(workspace.checklist.every((i) => i.completed)
                        ? [`- Aucune (checklist complète)`]
                        : []),
                    ].join("\n");

                    navigator.clipboard.writeText(requestText).then(() => {
                      setCopiedNotice(true);
                      setTimeout(() => setCopiedNotice(false), 2000);
                    });
                  }}
                  className="flex-1 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  <span className="h-3.5 w-3.5 mr-1">
                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect width="9" height="9" x="1" y="1" rx="2" ry="2"></rect>
                      <path d="M5 5h4v4H5z"></path>
                    </svg>
                  </span>
                  Copier
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const whatsappText = [
                      `Bonjour AfriTender,`,
                      `Je souhaite demander un accompagnement pour mon dossier d'appel d'offres :`,
                      `- Appel d'offres : ${activeAnalysis.title}`,
                      `- Autorité contractante : ${activeAnalysis.authority}`,
                      `- Date limite : ${activeAnalysis.deadline}`,
                      `- Verdict : ${activeAnalysis.verdict} (${activeAnalysis.fitScore}/100)`,
                      `- PME : ${workspace.profile.companyName || "Non renseignée"}`,
                      `- Devise : ${workspace.profile.currency}`,
                      ``,
                      `Pièces non cochées :`,
                      ...workspace.checklist
                        .filter((i) => !i.completed)
                        .map((i) => `- ${i.label}`),
                      ...(workspace.checklist.every((i) => i.completed)
                        ? [`- Aucune (checklist complète)`]
                        : []),
                    ].join("\n");

                    const url = `https://wa.me/${getContactWhatsApp()}?text=${encodeURIComponent(whatsappText)}`;
                    window.open(url, "_blank");
                  }}
                  className="flex-1 flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-xs font-semibold text-white hover:bg-green-700 transition"
                >
                  <span className="h-3.5 w-3.5 mr-1">💬</span>
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const emailBody = [
                      `Demande d'accompagnement dossier - AfriTender`,
                      ``,
                      `Appel d'offres : ${activeAnalysis.title}`,
                      `Autorité contractante : ${activeAnalysis.authority}`,
                      `Date limite : ${activeAnalysis.deadline}`,
                      `Verdict : ${activeAnalysis.verdict} (${activeAnalysis.fitScore}/100)`,
                      `PME : ${workspace.profile.companyName || "Non renseignée"}`,
                      `Devise : ${workspace.profile.currency}`,
                      ``,
                      `Pièces non cochées :`,
                      ...workspace.checklist
                        .filter((i) => !i.completed)
                        .map((i) => `- ${i.label}`),
                      ...(workspace.checklist.every((i) => i.completed)
                        ? [`- Aucune (checklist complète)`]
                        : []),
                    ].join("\n");

                    const subject = encodeURIComponent(
                      `Accompagnement dossier - ${activeAnalysis.title}`
                    );
                    const body = encodeURIComponent(emailBody);
                    const url = `mailto:${getContactEmail()}?subject=${subject}&body=${body}`;
                    window.location.href = url;
                  }}
                  className="flex-1 flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
                >
                  <span className="h-3.5 w-3.5 mr-1">✉️</span>
                  E-mail
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Panneau Offres & Mise à niveau de plan */}
      {showOffersPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto flex flex-col">
            <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <h3 className="text-lg font-bold text-slate-900">
                Choisissez votre plan AfriTender
              </h3>
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1 text-sm text-slate-600 hidden sm:block">
                  <span className="font-semibold text-slate-900">Devise :</span>
                  <select
                    value={workspace.profile.currency}
                    onChange={(e) => {
                      setCurrencyManuallySet(true);
                      setWorkspace({
                        ...workspace,
                        profile: { ...workspace.profile, currency: e.target.value as Currency },
                      });
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                  >
                    {Object.entries(CURRENCY_LABELS).map(([code, label]) => (
                      <option key={code} value={code as Currency}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOffersPanel(false)}
                  className="rounded-full p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                  aria-label="Fermer"
                >
                  <span className="text-xs font-bold">×</span>
                </button>
              </div>
            </div>
            <div className="p-5 sm:p-6 space-y-5 overflow-auto md:overflow-visible min-h-0 flex-grow">
              <p className="text-sm text-slate-600 leading-relaxed">
                Sélectionnez le plan adapté aux besoins de votre PME. Tous les
                plans incluent l'analyse Go/No-Go, l'export PDF et la sauvegarde.
              </p>
              <div className="grid gap-4 md:grid-cols-3 items-stretch">
                {(() => {
                  const localized = getLocalizedPlans(workspace.profile.currency);
                  const currencyLabel = formatCurrencyLabel(workspace.profile.currency);
                  return [
                    {
                      id: "free",
                      name: "Gratuit",
                      price: localized.free.label,
                      period: localized.free.period,
                      description: "Pour démarrer et tester la plateforme",
                      limit: "5 analyses / mois",
                      features: ["Analyse Go/No-Go", "Export PDF", "Sauvegarde locale"],
                      popular: false,
                      current: workspace.plan === "free",
                      paid: false,
                    },
                    {
                      id: "pro",
                      name: "Pro PME",
                      price: localized.pro.label,
                      period: localized.pro.period,
                      description: "Pour les PME actives en appels d'offres",
                      limit: `Jusqu'à ${PRO_MONTHLY_LIMIT} analyses / mois`,
                      features: [
                        `Jusqu'à ${PRO_MONTHLY_LIMIT} analyses par mois`,
                        "Export PDF prioritaire",
                        "Sauvegarde cloud",
                        "Support email",
                      ],
                      popular: true,
                      current: workspace.plan === "pro",
                      paid: true,
                    },
                    {
                      id: "cabinet",
                      name: "Cabinet",
                      price: localized.cabinet.label,
                      period: localized.cabinet.period,
                      description: "Pour les cabinets et bureaux d'études",
                      limit: "Analyses illimitées + multi-dossiers",
                      features: [
                        "Analyses illimitées",
                        "Multi-entreprises / gestion de dossiers clients",
                        "Export complet & prioritaire",
                        "Support prioritaire",
                        "API d'intégration",
                      ],
                      popular: false,
                      current: workspace.plan === "cabinet",
                      paid: true,
                    },
                  ].map((plan) => (
                    <div
                      key={plan.id}
                      className={`rounded-xl border p-5 flex flex-col justify-between h-full ${
                        plan.popular
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-slate-200 bg-white"
                      } ${plan.current ? "ring-2 ring-emerald-500" : ""}`}
                    >
                      <div className="flex items-start gap-2">
                        <h4 className="text-lg font-bold text-slate-900">
                          {plan.name}
                        </h4>
                        {plan.popular && (
                          <span className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                            Populaire
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                          {plan.description}
                        </p>
                        <div className="mb-3">
                          <span className="text-2xl font-bold text-slate-900 whitespace-nowrap">
                            {plan.price}
                          </span>
                          <span className="text-xs text-slate-500">
                            {plan.period}
                          </span>
                          {plan.paid && currencyLabel !== "€" && currencyLabel !== "$" && (
                            <span className="ml-1 text-[10px] text-slate-400">
                              ({currencyLabel})
                            </span>
                          )}
                        </div>
                        <div className="mb-3">
                          <span className="text-xs font-semibold text-slate-700">
                            {plan.limit}
                          </span>
                        </div>
                        <ul className="space-y-2 mb-3 text-xs text-slate-600">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2">
                              <span className="text-emerald-600">✓</span>
                              {f}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="mt-auto pt-4">
                        {plan.current ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShowOffersPanel(false);
                              setAuthNotice(`Plan ${plan.name} déjà actif`);
                            }}
                            className="w-full py-2 rounded-lg bg-slate-200 text-xs font-semibold text-slate-600"
                          >
                            Actuel
                          </button>
                        ) : plan.paid ? (
                          <button
                            type="button"
                            onClick={() => {
                              const activationText = [
                                `Demande d'activation - AfriTender`,
                                ``,
                                `Plan : ${plan.name}`,
                                `Prix : ${plan.price} ${plan.period}`,
                                `PME : ${workspace.profile.companyName || "Non renseignée"}`,
                                `Pays : ${workspace.profile.country || "Non renseigné"}`,
                                `Devise : ${workspace.profile.currency}`,
                                ``,
                                `Je souhaite activer ce plan pour mon espace PME AfriTender.`,
                              ].join("\n");

                              const url = `https://wa.me/${getContactWhatsApp()}?text=${encodeURIComponent(activationText)}`;
                              window.open(url, "_blank");
                            }}
                            className="w-full py-2.5 rounded-lg bg-gradient-afri text-xs font-semibold text-white hover:opacity-90 transition"
                          >
                            Activer via WhatsApp
                          </button>
                          ) : null}
                      </div>
                    </div>
                  ));
                })()}
              </div>
              <div className="pt-4 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Passer à Pro ou Cabinet débloque les analyses illimitées et la
                  sauvegarde dans le cloud.
                </p>
              </div>
              <div className="mt-4 border-t border-slate-100 pt-3 text-center">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Besoin d'aide ?{" "}
                  <span className="font-semibold text-slate-700">
                    WhatsApp : {getContactWhatsApp()} • E-mail : {getContactEmail()}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Panneau Compte & Synchronisation cloud */}
      {showAccountPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">
                {cloudUser ? "Mon compte" : "Connexion / Inscription"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCloudUser(null);
                  setAuthMode("signin");
                }}
                className="rounded-full p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
                aria-label="Fermer"
              >
                <span className="text-xs font-bold">×</span>
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {cloudUser ? (
                <>
                  <p className="text-sm text-slate-600 mb-4">
                    Compte connecté : <span className="font-medium">{cloudUser.email}</span>
                  </p>
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={handleSyncToCloud}
                      disabled={cloudLoading}
                      className="w-full py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <Download className="h-3.5 w-3.5"/>
                      Synchroniser vers le cloud
                    </button>
                    <button
                      type="button"
                      onClick={handlePullFromCloud}
                      disabled={cloudLoading}
                      className="w-full py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <Upload className="h-3.5 w-3.5"/>
                      Récupérer depuis le cloud
                    </button>
                    <button
                      type="button"
                      onClick={handleCloudSignOut}
                      disabled={cloudLoading}
                      className="w-full py-2 rounded-lg border border-red-200 bg-white text-red-700 text-sm font-semibold hover:bg-red-50 disabled:opacity-60"
                    >
                      Déconnexion
                    </button>
                  </div>
                  {authNotice && (
                    <p className="mt-4 text-xs text-emerald-700">{authNotice}</p>
                  )}
                  {authError && (
                    <p className="mt-4 text-xs text-red-700">{authError}</p>
                  )}
                </>
              ) : (
                <>
                  <form onSubmit={handleCloudAuth} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        E-mail
                      </label>
                      <input
                        type="email"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        placeholder="vous@entreprise.sn"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Mot de passe
                      </label>
                      <input
                        type="password"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        required
                        minLength={6}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        placeholder="••••••••"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={cloudLoading}
                      className="w-full py-2 rounded-lg bg-gradient-afri text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 transition"
                    >
                      {cloudLoading ? "Traitement..." : authMode === "signin" ? "Se connecter" : "Créer un compte"}
                    </button>
                    <p className="text-xs text-slate-500 text-center">
                      N'avez-vous pas de compte ?{" "}
                      <button
                        type="button"
                        onClick={() => setAuthMode("signup")}
                        className="text-emerald-600 font-semibold hover:underline"
                      >
                        S'inscrire
                      </button>
                    </p>
                    <p className="text-xs text-slate-500 text-center">
                      Déjà un compte ?{" "}
                      <button
                        type="button"
                        onClick={() => setAuthMode("signin")}
                        className="text-emerald-600 font-semibold hover:underline"
                      >
                        Se connecter
                      </button>
                    </p>
                  </form>
                  {authNotice && (
                    <p className="mt-4 text-xs text-emerald-700">{authNotice}</p>
                  )}
                  {authError && (
                    <p className="mt-4 text-xs text-red-700">{authError}</p>
                  )}
                </>
              )}
              {cloudLoading && (
                <p className="mt-4 text-xs text-slate-500">Traitement en cours...</p>
              )}
            </div>
          </div>
        </div>
      )}
      
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Suivi & Historique des Appels d&apos;Offres
            </h3>
            <p className="text-xs text-slate-500">
              Cliquez sur un dossier pour afficher son rapport Go/No-Go, ou ajoutez un
              suivi manuel.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {filteredAnalyses.length} dossier(s)
          </span>
        </div>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {["Tous", "GO", "GO SOUS RÉSERVE", "NO-GO"].map((verdict) => (
              <button
                key={verdict}
                type="button"
                onClick={() => setFilterVerdict(verdict as "Tous" | "GO" | "GO SOUS RÉSERVE" | "NO-GO")}
                aria-pressed={filterVerdict === verdict}
                className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  filterVerdict === verdict
                    ? "bg-emerald-700 border-emerald-700 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {verdict} <span className="ml-1">{verdictCounts[verdict]}</span>
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <FileSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher intitulé ou autorité contractante..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <form
          onSubmit={handleAddManualRecord}
          className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="text"
            required
            value={manualTitle}
            onChange={(e) => setManualTitle(e.target.value)}
            placeholder="Intitulé de l'appel d'offres *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none lg:col-span-2"
          />
          <input
            type="text"
            required
            value={manualAuthority}
            onChange={(e) => setManualAuthority(e.target.value)}
            placeholder="Autorité contractante *"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="date"
            value={manualDeadline}
            onChange={(e) => setManualDeadline(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              max={100}
              value={manualScore}
              onChange={(e) => setManualScore(e.target.value)}
              title="Score de compatibilité (%)"
              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <button
              type="submit"
              className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Enregistrer
            </button>
          </div>
        </form>

        {workspace.analyses.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
            Aucun appel d&apos;offres enregistré pour le moment.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Appel d&apos;offres</th>
                  <th className="py-2.5 pr-4">Autorité</th>
                  <th className="py-2.5 pr-4">Date limite</th>
                  <th className="py-2.5 pr-4">Verdict & Score</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAnalyses.map((ao) => {
                  const isSelected = activeAnalysis?.id === ao.id;
                  const isEditing = editingId === ao.id;

                  if (isEditing) {
                    return (
                      <tr
                        key={ao.id}
                        className="transition hover:bg-slate-50 bg-amber-50/50"
                      >
                        <td colSpan={5} className="py-3">
                          <form
                            onSubmit={handleSaveEditAnalysis}
                            className="grid gap-2 sm:grid-cols-4 items-end"
                          >
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Intitulé"
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none sm:col-span-2"
                            />
                            <input
                              type="text"
                              value={editAuthority}
                              onChange={(e) => setEditAuthority(e.target.value)}
                              placeholder="Autorité contractante"
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none sm:col-span-2"
                            />
                            <input
                              type="date"
                              value={editDeadline}
                              onChange={(e) => setEditDeadline(e.target.value)}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={editScore}
                              onChange={(e) => setEditScore(e.target.value)}
                              title="Score de compatibilité (%)"
                              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                            />
                            <textarea
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Notes..."
                              rows={2}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none sm:col-span-2"
                            />
                            <div className="flex gap-2 sm:col-span-2">
                              <button
                                type="submit"
                                className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800"
                              >
                                <Save className="h-3.5 w-3.5 mr-1.5"/>
                                Enregistrer
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEditAnalysis}
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                Annuler
                              </button>
                            </div>
                          </form>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={ao.id}
                      onClick={() => setActiveAnalysis(ao)}
                      className={`cursor-pointer transition hover:bg-slate-50 ${
                        isSelected ? "bg-emerald-50/50" : ""
                      }`}
                    >
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {ao.title}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{ao.authority}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {ao.deadline}
                        {(() => {
                          const badge = getDeadlineBadge(ao.deadline);
                          if (!badge || badge.variant === "none") return null;
                          const variantMap: Record<string, string> = {
                            expired: "badge-deadline-expired",
                            today: "badge-deadline-today",
                            urgent: "badge-deadline-urgent",
                            soon: "badge-deadline-soon",
                            ok: "badge-deadline-ok",
                            none: "bg-slate-100 text-slate-700",
                          };
                          return (
                            <span
                              className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${variantMap[badge.variant]}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold text-white ${
                            ao.fitScore >= 75
                              ? "badge-gradient-go"
                              : ao.fitScore >= 50
                              ? "badge-gradient-reserve"
                              : "badge-gradient-nogo"
                          }`}
                        >
                          {ao.verdict} ({ao.fitScore}%
                        </span>
                      </td>
                      <td
                        className="py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleEditAnalysis(ao)}
                          aria-label="Modifier l'analyse"
                          className="text-slate-400 transition hover:text-emerald-700 mr-2"
                        >
                          <Pencil className="h-4 w-4"/>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnalysis(ao.id)}
                          aria-label="Supprimer l'analyse"
                          className="text-slate-400 transition hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4"/>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
