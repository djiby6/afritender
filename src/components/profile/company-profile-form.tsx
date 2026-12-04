"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Building2 } from "lucide-react";

export interface CompanyProfile {
  organizationName: string;
  country: string;
  sector: string;
  annualRevenue?: number;
  currency: string;
  certifications?: string[];
}

export interface CompanyProfileFormProps {
  profile: CompanyProfile;
  onChange: (profile: CompanyProfile) => void;
}

const COUNTRIES = [
  { code: "SN", label: "Sénégal", currency: "XOF" },
  { code: "CI", label: "Côte d'Ivoire", currency: "XOF" },
  { code: "CM", label: "Cameroun", currency: "XAF" },
  { code: "ML", label: "Mali", currency: "XOF" },
  { code: "BF", label: "Burkina Faso", currency: "XOF" },
  { code: "NE", label: "Niger", currency: "XOF" },
  { code: "TG", label: "Togo", currency: "XOF" },
  { code: "BJ", label: "Bénin", currency: "XOF" },
  { code: "MA", label: "Maroc", currency: "MAD" },
  { code: "FR", label: "France", currency: "EUR" },
];

const CURRENCIES = [
  { code: "XOF", label: "XOF (FCFA)" },
  { code: "MAD", label: "MAD (Dirham marocain)" },
  { code: "EUR", label: "EUR (Euro)" },
  { code: "USD", label: "USD (Dollar américain)" },
  { code: "XAF", label: "XAF (Franc CFA BEAC)" },
];

const SECTORS = [
  { label: "BTP / Construction", value: "BTP" },
  { label: "Informatique / IT", value: "Informatique" },
  { label: "Fournitures / Équipement", value: "Fournitures" },
  { label: "Conseil / Services", value: "Conseil" },
];

export function CompanyProfileForm({ profile, onChange }: CompanyProfileFormProps) {
  const handleChange = (key: keyof CompanyProfile, value: string | number | string[] | undefined) => {
    onChange({ ...profile, [key]: value });
  };

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const country = e.target.value;
    const countryInfo = COUNTRIES.find((c) => c.label === country);
    const newProfile: CompanyProfile = { ...profile, country };
    if (countryInfo) {
      newProfile.currency = countryInfo.currency;
    }
    onChange(newProfile);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <Building2 className="mr-2 h-5 w-5 text-slate-900" /> Profil PME
        </CardTitle>
        <p className="text-sm text-slate-500">
          Configurez votre entreprise pour une analyse adaptée aux appels d'offres de votre pays et secteur.
        </p>
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Nom de l'entreprise</label>
          <Input
            value={profile.organizationName}
            onChange={(e) => handleChange("organizationName", e.target.value)}
            placeholder="Ex: SARL Bâtiment Ouest"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Pays</label>
          <Select
            value={profile.country}
            onChange={handleCountryChange}
          >
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.label}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Secteur d'activité</label>
          <Select value={profile.sector} onChange={(e) => handleChange("sector", e.target.value)}>
            {SECTORS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Devise</label>
          <Select
            value={profile.currency}
            onChange={(e) => handleChange("currency", e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Chiffre d'affaires annuel</label>
          <Input
            type="number"
            value={profile.annualRevenue ?? ""}
            onChange={(e) => handleChange("annualRevenue", e.target.value ? Number(e.target.value) : undefined)}
            placeholder="150000000"
          />
          <p className="text-xs text-slate-500">Montant en {profile.currency}</p>
        </div>
        <div className="space-y-1">
          <label className="block text-sm font-medium text-slate-700">Agréments / Certifications</label>
          <Input
            value={(profile.certifications ?? []).join(", ")}
            onChange={(e) =>
              handleChange("certifications", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))
            }
            placeholder="ISO 9001, Qualibat, Agrément État"
          />
          <p className="text-xs text-slate-500">Séparés par des virgules</p>
        </div>
      </CardContent>
    </Card>
  );
}