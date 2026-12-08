"use client";

import * as React from "react";
import { useAuth } from "@/contexts/auth-context";
import { Link } from "@/components/ui/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AuthButton } from "@/components/auth/auth-button";
import { TenderWorkspace } from "@/components/workspace/tender-workspace";
import {
  ArrowUp,
  ChevronRight,
  Clock,
  LayoutDashboard,
  ShieldCheck,
  Target,
  List,
  BarChart,
  Quote,
  Monitor,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  Menu,
  X,
} from "lucide-react";

export default function Home() {
  const { session, isSupabaseConfigured } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const stats = [
    { label: "Dossiers qualifiés", value: "+ 40 %" },
    { label: "Temps de tri réduit", value: "- 60 %" },
    { label: "Devises supportées", value: "XOF • MAD • EUR • USD" },
  ];
  const steps = [
    {
      step: "1",
      title: "Qualifier",
      Icon: Target,
      description:
        "Obtenez un score Go / No-GO immédiat sur chaque appel d'offres, avec les clauses éliminatoires et les exigences financières détectées.",
    },
    {
      step: "2",
      title: "Préparer",
      Icon: List,
      description:
        "Suivez les check-lists de soumission et chiffrez vos réponses en XOF, MAD, EUR ou USD selon le marché visé.",
    },
    {
      step: "3",
      title: "Piloter",
      Icon: BarChart,
      description:
        "Suivez votre activité et vos quotas mensuels d'analyses, mis à jour de façon fiable côté serveur, même après un rechargement.",
    },
  ];

  const features = [
    {
      Icon: ShieldCheck,
      title: "Score Go / No-GO",
      description:
        "Éligibilité rapide aux marchés publics et bailleurs, avec score, verdict et clauses à vérifier.",
    },
    {
      Icon: List,
      title: "Check-lists de soumission",
      description:
        "Pièces à fournir, délais et exigences financières pour ne rien oublier avant le dépôt.",
    },
    {
      Icon: CreditCard,
      title: "Multi-devises",
      description:
        "XOF, MAD, EUR, USD : chiffrez et comparez les montants dans la devise du marché.",
    },
    {
      Icon: Monitor,
      title: "Suivi des quotas",
      description:
        "Compteur mensuel d'analyses persisté côté serveur, résistant aux suppressions de dossiers et aux rechargements.",
    },
  ];

  const testimonials = [
    {
      name: "Amadou Diallo",
      role: "DG — BTP & Travaux publics",
      company: "Dakar, Sénégal",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=Amadou",
      quote:
        "Avant AfriTender, je passais des journées à trier des appels d'offres qui ne nous correspondaient pas. Le score Go / No-GO m'a fait gagner un temps considérable et les check-lists m'évitent d'oublier une pièce au dépôt.",
      rating: 5,
    },
    {
      name: "Fatima Zahra Mansouri",
      role: "PDG — Cabinet de conseil & études",
      company: "Casablanca, Maroc",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=Fatima",
      quote:
        "La rigueur des check-lists de soumission et la clarté des montants en MAD nous ont permis de répondre plus sereinement aux marchés publics. Un vrai gain de productivité pour notre équipe.",
      rating: 5,
    },
    {
      name: "Jean-Baptiste Kouassi",
      role: "DG — Fournitures & services",
      company: "Abidjan, Côte d'Ivoire",
      image: "https://api.dicebear.com/7.x/avataaars/svg?seed=Jean",
      quote:
        "Pouvoir chiffrer nos réponses en XOF ou USD selon l'appel d'offres change tout. Le suivi du quota mensuel côté serveur est fiable, même après un rechargement de la page.",
      rating: 4,
    },
  ];

  const faqs = [
    {
      q: "Pour qui est faite AfriTender ?",
      a:
        "AfriTender s'adresse aux PME africaines (BTP, IT, fournitures, conseil, services) qui répondent à des appels d'offres publics et de bailleurs et veulent qualifier leurs dossiers plus rapidement.",
    },
    {
      q: "À quoi sert le score Go / No-GO ?",
      a:
        "Il évalue instantanément votre éligibilité à un appel d'offres en détectant les clauses éliminatoires et les exigences financières, pour vous concentrer sur les dossiers à forts chances de succès.",
    },
    {
      q: "Quelles devises sont supportées ?",
      a:
        "XOF (FCFA), MAD, EUR et USD. Vous pouvez chiffrer et comparer les montants dans la devise du marché visé.",
    },
    {
      q: "Comment fonctionne le quota mensuel ?",
      a:
        "Chaque analyse consommée est comptabilisée dans un quota mensuel persisté de façon fiable côté serveur. Le compteur résiste aux suppressions de dossiers et aux rechargements (F5).",
    },
    {
      q: "Puis-je tester gratuitement ?",
      a:
        "Oui. Un forfait gratuit permet un nombre limité d'analyses par mois. Les forfaits Pro et Cabinet débloquent davantage d'analyses et un suivi illimité.",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="bg-slate-900 text-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 overflow-hidden">
          <div className="flex items-center justify-between h-16">
            {/* Left: Logo + tagline */}
            <div className="flex items-center gap-3 shrink-0">
              <img
                src="/images/afritender-logo.png.png"
                alt="Logo AfriTender"
                className="h-10 sm:h-12 w-auto object-contain shrink-0 drop-shadow-[0_4px_12px_rgba(4,120,87,0.25)]"
              />
              <div className="hidden sm:block">
                <p className="text-xs text-emerald-200 font-medium leading-tight whitespace-nowrap">
                  L’intelligence des appels d’offres en Afrique
                </p>
              </div>
            </div>

            {/* Center/Right desktop: nav items (hidden on mobile) */}
            <div className="hidden md:flex items-center gap-4 shrink-0">
              <Badge variant="outline" className="text-xs text-white border-slate-600 whitespace-nowrap">
                <Clock className="mr-1.5 h-3 w-3" /> V1 - Bêta
              </Badge>
              <div className="text-sm text-slate-300 whitespace-nowrap">
                PME Afrique • DAO / RFP
              </div>
              {isSupabaseConfigured && (
                <div className="flex items-center gap-2 shrink-0">
                  <AuthButton
                    className="hidden sm:flex"
                    buttonClassName="px-2.5 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm whitespace-nowrap shrink-0"
                  />
                  {session?.user?.email === "marketingdj12@gmail.com" && (
                    <a
                      href="/admin"
                      className="text-xs sm:text-sm whitespace-nowrap text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-medium shrink-0"
                    >
                      Admin
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Right mobile: compact auth + burger */}
            <div className="flex items-center gap-2 shrink-0">
              {isSupabaseConfigured ? (
                <AuthButton
                  className="md:hidden flex"
                  buttonClassName="px-2.5 py-1.5 text-xs whitespace-nowrap shrink-0"
                />
              ) : null}
              <button
                type="button"
                className="md:hidden p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg shrink-0"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Ouvrir le menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile drawer */}
        {mobileMenuOpen && isSupabaseConfigured && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/95 backdrop-blur-sm flex flex-col"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
              <button
                type="button"
                className="text-slate-300 hover:text-white"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fermer le menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-1 flex flex-col justify-center py-8">
              <Badge
                variant="outline"
                className="text-xs text-white border-slate-600 mb-4 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Clock className="h-3 w-3" /> V1 - Bêta
              </Badge>
              <div className="text-sm text-slate-300 whitespace-nowrap mb-6 shrink-0">
                PME Afrique • DAO / RFP
              </div>
              <AuthButton
                className="w-full sm:w-auto flex-col sm:flex-row gap-2 sm:gap-3"
                buttonClassName="w-full sm:w-auto px-2.5 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm whitespace-nowrap shrink-0"
              />
              {session?.user?.email === "marketingdj12@gmail.com" && (
                <a
                  href="/admin"
                  className="mt-4 sm:mt-0 text-xs sm:text-sm whitespace-nowrap text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-medium shrink-0"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Admin
                </a>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="mx-auto my-10 max-w-7xl px-4 py-12 overflow-hidden">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 md:p-10 text-white shadow-xl min-w-0">
          <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium mb-6 whitespace-nowrap shrink-0">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Plateforme en ligne
              </div>
              <h1 className="text-3xl md:text-5xl font-bold leading-tight mb-6 break-words">
                Qualifiez et préparez vos réponses aux appels d’offres en Afrique
              </h1>
              <p className="text-slate-300 text-lg mb-8 max-w-xl leading-relaxed break-words">
                AfriTender aide les PME à évaluer rapidement leur éligibilité aux
                marchés publics et bailleurs. Score Go / No-GO, check-lists de
                soumission, clauses éliminatoires et gestion multi-devises
                (XOF, MAD, EUR, USD).
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <Button size="lg" className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 whitespace-nowrap shrink-0">
                  Commencer une analyse
                  <ArrowUp className="ml-2 h-4 w-4" />
                </Button>
                <Link href="#" className="w-full sm:w-auto text-center whitespace-nowrap shrink-0">
                  <button className="w-full inline-flex items-center justify-center rounded-md font-medium transition-colors hover:bg-slate-800 bg-slate-800/50 border border-slate-700 text-slate-200 h-11 px-6 whitespace-nowrap shrink-0">
                    Voir comment ça marche <ChevronRight className="ml-2 h-4 w-4" />
                  </button>
                </Link>
              </div>
            </div>
            <div className="hidden sm:block min-w-0">
              <div className="relative">
                <div className="absolute inset-0 bg-slate-800/40 rounded-2xl blur-[80px]"></div>
                <div className="relative grid grid-cols-2 gap-4 p-1 bg-slate-700/30 rounded-xl border border-slate-600/50 min-w-0">
                  {stats.map((s) => (
                    <div key={s.label} className="p-3 rounded-lg bg-white/5 text-center min-w-0">
                      <div className="text-xl font-bold text-white break-words">{s.value}</div>
                      <div className="text-xs text-slate-400 break-words">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problème & Solution */}
      <section className="mx-auto my-16 max-w-7xl px-4 overflow-hidden">
        <div className="grid lg:grid-cols-2 gap-12 items-center min-w-0">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-600 text-xs font-medium">
              <AlertCircle className="h-4 w-4" /> Problème
            </div>
            <h2 className="text-3xl font-bold leading-tight">
              Perdre du temps sur des dossiers mal ciblés ou incomplets
            </h2>
            <p className="text-slate-600 leading-relaxed">
              Chaque jour, des PME passent des heures à trier manuellement des
              appels d'offres qui ne correspondent pas à leur activité, à
              chercher les pièces à fournir ou à oublier un document
              obligatoire. Résultat : des opportunités manquées et des
              dossiers rejetés sur des détails administratifs.
            </p>
            <ul className="space-y-3 text-slate-600">
              <li className="flex items-start gap-3">
                <span className="text-red-500 mt-0.5">⚠</span>
                <span>Dossiers mal ciblés, peu de chances de succès</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-red-500 mt-0.5">⚠</span>
                <span>Pièces manquantes ou check-lists non suivies</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-red-500 mt-0.5">⚠</span>
                <span>Montants mal chiffrés faute de repères en devise locale</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-red-500 mt-0.5">⚠</span>
                <span>Quota d'analyses perdu ou réinitialisé après un rechargement</span>
              </li>
            </ul>
          </div>
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs font-medium">
              <ShieldCheck className="h-4 w-4" /> Solution
            </div>
            <h2 className="text-3xl font-bold leading-tight">
              Une méthode structurée et un suivi transparent
            </h2>
            <p className="text-slate-600 leading-relaxed">
              AfriTender structure votre démarche : qualification rapide par
              score Go / No-GO, check-lists de soumission, chiffrage
              multi-devises et un quota mensuel d'analyses persisté de façon
              fiable côté serveur, pour avancer sereinement sur chaque
              appel d'offres.
            </p>
            <ul className="space-y-3 text-slate-600">
              <li className="flex items-start gap-3">
                <span className="text-emerald-500 mt-0.5">✓</span>
                <span>Score Go / No-GO sur chaque dossier</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-emerald-500 mt-0.5">✓</span>
                <span>Check-lists de soumission complètes</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-emerald-500 mt-0.5">✓</span>
                <span>XOF, MAD, EUR, USD selon le marché</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="text-emerald-500 mt-0.5">✓</span>
                <span>Quota mensuel conservé, résistant à F5</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section className="mx-auto my-16 max-w-7xl px-4 overflow-hidden">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-200 text-slate-700 text-xs font-medium">
            <LayoutDashboard className="h-4 w-4 mr-1.5" /> Comment ça marche
          </span>
          <h2 className="text-3xl font-bold mt-4 mb-8 break-words">Trois étapes pour gagner vos marchés</h2>
          <p className="text-slate-600 max-w-2xl mx-auto break-words">
            De la qualification au dépôt, suivez un processus clair et
            reproductible pour chaque appel d'offres.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-8 min-w-0">
          {steps.map((s) => {
            const Comp = s.Icon;
            return (
              <Card key={s.step} className="p-6 hover:border-emerald-200 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600 mb-4">
                  <Comp className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white text-xs font-bold">
                    {s.step}
                  </span>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                </div>
                <p className="text-slate-600 leading-relaxed">{s.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Fonctionnalités clés */}
      <section className="mx-auto my-16 max-w-7xl px-4 bg-slate-50 overflow-hidden">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-6 break-words">Tout ce qu'il faut pour répondre aux appels d'offres</h2>
          <p className="text-slate-600 max-w-2xl mx-auto break-words">
            Des outils pensés pour les PME africaines, de la qualification au
            suivi de l'activité.
          </p>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 min-w-0">
          {features.map((f) => {
            const Comp = f.Icon;
            return (
              <Card key={f.title} className="p-6 text-center hover:shadow-md transition-shadow">
                <div className="w-12 h-12 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 mx-auto mb-4">
                  <Comp className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-bold mb-2">{f.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {f.description}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Témoignages */}
      <section className="mx-auto my-16 max-w-7xl px-4 overflow-hidden">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-4 break-words">Ce que disent les dirigeants de PME</h2>
          <p className="text-slate-600 max-w-2xl mx-auto break-words">
            Des retours d'expérience de DG et PDG qui utilisent AfriTender au
            quotidien pour répondre aux appels d'offres.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6 min-w-0">
          {testimonials.map((t) => (
            <Card key={t.name} className="p-6 relative">
              <div className="absolute top-4 left-4 text-slate-200">
                <Quote className="h-5 w-5" />
              </div>
              <div className="relative z-10 space-y-4">
                <p className="text-slate-600 leading-relaxed italic">
                  {t.quote}
                </p>
                <div className="flex items-center gap-3">
                  <img
                    src={t.image}
                    alt={t.name}
                    className="w-10 h-10 rounded-full border border-slate-200"
                  />
                  <div>
                    <h4 className="font-bold text-slate-900">{t.name}</h4>
                    <p className="text-sm text-emerald-600">{t.role}</p>
                    <p className="text-xs text-slate-500">{t.company}</p>
                  </div>
                </div>
                <div className="flex text-amber-400">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span key={star} className="text-xs">
                      {star <= t.rating ? "★" : "☆"}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-slate-400 max-w-2xl mx-auto">
          Ces témoignages sont des retours d'exemple illustrant l'usage type de
          la plateforme. Ils seront remplacés par des retours clients réels au
          fil des utilisations d'AfriTender.
        </p>
      </section>

      {/* FAQ */}
      <section className="mx-auto my-16 max-w-3xl px-4 overflow-hidden">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold mb-6 break-words">Questions fréquentes</h2>
        </div>
        <div className="space-y-3 min-w-0">
          {faqs.map((faq) => (
            <Card key={faq.q} className="p-4 sm:p-6">
              <h4 className="font-bold text-slate-900 mb-2">{faq.q}</h4>
              <p className="text-slate-600 text-sm leading-relaxed">{faq.a}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Workspace / CTA */}
      <section className="mx-auto my-16 max-w-7xl px-4 space-y-6 border-t border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center gap-6 mb-8 min-w-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl md:text-3xl font-bold mb-3 break-words">
              Passez à l'action
            </h2>
            <p className="text-slate-600 mb-4 break-words">
              Qualifiez vos appels d'offres, suivez vos check-lists et
              pilotez vos quotas mensuels dès maintenant.
            </p>
          </div>
          <div className="flex items-center justify-end shrink-0">
            <Button size="lg" className="bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/25 whitespace-nowrap shrink-0">
              Commencer une analyse
              <ArrowUp className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
        <TenderWorkspace />
      </section>

      <footer className="border-t border-slate-200 bg-white py-6 mt-auto overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4 min-w-0">
          <p className="text-sm text-slate-500 break-words">
            AfriTender • Plateforme d'analyse automatisée d'appels d'offres publics et bailleurs
          </p>
          <p className="text-sm text-slate-400 break-words whitespace-nowrap shrink-0">
            Devise supportées : XOF (FCFA), MAD, EUR, USD
          </p>
        </div>
      </footer>
    </div>
  );
}
