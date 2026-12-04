"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Lock, LogIn, Mail, UserPlus, X } from "lucide-react";

type AuthMode = "login" | "signup";

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSuccess?: () => void;
}

interface StoredUser {
  email: string;
  password: string;
  createdAt: number;
}

const LOCAL_USERS_KEY = "afritender_users";
const LOCAL_SESSION_KEY = "afritender_direct_session";

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

export function AuthModal({
  isOpen,
  initialMode = "login",
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(null);
  }, [initialMode, isOpen]);

  if (!isOpen || !mounted) return null;

  const completeDirectLogin = (userEmail: string) => {
    localStorage.setItem(
      LOCAL_SESSION_KEY,
      JSON.stringify({ email: userEmail, loggedInAt: Date.now() })
    );
    window.dispatchEvent(new Event("afritender-session-change"));
    onSuccess?.();
    onClose();
    window.location.reload();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMsg("Veuillez renseigner votre adresse mail et votre mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const users = readUsers();

      if (mode === "signup") {
        if (password.length < 6) {
          setErrorMsg("Le mot de passe doit contenir au moins 6 caractères.");
          return;
        }
        if (password !== confirmPassword) {
          setErrorMsg("Les deux mots de passe ne correspondent pas.");
          return;
        }

        const existingIndex = users.findIndex(
          (u) => u.email.trim().toLowerCase() === normalizedEmail
        );

        if (existingIndex !== -1) {
          users[existingIndex] = {
            email: normalizedEmail,
            password,
            createdAt: users[existingIndex].createdAt || Date.now(),
          };
        } else {
          users.push({
            email: normalizedEmail,
            password,
            createdAt: Date.now(),
          });
        }

        saveUsers(users);
        completeDirectLogin(normalizedEmail);
      } else {
        const matchedUser = users.find(
          (u) => u.email.trim().toLowerCase() === normalizedEmail
        );

        if (!matchedUser) {
          setErrorMsg(
            "Aucun compte trouvé avec cette adresse mail. Cliquez sur « S'inscrire » pour créer votre compte."
          );
          return;
        }

        if (matchedUser.password !== password) {
          setErrorMsg("Mot de passe incorrect pour cette adresse mail.");
          return;
        }

        completeDirectLogin(normalizedEmail);
      }
    } catch {
      setErrorMsg("Impossible d'accéder au stockage local du navigateur.");
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200"
        >
          <X className="h-5 w-5"/>
        </button>

        <div className="mb-4 flex items-center justify-center gap-2 text-emerald-700">
          {mode === "login" ? (
            <LogIn className="h-6 w-6"/>
          ) : (
            <UserPlus className="h-6 w-6"/>
          )}
          <h2 className="text-2xl font-bold">
            {mode === "login" ? "Connexion" : "Inscription"}
          </h2>
        </div>

        <p className="mb-5 text-center text-sm text-slate-600">
          {mode === "login"
            ? "Entrez vos identifiants pour accéder à votre compte AfriTender."
            : "Renseignez votre e-mail et confirmez votre mot de passe pour un accès immédiat."}
        </p>

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Mail className="h-4 w-4 text-slate-500"/>
              Adresse mail <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="exemple@domaine.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 [color-scheme:light]"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Lock className="h-4 w-4 text-slate-500"/>
              Mot de passe <span className="text-red-500">*</span>
            </label>
            <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Votre mot de passe"
                className="w-full bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none [color-scheme:light]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Masquer" : "Afficher"}
                className="flex items-center justify-center border-l border-slate-200 bg-slate-50 px-3 text-slate-600 hover:bg-slate-100"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4"/>
                ) : (
                  <Eye className="h-4 w-4"/>
                )}
              </button>
            </div>
          </div>

          {mode === "signup" && (
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                <Lock className="h-4 w-4 text-slate-500"/>
                Confirmer le mot de passe <span className="text-red-500">*</span>
              </label>
              <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmez votre mot de passe"
                  className="w-full bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none [color-scheme:light]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? "Masquer" : "Afficher"}
                  className="flex items-center justify-center border-l border-slate-200 bg-slate-50 px-3 text-slate-600 hover:bg-slate-100"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4"/>
                  ) : (
                    <Eye className="h-4 w-4"/>
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "signup" : "login");
                setErrorMsg(null);
              }}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              {mode === "login"
                ? "Pas encore de compte ? S'inscrire"
                : "Déjà inscrit ? Se connecter"}
            </button>

            <button
              type="submit"
              disabled={loading}
              className={`rounded-full px-6 py-2.5 text-sm font-semibold shadow-sm transition disabled:opacity-60 ${
                mode === "login"
                  ? "bg-emerald-700 text-white hover:bg-emerald-800"
                  : "bg-amber-500 text-slate-950 hover:bg-amber-600"
              }`}
            >
              {loading
                ? "Connexion..."
                : mode === "login"
                ? "Se connecter"
                : "S'inscrire"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
