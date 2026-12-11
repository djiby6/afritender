"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";

type Plan = "free" | "pro" | "cabinet";

const PLAN_LABELS: Record<Plan, string> = {
  free: "Gratuit",
  pro: "Pro PME",
  cabinet: "Cabinet",
};

export default function AdminPage() {
  const supabase = React.useMemo(() => createClient(), []);

  // Supabase non configuré : la page d'administration ne peut fonctionner
  // sans les variables d'environnement. Aucun crash au prerender.
  if (!supabase) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md bg-white rounded-xl border border-slate-200 p-8 shadow-sm text-center">
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            Configuration manquante
          </h2>
          <p className="text-sm text-slate-600 mb-6">
            Supabase n'est pas configuré (NEXT_PUBLIC_SUPABASE_URL /
            NEXT_PUBLIC_SUPABASE_ANON_KEY absentes). Cette page est
            indisponible.
          </p>
        </div>
      </div>
    );
  }

  const [session, setSession] = React.useState<any>(null);
  const [user, setUser] = React.useState<any>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [email, setEmail] = React.useState("");
  const [connecting, setConnecting] = React.useState(false);
  const [connectMessage, setConnectMessage] = React.useState("");
  const [plan, setPlan] = React.useState<Plan>("pro");
  const [status, setStatus] = React.useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const [message, setMessage] = React.useState("");
  const [adminEmail, setAdminEmail] = React.useState("");
  const [adminPassword, setAdminPassword] = React.useState("");
  const [loginLoading, setLoginLoading] = React.useState(false);
  const [loginError, setLoginError] = React.useState("");
  const [isAdmin, setIsAdmin] = React.useState<boolean | null>(null);
  const [adminLoading, setAdminLoading] = React.useState(true);
  const [showMagicLink, setShowMagicLink] = React.useState(false);

  const fetchAdminStatus = async () => {
    try {
      const res = await fetch("/api/admin/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setIsAdmin(Boolean(data?.isAdmin));
      } else {
        setIsAdmin(false);
      }
    } catch {
      setIsAdmin(false);
    } finally {
      setAdminLoading(false);
    }
  };

  React.useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const { data: userData } = await supabase.auth.getUser();
        if (mounted) {
          setSession(sessionData.session);
          setUser(userData.user);
        }
      } catch {
        if (mounted) {
          setSession(null);
          setUser(null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }

      if (mounted) {
        await fetchAdminStatus();
      }
    };

    init();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (mounted) setSession(session);
        if (mounted) {
          void fetchAdminStatus();
        }
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase]);

  const currentEmail =
    (session?.user?.email ?? user?.email ?? "").trim().toLowerCase();
  // Le statut admin est vérifié exclusivement côté serveur via /api/admin/me.
  // L'email administrateur n'est jamais exposé dans le bundle client.

  const handleConnectAdmin = async () => {
    setConnecting(true);
    setConnectMessage("");
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: adminEmail.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        },
      });
      if (error) throw error;
      setConnectMessage(`Lien de connexion envoyé à ${adminEmail.trim()}`);
    } catch (err: any) {
      setConnectMessage(err?.message || "Impossible d'envoyer le lien");
    } finally {
      setConnecting(false);
    }
  };

  const handleSignInWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: adminEmail.trim(),
        password: adminPassword,
      });
      if (error) throw error;
      // Rafraîchir l'état de session pour afficher /admin immédiatement
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      setUser(data.session?.user ?? null);
    } catch (err: any) {
      setLoginError(err?.message || "Identifiants invalides");
    } finally {
      setLoginLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-600">Vérification de la session…</div>
      </div>
    );
  }

  if (adminLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm text-slate-600">
          Vérification des droits d'administration…
        </div>
      </div>
    );
  }

  if (isAdmin === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md bg-white rounded-xl border border-slate-200 p-8 sm:p-10 shadow-sm text-center">
          <h2 className="text-lg font-bold text-slate-900 mb-2">
            Accès réservé à l'administration
          </h2>
          <p className="text-xs text-slate-500 mb-6">
            Vous ne disposez pas des droits d'administrateur pour accéder à
            cet espace.
          </p>
          {session || user ? (
            <p className="text-xs text-slate-500">
              Connecté en tant que {currentEmail || "utilisateur"}.
            </p>
          ) : (
            <>
              <form
                onSubmit={handleSignInWithPassword}
                className="space-y-3 mb-6"
              >
                <div className="text-left">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@exemple.com"
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div className="text-left">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mot de passe
                  </label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-2.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 disabled:opacity-60"
                >
                  {loginLoading ? "Connexion…" : "Se connecter avec mot de passe"}
                </button>
              </form>
              {loginError && (
                <div className="mb-4 p-3 rounded bg-red-50 text-red-700 text-xs border border-red-100">
                  {loginError}
                </div>
              )}
              <p className="text-xs text-slate-400 mb-4">
                Vous n'avez pas de mot de passe&nbsp;?
                <button
                  onClick={() => setShowMagicLink(!showMagicLink)}
                  className="text-emerald-600 hover:underline font-medium"
                >
                  {showMagicLink ? "Masquer le lien magique" : "Recevoir un lien magique"}
                </button>
              </p>
              {showMagicLink && (
                <div className="space-y-3 mt-2 pt-4 border-t border-slate-200">
                  {connectMessage && (
                    <p className="text-xs mb-2">
                      {connecting ? "Envoi en cours…" : connectMessage}
                    </p>
                  )}
                  <button
                    onClick={handleConnectAdmin}
                    disabled={connecting}
                    className="w-full py-2.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {connecting ? (
                      <>
                        <svg className="w-4 h-4 animate-spin shrink-0" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Envoi…
                      </>
                    ) : (
                      `Se connecter avec ${adminEmail.trim() || "cette adresse"}`
                    )}
                  </button>
                </div>
              )}
            </>
          )}
          <a
            href="/"
            className="block mt-4 inline-flex items-center gap-1 text-sm text-emerald-600 hover:underline font-medium"
          >
            ← Retour à l'accueil
          </a>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const res = await fetch("/api/admin/set-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({ email: email.trim(), plan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error || "Erreur lors de l'activation du forfait");
        return;
      }
      setStatus("success");
      setMessage(
        `Forfait ${PLAN_LABELS[plan]} activé pour ${data.email || email}`
      );
    } catch (err: any) {
      setStatus("error");
      setMessage(err?.message || "Erreur inconnue");
    } finally {
      setStatus("idle");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 sm:p-10">
      <div className="max-w-xl mx-auto">
        <div className="mb-8 flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5 text-emerald-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </span>
          <h1 className="text-xl font-bold text-slate-900">
            Administration AfriTender
          </h1>
        </div>
          <p className="text-sm text-slate-600 mb-6">
            Connecté en tant qu'administrateur&nbsp;
            <strong className="text-slate-900">{session?.user?.email}</strong>. Modifiez le
            forfait d'un client en un clic.
          </p>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div>
            <label
              className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider"
            >
              Adresse e-mail du client
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@entreprise.sn"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider"
            >
              Forfait à activer
            </label>
            <select
              value={plan}
              onChange={(e) => setPlan(e.target.value as Plan)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="free">Gratuit</option>
              <option value="pro">Pro PME</option>
              <option value="cabinet">Cabinet</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={status === "loading"}
            className="w-full py-3 rounded-lg bg-gradient-afri text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {status === "loading" ? (
              <>
                <svg
                  className="w-4 h-4 animate-spin shrink-0"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Activation en cours…
              </>
            ) : (
              "Activer ce forfait"
            )}
          </button>

          {status === "success" && (
            <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg p-3 leading-relaxed">
              {message}
            </p>
          )}
          {status === "error" && (
            <p className="text-xs text-red-700 bg-red-50 rounded-lg p-3 leading-relaxed">
              {message}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
