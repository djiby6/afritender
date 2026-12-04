import { z } from "zod";

export const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const NVIDIA_MODEL =
  process.env.NVIDIA_MODEL || "nvidia/nemotron-3.5-super-vl-120b-a12b";

export const NVIDIA_FALLBACK_MODELS = [
  "meta/llama-3.3-70b-instruct",
  "qwen/qwen2.5-coder-32b-instruct",
];

export interface OrganizationProfile {
  organizationName: string;
  country: string;
  sector: string;
  annualRevenue?: number;
  currency: string;
  certifications?: string[];
}

const DocumentAnalysisSchema = z.object({
  goNoGoScore: z.number().min(0).max(100),
  recommendation: z.enum(["GO", "CONDITIONAL_GO", "NO_GO"]),
  justification: z.string(),
  keyInformation: z.object({
    contractingAuthority: z.string(),
    referenceNumber: z.string().optional(),
    country: z.string(),
    submissionDeadline: z.string().optional(),
    bidGuarantee: z.string().optional(),
    minAnnualRevenue: z.string().optional(),
  }),
  administrativeChecklist: z.array(
    z.object({
      document: z.string(),
      criticality: z.enum(["eliminatoire", "standard"]),
      required: z.boolean(),
      description: z.string().optional(),
    })
  ),
  alerts: z.array(
    z.object({
      type: z.enum(["eliminatory_clause", "financial_risk", "administrative_risk", "info"]),
      title: z.string(),
      description: z.string(),
      severity: z.enum(["high", "medium", "low"]),
    })
  ),
  executiveSummary: z.string(),
});

export type DocumentAnalysis = z.infer<typeof DocumentAnalysisSchema>;
export { DocumentAnalysisSchema };

export interface AnalyzerOptions {
  forceDemo?: boolean;
}

const SYSTEM_PROMPT = `Tu es un assistant d'analyse documentaire spécialisé dans les marchés publics et les appels d'offres de bailleurs en Afrique (DAO / RFP).

Ton rôle est d'analyser un avis d'appel d'offres et de produire un rapport d'évaluation de conformité administrative à destination d'une petite ou moyenne entreprise (PME) opérant dans le BTP, l'informatique, les fournitures ou le conseil.

Tu dois répondre UNIQUEMENT en JSON valide, sans texte avant ni après, respectant exactement ce schéma :

{
  "goNoGoScore": <nombre entier 0 à 100>,
  "recommendation": "GO" | "CONDITIONAL_GO" | "NO_GO",
  "justification": "<justification métier détaillée en français>",
  "keyInformation": {
    "contractingAuthority": "<nom de l'autorité contractante>",
    "referenceNumber": "<numéro de référence de l'appel d'offre>",
    "country": "<pays de l'autorité contractante>",
    "submissionDeadline": "<date limite de soumission>",
    "bidGuarantee": "<montant de la caution de soumission>",
    "minAnnualRevenue": "<chiffre d'affaires minimum exigé>"
  },
  "administrativeChecklist": [
    {
      "document": "<nom du document ou pièce administrative>",
      "criticality": "eliminatoire" | "standard",
      "required": true,
      "description": "<description de la pièce>"
    }
  ],
  "alerts": [
    {
      "type": "eliminatory_clause" | "financial_risk" | "administrative_risk" | "info",
      "title": "<titre de l'alerte>",
      "description": "<description de l'alerte>",
      "severity": "high" | "medium" | "low"
    }
  ],
  "executiveSummary": "<synthèse exécutive en français>"
}

Règles d'analyse :
- Évalue l'adéquation entre le secteur d'activité de l'entreprise, son pays et l'appel d'offre.
- Vérifie les seuils financiers : chiffre d'affaires minimum et montant de la caution de soumission.
- Identifie les clauses susceptibles d'être éliminatoires (expérience exclusive, exclusions nationales, cautions disproportionnées).
- Liste les pièces administratives usuelles : registre de commerce, attestation fiscale, attestation sociale (CNPS, IPRES, CNSS ou équivalent), caution provisoire, références de prestations similaires, déclaration sur l'honneur, attestation d'assurance.
- Marque comme "eliminatoire" les pièces dont l'absence rendrait la soumission irrecevable.
- Rédige toutes les réponses en français professionnel, de manière factuelle et neutre.
`;

function extractContent(message: { content?: string | Array<{ type?: string; text?: string } | null> | null } | null): string | null {
  if (!message) return null;
  const content = message.content;
  if (content === undefined || content === null) return null;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((segment) => (segment && typeof segment.text === "string" ? segment.text : ""))
      .join("")
      .trim() || null;
  }
  return null;
}

function isContentSafetyError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /content safety|safety screening|content_policy|policy violation/i.test(message);
}

function extractJsonFromText(text: string): unknown {
  const fencedJson = text.match(/```json\s*\n([\s\S]*?)\n```/i);
  if (fencedJson?.[1]) {
    return JSON.parse(fencedJson[1].trim());
  }

  const fenced = text.match(/```\s*\n([\s\S]*?)\n```/i);
  if (fenced?.[1]) {
    return JSON.parse(fenced[1].trim());
  }

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(text.slice(firstBrace, lastBrace + 1));
  }

  return JSON.parse(text.trim());
}

export async function analyzeTenderDocument(
  rawText: string,
  orgProfile: OrganizationProfile,
  options: AnalyzerOptions = {}
): Promise<DocumentAnalysis> {
  const { forceDemo = false } = options;
  const apiKey = process.env.NVIDIA_API_KEY;

  if (!apiKey && !forceDemo) {
    throw new Error(
      "NVIDIA_API_KEY non configuré. Définissez la variable d'environnement NVIDIA_API_KEY pour utiliser l'analyse IA."
    );
  }

  if (forceDemo || !apiKey) {
    return buildDemoAnalysis(rawText, orgProfile);
  }

  const userPrompt = `
PROFIL ENTREPRISE :
- Nom : ${orgProfile.organizationName}
- Pays : ${orgProfile.country}
- Secteur : ${orgProfile.sector}
- Chiffre d'affaires annuel : ${orgProfile.annualRevenue ?? "non renseigné"} ${orgProfile.currency}
- Certifications : ${(orgProfile.certifications ?? []).join(", ") || "aucune"}

TEXTE DE L'APPEL D'OFFRE :
${rawText}

Analyse ce document et retourne le JSON strictement conforme au schéma.
`;

  const models = [NVIDIA_MODEL, ...NVIDIA_FALLBACK_MODELS];
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const response = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.3,
          max_tokens: 4096,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        lastError = new Error(
          `NVIDIA NIM API error (HTTP ${response.status}) with model ${model}: ${errorText}`
        );
        if (isContentSafetyError(lastError)) {
          console.warn(
            `[NVIDIA NIM] Content safety screening triggered with model ${model}, trying fallback...`
          );
          continue;
        }
        throw lastError;
      }

      const data = await response.json();
      const content = extractContent(data.choices?.[0]?.message ?? null);

      console.log(
        `[NVIDIA NIM] Raw response with model ${model}:`,
        JSON.stringify(data).slice(0, 2000)
      );

      if (!content) {
        lastError = new Error(
          `No content returned from NVIDIA NIM API with model ${model}`
        );
        continue;
      }

      const parsed = extractJsonFromText(content);
      return DocumentAnalysisSchema.parse(parsed);
    } catch (error: any) {
      if (isContentSafetyError(error)) {
        console.warn(
          `[NVIDIA NIM] Content safety screening triggered with model ${model}, trying fallback...`
        );
        lastError = error;
        continue;
      }
      console.error(
        `[NVIDIA NIM] Analysis failed with model ${model}:`,
        error?.message ?? error
      );
      lastError = error;
      break;
    }
  }

  throw lastError ?? new Error("NVIDIA NIM analysis failed with all configured models");
}

export function buildDemoAnalysis(
  rawText: string,
  orgProfile: OrganizationProfile
): DocumentAnalysis {
  const text = rawText.toLowerCase();
  const hasBtp = text.includes("bâtiment") || text.includes("btp") || text.includes("construction") || text.includes("travaux");
  const hasIt = text.includes("informatique") || text.includes("it") || text.includes("logiciel") || text.includes("développement");
  const sectorMatch = orgProfile.sector.toLowerCase().includes("btp") ? hasBtp : orgProfile.sector.toLowerCase().includes("it") || orgProfile.sector.toLowerCase().includes("informatique") ? hasIt : true;

  const score = sectorMatch ? 75 : 45;
  const recommendation = score >= 70 ? "GO" : score >= 50 ? "CONDITIONAL_GO" : "NO_GO";

  return {
    goNoGoScore: score,
    recommendation,
    justification: `Mode démo : analyse simulée pour ${orgProfile.organizationName}. L'appel d'offre présente une adéquation ${sectorMatch ? "favorable" : "limitée"} avec le secteur ${orgProfile.sector}. Veuillez configurer NVIDIA_API_KEY pour une analyse IA complète.`,
    keyInformation: {
      contractingAuthority: "Autorité contractante (à identifier)",
      referenceNumber: "Référence (à identifier)",
      country: orgProfile.country,
      submissionDeadline: "Date limite (à identifier)",
      bidGuarantee: "Caution (à identifier)",
      minAnnualRevenue: "CA minimum (à identifier)",
    },
    administrativeChecklist: [
      { document: "Registre de commerce", criticality: "eliminatoire", required: true, description: "Extrait K-bis ou équivalent local" },
      { document: "Attestation fiscale", criticality: "eliminatoire", required: true, description: "À jour de l'impôt sur les sociétés" },
      { document: "Attestation sociale (CNPS/IPRES/CNSS)", criticality: "eliminatoire", required: true, description: "Cotisations sociales à jour" },
      { document: "Caution provisoire / Garantie de soumission", criticality: "eliminatoire", required: true, description: "Garantie bancaire d'engagement" },
      { document: "Références de prestations similaires", criticality: "standard", required: true, description: "Marchés publics ou privés exécutés" },
      { document: "Déclaration sur l'honneur d'absence de faillite", criticality: "standard", required: true, description: "Attestation d'honorabilité" },
      { document: "Attestation d'assurance responsabilité civile professionnelle", criticality: "standard", required: false, description: "RC pro en cours de validité" },
    ],
    alerts: [
      {
        type: "info",
        title: "Mode démo activé",
        description: "NVIDIA_API_KEY non configuré. Cette analyse est une simulation. Configurez la clé pour une analyse IA complète.",
        severity: "low",
      },
    ],
    executiveSummary: `Appel d'offre analysé en mode démo pour ${orgProfile.organizationName} (${orgProfile.country}, secteur ${orgProfile.sector}). Score de ${score}/100 : ${recommendation}. Vérifiez manuellement les pièces administratives et clauses éliminatoires avant soumission.`,
  };
}