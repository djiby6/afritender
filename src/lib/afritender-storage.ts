const LOCAL_SESSION_KEY = "afritender_direct_session";
const USER_DATA_PREFIX = "afritender_workspace_";
const GUEST_KEY = "afritender_workspace_guest";

export interface OrganizationProfile {
  companyName: string;
  country: string;
  sector: string;
  registrationNumber: string;
  currency: Currency;
  annualRevenue: string;
  certifications: string;
}

export type Currency =
  | "XOF" | "XAF" | "MAD" | "DZD" | "TND" | "LYD" | "EGP" | "MRU" | "SDG" | "SSP"
  | "CVE" | "GMD" | "GHS" | "GNF" | "LRD" | "NGN" | "SLE" | "CDF" | "STN" | "BIF"
  | "KMF" | "DJF" | "ERN" | "ETB" | "KES" | "MGA" | "MUR" | "RWF" | "SCR" | "SOS"
  | "TZS" | "UGX" | "ZAR" | "AOA" | "BWP" | "LSL" | "MWK" | "MZN" | "NAD" | "SZL"
  | "ZMW" | "ZWG" | "EUR" | "USD";

export const CURRENCY_LABELS: Record<Currency, string> = {
  XOF: "XOF (FCFA)",
  XAF: "XAF (FCFA)",
  MAD: "MAD (Dirham marocain)",
  DZD: "DZD (Dinar algérien)",
  TND: "TND (Dinar tunisien)",
  LYD: "LYD (Dinar libyen)",
  EGP: "EGP (Livre égyptienne)",
  MRU: "MRU (Ouguiya mauritanienne)",
  SDG: "SDG (Livre soudanaise)",
  SSP: "SSP (Livre sud-soudanaise)",
  CVE: "CVE (Escudo cap-verdien)",
  GMD: "GMD (Dalasi gambien)",
  GHS: "GHS (Cedi ghanéen)",
  GNF: "GNF (Franc guinéen)",
  LRD: "LRD (Dollar libérien)",
  NGN: "NGN (Naira nigérian)",
  SLE: "SLE (Léonais)",
  CDF: "CDF (Franc congolais)",
  STN: "STN (Dobra de Sao Tomé-et-Principe)",
  BIF: "BIF (Franc burundais)",
  KMF: "KMF (Franc comorien)",
  DJF: "DJF (Franc djiboutien)",
  ERN: "ERN (Nakfa érythréen)",
  ETB: "ETB (Birr éthiopien)",
  KES: "KES (Shilling kényan)",
  MGA: "MGA (Ariary malgache)",
  MUR: "MUR (Roupie mauricienne)",
  RWF: "RWF (Franc rwandais)",
  SCR: "SCR (Roupie seychelloise)",
  SOS: "SOS (Shilling somalien)",
  TZS: "TZS (Shilling tanzanien)",
  UGX: "UGX (Shilling ougandais)",
  ZAR: "ZAR (Rand sud-africain)",
  AOA: "AOA (Kwanza angolais)",
  BWP: "BWP (Pula botswanais)",
  LSL: "LSL (Loti lésothien)",
  MWK: "MWK (Kwacha malawite)",
  MZN: "MZN (Metical mozambicain)",
  NAD: "NAD (Dollar namibien)",
  SZL: "SZL (Lilangeni swazi)",
  ZMW: "ZMW (Kwacha zambien)",
  ZWG: "ZWG (Zimbabwean dollar)",
  EUR: "EUR (€)",
  USD: "USD ($)",
};

export const COUNTRY_DEFAULT_CURRENCY: Record<string, Currency> = {
  "Afrique du Sud": "ZAR",
  Algérie: "DZD",
  Angola: "AOA",
  Bénin: "XOF",
  Botswana: "BWP",
  "Burkina Faso": "XOF",
  Burundi: "BIF",
  Cameroun: "XAF",
  "Cap-Vert": "CVE",
  Comores: "KMF",
  Congo: "XAF",
  "Côte d'Ivoire": "XOF",
  Djibouti: "DJF",
  Égypte: "EGP",
  Érythrée: "ERN",
  Eswatini: "SZL",
  Éthiopie: "ETB",
  Gabon: "XAF",
  Gambie: "GMD",
  Ghana: "GHS",
  Guinée: "GNF",
  "Guinée équatoriale": "XAF",
  "Guinée-Bissau": "XOF",
  Kenya: "KES",
  Lesotho: "LSL",
  Liberia: "LRD",
  Libye: "LYD",
  Madagascar: "MGA",
  Malawi: "MWK",
  Mali: "XOF",
  Maroc: "MAD",
  Maurice: "MUR",
  Mauritanie: "MRU",
  Mozambique: "MZN",
  Namibie: "NAD",
  Niger: "XOF",
  Nigeria: "NGN",
  Ouganda: "UGX",
  "République centrafricaine": "XAF",
  "République démocratique du Congo": "CDF",
  Rwanda: "RWF",
  "São Tomé-et-Principe": "STN",
  Sénégal: "XOF",
  Seychelles: "SCR",
  "Sierra Leone": "SLE",
  Somalie: "SOS",
  Soudan: "SDG",
  "Soudan du Sud": "SSP",
  Tanzanie: "TZS",
  Tchad: "XAF",
  Togo: "XOF",
  Tunisie: "TND",
  Zambie: "ZMW",
  Zimbabwe: "ZWG",
};

export interface TenderChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface TenderAnalysisRecord {
  id: string;
  title: string;
  authority: string;
  deadline: string;
  fitScore: number;
  verdict: "GO" | "GO SOUS RÉSERVE" | "NO-GO";
  eliminatoryClauses: string[];
  financialRequirements: string[];
  recommendations: string[];
  createdAt: string;
  sourceText?: string;
  notes?: string;
  scoreBreakdown?: { label: string; points: number; maxPoints: number }[];
}

export interface UserWorkspaceData {
  profile: OrganizationProfile;
  checklist: TenderChecklistItem[];
  analyses: TenderAnalysisRecord[];
  plan: "free" | "pro" | "cabinet";
  monthlyAnalysisCount: Record<string, number>;
}

export const FREE_MONTHLY_LIMIT = 5;
export const PRO_MONTHLY_LIMIT = 50;

export function getCurrentMonthKey(): string {
  if (typeof window === "undefined") {
    return "0000-00";
  }
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function getMonthlyAnalysisCount(
  data: Partial<UserWorkspaceData>
): number {
  const key = getCurrentMonthKey();
  return typeof data.monthlyAnalysisCount === "object" &&
    data.monthlyAnalysisCount !== null
    ? data.monthlyAnalysisCount[key] || 0
    : 0;
}

export function getRemainingFreeAnalyses(
  data: Partial<UserWorkspaceData>
): number {
  // Source de vérité : compter les analyses réellement effectuées ce mois.
  const monthlyCount = getAnalysesUsedThisMonth(data);

  if (data.plan === "cabinet") {
    return PRO_MONTHLY_LIMIT;
  }
  if (data.plan === "pro") {
    return Math.max(0, PRO_MONTHLY_LIMIT - monthlyCount);
  }
  return Math.max(0, FREE_MONTHLY_LIMIT - monthlyCount);
}

export function canRunAnalysis(data: Partial<UserWorkspaceData>): boolean {
  if (data.plan === "cabinet") return true;
  return getRemainingFreeAnalyses(data) > 0;
}

export function incrementMonthlyAnalysisCount(
  data: UserWorkspaceData
): UserWorkspaceData {
  const key = getCurrentMonthKey();
  const stored =
    typeof data.monthlyAnalysisCount === "object" &&
    data.monthlyAnalysisCount !== null &&
    !Array.isArray(data.monthlyAnalysisCount)
      ? (data.monthlyAnalysisCount as Record<string, number>)[key] || 0
      : 0;
  // Le compteur mensuel est persisté et ne doit JAMAIS diminuer, même si un
  // dossier est supprimé. On part de la valeur stockée (ou du backfill si
  // absente) et on n'ajoute que +1 pour l'analyse en cours.
  const baseCount = stored > 0 ? stored : getAnalysesUsedThisMonth(data);
  return {
    ...data,
    monthlyAnalysisCount: {
      ...data.monthlyAnalysisCount,
      [key]: baseCount + 1,
    },
  };
}

export function getAnalysesUsedThisMonth(
  data: Partial<UserWorkspaceData>
): number {
  const key = getCurrentMonthKey();
  const stored =
    typeof data.monthlyAnalysisCount === "object" &&
    data.monthlyAnalysisCount !== null &&
    !Array.isArray(data.monthlyAnalysisCount)
      ? (data.monthlyAnalysisCount as Record<string, number>)[key] || 0
      : 0;
  if (stored > 0) {
    // Source de vérité : le compteur mensuel persiste et ne diminue pas
    // quand un dossier est supprimé.
    return stored;
  }
  // Backfill : première utilisation, pas encore de compteur stocké.
  // On compte les analyses existantes du mois courant pour initialiser.
  const analyses = Array.isArray(data.analyses) ? data.analyses : [];
  return analyses.filter((a) => extractYearMonth(a.createdAt) === key).length;
}

function backfillMonthlyAnalysisCount(
  data: Partial<UserWorkspaceData>
): Record<string, number> {
  const key = getCurrentMonthKey();
  const existing =
    typeof data.monthlyAnalysisCount === "object" &&
    data.monthlyAnalysisCount !== null &&
    !Array.isArray(data.monthlyAnalysisCount)
      ? { ...(data.monthlyAnalysisCount as Record<string, number>) }
      : {};

  // Déjà stocké : on ne recalcule pas depuis les analyses (éviterait de
  // diminuer le compteur après suppression de dossiers).
  if (existing[key] && existing[key] > 0) return existing;

  // Backfill : première utilisation, pas encore de compteur stocké.
  const analyses = Array.isArray(data.analyses) ? data.analyses : [];
  const countThisMonth = analyses.filter(
    (a) => extractYearMonth(a.createdAt) === key
  ).length;

  if (countThisMonth > 0) {
    return { ...existing, [key]: countThisMonth };
  }
  return existing;
}

/**
 * Extrait "YYYY-MM" depuis une date au format ISO "YYYY-MM-DD" ou français
 * "D/M/YYYY" ou "DD/MM/YYYY" (toLocaleDateString("fr-FR")). Retourne null si inparseable.
 */
function extractYearMonth(createdAt: string): string | null {
  if (!createdAt) return null;
  // ISO : 2026-12-05
  const iso = createdAt.match(/^(\d{4})-(\d{1,2})/);
  if (iso) return `${iso[1]}-${String(iso[2]).padStart(2, "0")}`;
  // Français : 5/12/2026 ou 05/12/2026
  const fr = createdAt.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (fr) return `${fr[3]}-${String(fr[2]).padStart(2, "0")}`;
  return null;
}

/**
 * Récupère l'email de la "fausse session" stockée dans localStorage
 * (clé afritender_direct_session).
 *
 * ⚠️ Cette valeur est escrita en clair dans localStorage, non signée, non
 * vérifiée par Supabase. Elle ne doit JAMAIS être utilisée comme privilège
 * ou clé d'accès cloud quand une session Supabase authentifiée existe.
 *
 * À utiliser uniquement en mode local/démo (Supabase non configuré ou
 * aucun utilisateur Supabase connecté). Dès qu'un utilisateur Supabase est
 * authentifié, son email (session.server) doit faire primer.
 *
 * @returns l'email stocké en localStorage, ou null.
 */
export function getActiveSessionEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { email?: string };
    return typeof parsed.email === "string" && parsed.email.trim()
      ? parsed.email.trim().toLowerCase()
      : null;
  } catch {
    return null;
  }
}

function getWorkspaceKey(email: string): string {
  return `${USER_DATA_PREFIX}${encodeURIComponent(email.trim().toLowerCase())}`;
}

export function getDefaultWorkspaceData(): UserWorkspaceData {
  return {
    profile: {
      companyName: "",
      country: "Sénégal",
      sector: "BTP / Construction",
      registrationNumber: "",
      currency: "XOF",
      annualRevenue: "150000000",
      certifications: "",
    },
    checklist: [
      { id: "doc-1", label: "Registre de commerce / RCCM à jour", completed: false },
      { id: "doc-2", label: "Attestation fiscale / quitus", completed: false },
      { id: "doc-3", label: "Références de marchés similaires", completed: false },
      { id: "doc-4", label: "Garantie de soumission / caution", completed: false },
    ],
    analyses: [],
    plan: "free",
    monthlyAnalysisCount: {},
  };
}

function parseWorkspaceData(parsed: Partial<UserWorkspaceData>): UserWorkspaceData {
  const defaults = getDefaultWorkspaceData();

  return {
    profile: (() => {
      const loaded = { ...defaults.profile, ...(parsed.profile ?? {}) };
      let currency =
        typeof loaded.currency === "string" ? loaded.currency : defaults.profile.currency;
      // Normaliser les valeurs legacy du type "XOF (FCFA)" vers le code "XOF"
      if (typeof currency === "string" && currency.includes(" ")) {
        const code = currency.split(" ")[0];
        if (Object.prototype.hasOwnProperty.call(CURRENCY_LABELS, code)) {
          currency = code as Currency;
        }
      }
      if (
        typeof currency !== "string" ||
        !Object.prototype.hasOwnProperty.call(CURRENCY_LABELS, currency)
      ) {
        currency = defaults.profile.currency;
      }
      return { ...loaded, currency: currency as Currency };
    })(),
    checklist:
      Array.isArray(parsed.checklist) && parsed.checklist.length > 0
        ? parsed.checklist
        : defaults.checklist,
    analyses: Array.isArray(parsed.analyses)
      ? parsed.analyses.map((a) => ({
          ...a,
          verdict:
            a.verdict ??
            (a.fitScore >= 75
              ? "GO"
              : a.fitScore >= 50
              ? "GO SOUS RÉSERVE"
              : "NO-GO"),
          eliminatoryClauses: Array.isArray(a.eliminatoryClauses)
            ? a.eliminatoryClauses
            : [],
          financialRequirements: Array.isArray(a.financialRequirements)
            ? a.financialRequirements
            : [],
          recommendations: Array.isArray(a.recommendations)
            ? a.recommendations
            : [],
          sourceText: typeof a.sourceText === "string" ? a.sourceText : undefined,
          notes: typeof a.notes === "string" ? a.notes : undefined,
          scoreBreakdown: Array.isArray(a.scoreBreakdown)
            ? a.scoreBreakdown
            : undefined,
        }))
      : [],
    plan:
      typeof parsed.plan === "string" &&
      (parsed.plan === "free" || parsed.plan === "pro" || parsed.plan === "cabinet")
        ? parsed.plan
        : defaults.plan,
    monthlyAnalysisCount: backfillMonthlyAnalysisCount(parsed),
  };
}

function tryParseWorkspaceKey(key: string): UserWorkspaceData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return parseWorkspaceData(JSON.parse(raw) as Partial<UserWorkspaceData>);
  } catch {
    return null;
  }
}

export function loadUserWorkspace(email?: string | null): UserWorkspaceData {
  const targetEmail = (email ?? getActiveSessionEmail())?.trim().toLowerCase();
  if (typeof window === "undefined") return getDefaultWorkspaceData();

  let data: UserWorkspaceData | null = null;
  if (targetEmail) {
    data = tryParseWorkspaceKey(getWorkspaceKey(targetEmail));
  }
  // Aucun compte / aucune donnée pour ce compte : tomber sur la clé invité
  // afin de ne pas perdre les analyses faites avant connexion.
  if (!data) {
    data = tryParseWorkspaceKey(GUEST_KEY);
  }
  if (!data) return getDefaultWorkspaceData();

  // Rattachement invité : si le compte connecté est vide mais qu'une analyse
  // locale (invitée) existe, on la rattache à l'espace connecté.
  if (targetEmail && data.analyses.length === 0) {
    const guest = tryParseWorkspaceKey(GUEST_KEY);
    if (guest && guest.analyses.length > 0) {
      data = {
        ...data,
        analyses: [...guest.analyses],
        monthlyAnalysisCount: {
          ...data.monthlyAnalysisCount,
          ...guest.monthlyAnalysisCount,
        },
      };
    }
  }
  return data;
}

export function saveUserWorkspace(
  data: UserWorkspaceData,
  email?: string | null
): boolean {
  const targetEmail = (email ?? getActiveSessionEmail())?.trim().toLowerCase();
  // Pas de compte : on persiste sous la clé invité pour survivre à un rechargement (F5).
  const key = targetEmail ? getWorkspaceKey(targetEmail) : GUEST_KEY;
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(key, JSON.stringify(data));
    window.dispatchEvent(new Event("afritender-workspace-change"));
    return true;
  } catch {
    return false;
  }
}
