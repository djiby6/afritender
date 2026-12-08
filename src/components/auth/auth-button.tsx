"use client";

import React, { useEffect, useState } from "react";
import { LogOut, UserCheck, UserCircle } from "lucide-react";
import { AuthModal } from "./auth-modal";

const LOCAL_SESSION_KEY = "afritender_direct_session";

function readLocalSessionEmail(): string | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { email?: string };
    return typeof parsed.email === "string" && parsed.email.trim()
      ? parsed.email.trim()
      : null;
  } catch {
    return null;
  }
}

interface AuthButtonProps {
  className?: string;
  buttonClassName?: string;
}

export function AuthButton({ className, buttonClassName }: AuthButtonProps) {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"login" | "signup">("login");
  const [signingOut, setSigningOut] = useState(false);

  const syncSession = () => {
    setUserEmail(readLocalSessionEmail());
  };

  useEffect(() => {
    syncSession();

    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_SESSION_KEY || e.key === null) {
        syncSession();
      }
    };

    const handleSessionChange = () => {
      syncSession();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("afritender-session-change", handleSessionChange);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("afritender-session-change", handleSessionChange);
    };
  }, []);

  const handleLogout = () => {
    setSigningOut(true);
    try {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      window.dispatchEvent(new Event("afritender-session-change"));
    } catch {
      // Ignorer si le stockage local est indisponible
    } finally {
      setUserEmail(null);
      setSigningOut(false);
      window.location.reload();
    }
  };

  if (userEmail) {
    return (
      <div className={`flex items-center gap-2 ${className ?? ""}`}>
        <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900">
          <UserCheck className="h-4 w-4 text-emerald-700"/>
          <span className="max-w-[180px] truncate">{userEmail}</span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          title="Se déconnecter"
          className={`flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 ${buttonClassName ?? ""}`}
        >
          <LogOut className="h-3.5 w-3.5"/>
          <span>{signingOut ? "Déconnexion..." : "Déconnexion"}</span>
        </button>
      </div>
    );
  }

  return (
    <>
      <div className={`flex items-center gap-2 ${className ?? ""}`}>
          <button
          type="button"
          onClick={() => {
            setModalMode("login");
            setModalOpen(true);
          }}
          className={`flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 ${buttonClassName ?? ""}`}
        >
          <UserCircle className="h-4 w-4 text-emerald-700"/>
          <span>Se connecter</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setModalMode("signup");
            setModalOpen(true);
          }}
          className={`rounded-full bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-600 ${buttonClassName ?? ""}`}
        >
          S'inscrire
        </button>
      </div>

      <AuthModal
        initialMode={modalMode}
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          syncSession();
        }}
      />
    </>
  );
}
