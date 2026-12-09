"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/components/ui/link";

type OAuthProvider = "google" | "facebook" | "github" | "linkedin_oidc";

const SOCIAL_PROVIDERS: { provider: OAuthProvider; label: string }[] = [
  { provider: "google", label: "Continuer avec Google" },
  { provider: "facebook", label: "Continuer avec Facebook" },
  { provider: "github", label: "Continuer avec GitHub" },
  { provider: "linkedin_oidc", label: "Continuer avec LinkedIn" },
];

export default function LoginPage() {
  const { signIn, signUp, isLoading, user } = useAuth();
  const router = useRouter();
  const supabase = React.useMemo(() => createClient(), []);

  // Déjà connecté : rediriger vers l'espace connecté plutôt que de rester sur /login
  React.useEffect(() => {
    if (user) {
      router.push("/admin");
      router.refresh();
    }
  }, [user, router]);
  const [mode, setMode] = React.useState<"signin" | "signup">("signin");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [oauthLoading, setOAuthLoading] = React.useState<string | null>(null);
  const [oauthError, setOAuthError] = React.useState<string | null>(null);

  const handleSocialSignIn = async (provider: OAuthProvider) => {
    if (!supabase) {
      setOAuthError("Supabase non configuré");
      setOAuthLoading(null);
      return;
    }
    setOAuthError(null);
    setOAuthLoading(provider);
    try {
      await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
    } catch (err: any) {
      setOAuthError(
        err?.message ||
          "Ce fournisseur n'est pas encore activé dans Supabase. Veuillez configurer Google, Facebook, GitHub ou LinkedIn OIDC dans votre projet Supabase."
      );
      setOAuthLoading(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      if (mode === "signin") {
        await signIn(email, password);
        // Connexion confirmée : rediriger vers l'espace connecté
        router.push("/admin");
        router.refresh();
      } else {
        await signUp(email, password, fullName);
        setSuccess("Compte créé avec succès. Vous pouvez vous connecter.");
        setMode("signin");
      }
    } catch (err: any) {
      setError(err?.message || "Une erreur est survenue.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <Card className="w-full max-w-md bg-slate-900 border-slate-700">
        <CardHeader className="text-center">
          <CardTitle className="text-white">
            {mode === "signin" ? "Connexion" : "Créer un compte"}
          </CardTitle>
          <p className="text-sm text-slate-400">
            AfriTender — Accédez à votre historique d'analyses
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="p-3 rounded bg-red-50 text-red-700 text-sm border border-red-100">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded bg-emerald-50 text-emerald-700 text-sm border border-emerald-100">
              {success}
            </div>
          )}
          {oauthError && (
            <div className="p-3 rounded bg-red-50 text-red-700 text-sm border border-red-100">
              {oauthError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {SOCIAL_PROVIDERS.map(({ provider, label }) => (
              <Button
                key={provider}
                variant="outline"
                size="sm"
                onClick={() => handleSocialSignIn(provider)}
                disabled={oauthLoading === provider}
                className="w-full text-sm text-slate-300 border-slate-600 hover:bg-slate-800 hover:text-white"
              >
                {oauthLoading === provider ? (
                  <svg className="animate-spin -ml-1 mr-2 h-3 w-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : null}
                {label}
              </Button>
            ))}
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-300">
                Adresse e-mail
              </label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nom@entreprise.com"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-300">
                Mot de passe
              </label>
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                rightElement={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showPassword ? "🙈" : "👁️"}
                  </Button>
                }
              />
            </div>
            {mode === "signup" && (
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-300">
                  Nom complet
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jean Dupont"
                  required
                />
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading
                ? "Chargement..."
                : mode === "signin"
                  ? "Se connecter"
                  : "Créer le compte"}
            </Button>
          </form>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            {mode === "signin" ? (
              <>
                <span>Pas encore de compte ?</span>
                <Link
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setMode("signup");
                  }}
                  className="text-slate-300 font-medium hover:underline"
                >
                  S'inscrire
                </Link>
              </>
            ) : (
              <>
                <span>Déjà un compte ?</span>
                <Link
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setMode("signin");
                  }}
                  className="text-slate-300 font-medium hover:underline"
                >
                  Se connecter
                </Link>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
