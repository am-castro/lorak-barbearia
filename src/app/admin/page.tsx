"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  AlertCircle,
  BarChart3,
  Calendar,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Package,
  Scissors,
  Settings,
  ShieldAlert,
  Share,
  Users,
  Wallet,
} from "lucide-react";
import { BARBERSHOP_INFO } from "@/config/barbershop";
import { createGoogleProvider, getClientAuth } from "@/lib/firebase-client";
import { AdminDashboardTab } from "@/components/admin/AdminDashboardTab";
import { AdminAgendaTab } from "@/components/admin/AdminAgendaTab";
import { AdminCustomersTab } from "@/components/admin/AdminCustomersTab";
import { AdminCatalogTab } from "@/components/admin/AdminCatalogTab";
import { AdminGalleryTab } from "@/components/admin/AdminGalleryTab";
import { AdminInventoryTab } from "@/components/admin/AdminInventoryTab";
import { AdminFinanceTab } from "@/components/admin/AdminFinanceTab";
import { AdminAccessTab, type ConfigSubTab } from "@/components/admin/AdminAccessTab";
import { ChangelogModal } from "@/components/admin/ChangelogModal";
import {
  APP_VERSION,
  getUnseenChangelog,
  type ChangelogEntry,
} from "@/config/changelog";

type AdminTabKey =
  | "dashboard"
  | "agenda"
  | "customers"
  | "inventory"
  | "finance"
  | "access";

export default function AdminPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authorized, setAuthorized] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");
  const [signingIn, setSigningIn] = useState(false);
  const authRef = useRef<Auth | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTabKey>("dashboard");
  const tabHydratedRef = useRef(false);
  const [configSubTab, setConfigSubTab] = useState<ConfigSubTab>("access");
  const [showIosTip, setShowIosTip] = useState(false);
  const [unseenChangelog, setUnseenChangelog] = useState<ChangelogEntry[]>([]);
  const [showWhatsNew, setShowWhatsNew] = useState(false);

  const getAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const auth = await getClientAuth();
    const user = auth.currentUser;
    if (!user) throw new Error("Usuário não autenticado.");
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const validTabs: AdminTabKey[] = [
      "dashboard",
      "agenda",
      "customers",
      "inventory",
      "finance",
      "access",
    ];
    const urlTab = new URLSearchParams(window.location.search).get("tab");
    let savedTab: string | null = null;
    try {
      savedTab = localStorage.getItem("lorak_admin_tab");
    } catch {
      // ignore
    }
    const candidate = urlTab || savedTab;
    if (candidate && validTabs.includes(candidate as AdminTabKey)) {
      setActiveTab(candidate as AdminTabKey);
    }
    tabHydratedRef.current = true;
  }, []);

  useEffect(() => {
    if (!authorized) return;
    let cancelled = false;
    const validTabs: AdminTabKey[] = [
      "dashboard",
      "agenda",
      "customers",
      "inventory",
      "finance",
      "access",
    ];
    const urlTab =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("tab")
        : null;
    getAuthHeaders()
      .then((headers) =>
        fetch("/api/admin/preferences", { headers, cache: "no-store" })
      )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const prefs = data?.preferences;
        if (!urlTab && prefs?.activeTab && validTabs.includes(prefs.activeTab)) {
          setActiveTab(prefs.activeTab as AdminTabKey);
        }
        if (
          typeof prefs?.lastSeenVersion === "string" &&
          prefs.lastSeenVersion &&
          firebaseUser?.email
        ) {
          try {
            localStorage.setItem(
              `lorak_seen_version_${firebaseUser.email.toLowerCase()}`,
              prefs.lastSeenVersion
            );
          } catch {
            // ignore
          }
          const unseen = getUnseenChangelog(prefs.lastSeenVersion);
          if (unseen.length === 0) {
            setShowWhatsNew(false);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authorized, firebaseUser?.email, getAuthHeaders]);

  useEffect(() => {
    if (!tabHydratedRef.current || typeof window === "undefined") return;
    try {
      localStorage.setItem("lorak_admin_tab", activeTab);
      const url = new URL(window.location.href);
      if (url.searchParams.get("tab") !== activeTab) {
        url.searchParams.set("tab", activeTab);
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    } catch {
      // ignore
    }
    if (authorized) {
      getAuthHeaders()
        .then((headers) =>
          fetch("/api/admin/preferences", {
            method: "PUT",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({ activeTab }),
          })
        )
        .catch(() => {});
    }
  }, [activeTab, authorized, getAuthHeaders]);

  useEffect(() => {
    if (!authorized || !firebaseUser?.email) return;
    try {
      const storageKey = `lorak_seen_version_${firebaseUser.email.toLowerCase()}`;
      const lastSeen = localStorage.getItem(storageKey);
      const unseen = getUnseenChangelog(lastSeen);
      if (unseen.length > 0) {
        setUnseenChangelog(unseen);
        setShowWhatsNew(true);
      }
    } catch {
      // ignore
    }
  }, [authorized, firebaseUser?.email]);

  function handleCloseWhatsNew() {
    // Fecha sem marcar como lida: continuará aparecendo ao abrir até clicar em "Entendi"
    setShowWhatsNew(false);
  }

  function handleAcknowledgeWhatsNew() {
    setShowWhatsNew(false);
    if (firebaseUser?.email) {
      try {
        localStorage.setItem(
          `lorak_seen_version_${firebaseUser.email.toLowerCase()}`,
          APP_VERSION
        );
      } catch {
        // ignore
      }
      getAuthHeaders()
        .then((headers) =>
          fetch("/api/admin/preferences", {
            method: "PUT",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({ lastSeenVersion: APP_VERSION }),
          })
        )
        .catch(() => {});
    }
  }

  useEffect(() => {
    if (!authorized) return;
    if (
      firebaseUser?.email?.toLowerCase() === "antoniomarcos.mc36@gmail.com"
    ) {
      return;
    }
    const labels: Record<AdminTabKey, string> = {
      dashboard: "Painel (Início)",
      agenda: "Agenda",
      customers: "Clientes",
      inventory: "Estoque",
      finance: "Financeiro",
      access: "Configurações",
    };
    getAuthHeaders()
      .then((headers) =>
        fetch("/api/admin/analytics", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            screenKey: activeTab,
            label: labels[activeTab],
          }),
        })
      )
      .catch(() => {});
  }, [authorized, activeTab, getAuthHeaders]);

  const verifyAccess = useCallback(async (user: FirebaseUser) => {
    setAuthError("");
    try {
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/access", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthorized(false);
        setAuthError(
          data?.error || "Esta conta não tem permissão para acessar o painel."
        );
        return;
      }
      setAuthorized(true);
    } catch {
      setAuthorized(false);
      setAuthError("Erro ao verificar permissão de acesso.");
    }
  }, []);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let active = true;

    // Detect iOS Safari not yet added to Home Screen
    const ua = navigator.userAgent || "";
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (isIos && !isStandalone) {
      setShowIosTip(true);
    }

    getClientAuth()
      .then((auth) => {
        if (!active) return;
        authRef.current = auth;
        getRedirectResult(auth).catch((err) => {
          if (active && err instanceof Error) {
            setAuthError(err.message);
          }
        });
        unsub = onAuthStateChanged(auth, async (user) => {
          if (!active) return;
          setFirebaseUser(user);
          if (user) {
            await verifyAccess(user);
          } else {
            setAuthorized(false);
            setAuthError("");
          }
          setAuthLoading(false);
        });
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(err instanceof Error ? err.message : "Erro no Firebase Auth.");
        setAuthLoading(false);
      });

    return () => {
      active = false;
      unsub?.();
    };
  }, [verifyAccess]);

  function handleGoogleLogin(useRedirect = false) {
    const auth = authRef.current;
    if (!auth) {
      setAuthError("Autenticação carregando. Tente novamente em 1 segundo.");
      return;
    }
    setSigningIn(true);
    setAuthError("");
    const provider = createGoogleProvider();

    if (useRedirect) {
      signInWithRedirect(auth, provider).catch((err) => {
        setAuthError(
          err instanceof Error ? err.message : "Não foi possível redirecionar."
        );
        setSigningIn(false);
      });
      return;
    }

    signInWithPopup(auth, provider)
      .catch((popupErr: unknown) => {
        const code = (popupErr as { code?: string })?.code ?? "";
        if (code === "auth/popup-closed-by-user") {
          return;
        }
        if (
          code === "auth/popup-blocked" ||
          code === "auth/operation-not-supported-in-this-environment" ||
          code === "auth/cancelled-popup-request"
        ) {
          signInWithRedirect(auth, provider).catch((err) => {
            setAuthError(
              err instanceof Error ? err.message : "Não foi possível redirecionar."
            );
            setSigningIn(false);
          });
          return;
        }
        setAuthError(
          popupErr instanceof Error
            ? popupErr.message
            : "Não foi possível fazer login."
        );
      })
      .finally(() => {
        setSigningIn(false);
      });
  }

  async function handleLogout() {
    const auth = await getClientAuth();
    await signOut(auth);
    setAuthorized(false);
    setAuthError("");
  }

  // Tela de carregamento
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-7 h-7 animate-spin text-orange-500" />
        <p className="text-xs text-zinc-400">Verificando acesso seguro...</p>
      </div>
    );
  }

  // Tela de Login ou Acesso Negado
  if (!firebaseUser || !authorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl border border-zinc-800 bg-zinc-950/95 p-6 sm:p-7 space-y-6 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-20 h-20 rounded-2xl overflow-hidden border border-orange-500/40 bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-lorak.jpg"
                alt="Lorak Barbearia"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-400">
                Painel Administrativo PWA
              </p>
              <h1 className="font-display text-2xl uppercase tracking-wide text-white mt-0.5">
                {BARBERSHOP_INFO.name}
              </h1>
              <p className="text-xs text-zinc-400 mt-1">
                Acesso restrito aos e-mails autorizados.
              </p>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2">
              {firebaseUser ? (
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              )}
              <span>{authError}</span>
            </div>
          )}

          {!firebaseUser ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => handleGoogleLogin(false)}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-3 text-sm font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 transition cursor-pointer"
              >
                {signingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                Entrar com Google
              </button>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => handleGoogleLogin(true)}
                className="w-full text-[11px] text-zinc-400 hover:text-orange-400 underline underline-offset-2 transition cursor-pointer"
              >
                Popup bloqueado? Entrar na mesma aba
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 py-3 text-sm font-semibold text-zinc-200 hover:text-white cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Trocar conta Google
            </button>
          )}

          <div className="text-center">
            <Link
              href="/"
              className="text-xs text-zinc-500 hover:text-orange-400 transition"
            >
              ← Voltar ao site da barbearia
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabTitles: Record<AdminTabKey, string> = {
    dashboard: "Painel & Indicadores",
    agenda: "Agenda & WhatsApp",
    customers: "Clientes & Fidelidade",
    inventory: "Estoque & Vendas",
    finance: "Financeiro & Gastos",
    access: "Configurações",
  };

  const navTabs = [
    ["dashboard", "Painel", BarChart3],
    ["agenda", "Agenda", Calendar],
    ["customers", "Clientes", Users],
    ["inventory", "Estoque", Package],
    ["finance", "Financeiro", Wallet],
    ["access", "Config", Settings],
  ] as const;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 pb-24 lg:pb-10 lg:flex">
      {/* Desktop Sidebar (lg+) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-zinc-800/80 bg-zinc-950/95">
        <div className="px-5 py-5 border-b border-zinc-800/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-zinc-800 bg-black flex items-center justify-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-lorak.jpg"
              alt="Lorak Barbearia"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base uppercase tracking-wide text-white leading-tight truncate">
              {BARBERSHOP_INFO.name}
            </p>
            <p className="text-[11px] text-zinc-500 truncate">
              {firebaseUser.email}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Gestão
          </p>
          {navTabs.map(([key, label, Icon]) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-orange-500/12 text-orange-400 border border-orange-500/25"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-zinc-800/70 flex items-center justify-between gap-2">
          <Link
            href="/"
            target="_blank"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-[11px] font-semibold text-zinc-300 hover:text-white hover:border-zinc-700 transition"
          >
            Ver Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sair"
            className="p-2 rounded-xl border border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:text-rose-400 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar fixa mobile */}
        <header className="lg:hidden sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/95 backdrop-blur-lg">
          <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg overflow-hidden border border-zinc-800 bg-black shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-lorak.jpg"
                  alt="Lorak Admin"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-orange-400">
                  Lorak Admin
                </p>
                <h1 className="text-sm font-bold text-white truncate">
                  {tabTitles[activeTab]}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline text-[11px] text-zinc-500 max-w-[160px] truncate">
                {firebaseUser.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                title="Sair"
                className="p-2 rounded-lg border border-zinc-800 text-zinc-400 hover:text-rose-400 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-7 space-y-4">
          {/* Dica discreta de instalação PWA no Safari iOS */}
          {showIosTip && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 flex items-center justify-between gap-2 text-xs text-zinc-300">
              <span className="flex items-center gap-2">
                <Share className="w-4 h-4 text-orange-400 shrink-0" />
                No Safari, toque em <strong>Compartilhar → Adicionar à Tela de Início</strong> para usar como app!
              </span>
              <button
                type="button"
                onClick={() => setShowIosTip(false)}
                className="text-zinc-400 hover:text-white font-bold px-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

        {activeTab === "dashboard" && (
          <AdminDashboardTab
            getAuthHeaders={getAuthHeaders}
            onOpenBackups={() => {
              setConfigSubTab("backup");
              setActiveTab("access");
            }}
            onOpenFinance={() => setActiveTab("finance")}
          />
        )}
        {activeTab === "agenda" && (
          <AdminAgendaTab getAuthHeaders={getAuthHeaders} />
        )}
        {activeTab === "customers" && (
          <AdminCustomersTab getAuthHeaders={getAuthHeaders} />
        )}
        {activeTab === "inventory" && (
          <AdminInventoryTab getAuthHeaders={getAuthHeaders} />
        )}
        {activeTab === "finance" && (
          <AdminFinanceTab getAuthHeaders={getAuthHeaders} />
        )}
        {activeTab === "access" && (
          <AdminAccessTab
            getAuthHeaders={getAuthHeaders}
            initialSubTab={configSubTab}
            currentUserEmail={firebaseUser?.email ?? ""}
          />
        )}
      </main>

      <ChangelogModal
        open={showWhatsNew}
        entries={unseenChangelog}
        isAutoWhatsNew
        onClose={handleCloseWhatsNew}
        onAcknowledge={handleAcknowledgeWhatsNew}
      />

      {/* Bottom Navigation estilo app nativo iOS/PWA (apenas mobile/tablet) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-zinc-800/90 bg-zinc-950/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-4xl mx-auto grid grid-cols-6 h-16 px-1">
          {navTabs.map(([key, label, Icon]) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex flex-col items-center justify-center gap-1 text-[9px] sm:text-[10px] font-semibold transition cursor-pointer min-w-0 ${
                  active ? "text-orange-400" : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      </div>
    </div>
  );
}
