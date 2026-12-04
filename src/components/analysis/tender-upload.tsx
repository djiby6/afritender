"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, CloudUpload, FileText, Play, Scroll } from "lucide-react";

export interface TenderUploadProps {
  onAnalyze: (rawText: string) => void;
  isAnalyzing: boolean;
}

const EXAMPLE_BTP = `APPEL D'OFFRE OUVERT N° AO-2024-015-BTP
Maîtrise d'ouvrage : Ministère des Infrastructures, République du Sénégal
Objet : Construction d'un lycée d'excellence de 30 salles à Diamniadio
Secteur : BTP / Génie civil
Budget estimé : 2 850 000 000 XOF
Caution de soumission : 28 500 000 XOF (1% du montant)
Date limite de soumission : 15 mars 2025 à 17h00
Durée des travaux : 18 mois
Pièces à fournir :
- Registre de commerce mis à jour
- Attestation fiscale et sociale (CNPS) à jour
- Caution provisoire de 1%
- Références de 3 marchés similaires exécutés
- Attestation d'assurance décennale
- Déclaration sur l'honneur d'absence de condamnation
Critères d'éligibilité :
- Chiffre d'affaires minimum : 1 500 000 000 XOF sur les 3 derniers exercices
- Expérience minimale : 2 établissements scolaires construits
Clauses :
- Toute sous-traitance non déclarée entraîne l'élimination.
- Le groupement solidaire est obligatoire pour les lots supérieurs à 1 milliard.
`;

const EXAMPLE_IT = `APPEL D'OFFRE NUMÉRIQUE N° DN-2024-088-IT
Maîtrise d'ouvrage : Agence de l'Informatique de l'État, Côte d'Ivoire
Objet : Fourniture et installation d'un équipement réseau pour 12 préfectures
Secteur : Informatique / Réseaux
Budget estimé : 640 000 000 XOF
Caution de soumission : 6 400 000 XOF (1%)
Date limite de soumission : 30 avril 2025 à 16h00
Pièces à fournir :
- Registre de commerce
- Attestation fiscale
- Attestation CNPS
- Caution provisoire
- Références de 3 marchés informatiques similaires
- Fiche technique des équipements proposés
Critères :
- CA minimum : 300 000 000 XOF
- Certification constructeur partenaire requise (Cisco, Huawei ou équivalent)
Clauses :
- Délai de livraison : 90 jours maximum.
- Pénalités de retard : 0,5% par jour de retard.
`;

export function TenderUpload({ onAnalyze, isAnalyzing }: TenderUploadProps) {
  const [text, setText] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleLoadExample = (example: string) => {
    setText(example);
    setFile(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] ?? null;
    setFile(selectedFile);
    if (!selectedFile) return;
    const reader = new FileReader();
    reader.onload = () => {
      setText(typeof reader.result === "string" ? reader.result : "");
    };
    reader.readAsText(selectedFile);
  };

  const handleAnalyze = () => {
    if (!text.trim() && !file) return;
    onAnalyze(text.trim());
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Scroll className="mr-2 h-5 w-5 text-slate-900" /> Analyse d'appel d'offres
        </CardTitle>
        <p className="text-sm text-slate-500">
          Importez un PDF, collez le texte de l'avis d'appel d'offres, ou chargez un exemple pour tester.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-emerald-500 transition-colors">
          <CloudUpload className="mx-auto h-10 w-10 text-slate-400 mb-2" />
          <p className="text-sm text-slate-600 mb-3">Importer un fichier PDF d'avis d'appel d'offres</p>
          <input
            type="file"
            accept=".pdf"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileChange}
          />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            Parcourir
          </Button>
          {file && (
            <p className="text-xs text-slate-500 mt-2">Fichier : {file.name}</p>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Ou collez le texte de l'avis d'appel d'offres</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full h-48 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            placeholder="Collez ici le texte de l'avis d'appel d'offres..."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Button
            variant="outline"
            onClick={() => handleLoadExample(EXAMPLE_BTP)}
            disabled={isAnalyzing}
          >
            <Briefcase className="mr-2 h-4 w-4" /> Exemple BTP
          </Button>
          <Button
            variant="outline"
            onClick={() => handleLoadExample(EXAMPLE_IT)}
            disabled={isAnalyzing}
          >
            <FileText className="mr-2 h-4 w-4" /> Exemple IT
          </Button>
        </div>

        <Button
          onClick={handleAnalyze}
          isLoading={isAnalyzing}
          className="w-full"
          disabled={isAnalyzing && !text.trim() && !file}
        >
          <Play className="mr-2 h-5 w-5" /> Lancer l'analyse
        </Button>
      </CardContent>
    </Card>
  );
}