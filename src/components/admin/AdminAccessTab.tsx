"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CreditCard,
  Download,
  ExternalLink,
  HardDrive,
  ImageIcon,
  Loader2,
  MailPlus,
  MessageCircle,
  Plus,
  Scissors,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { APP_VERSION } from "@/config/changelog";
import { ChangelogModal } from "@/components/admin/ChangelogModal";
import type { DailyCloudBackupSummary } from "@/lib/backup-store";
import { createGoogleDriveProvider, getClientAuth } from "@/lib/firebase-client";
import {
  AVAILABLE_MACROS,
  DEFAULT_MESSAGE_TEMPLATES,
  renderMessageTemplate,
  type MessageTemplatesConfig,
} from "@/lib/message-templates";
import { formatPhoneInput, normalizePhone } from "@/lib/phone";
import { getFortalezaNow } from "@/lib/schedule";
import {
  DEFAULT_PAYMENT_METHODS,
  type PaymentMethodConfig,
} from "@/config/barbershop";
import { AdminCatalogTab } from "@/components/admin/AdminCatalogTab";
import { AdminGalleryTab } from "@/components/admin/AdminGalleryTab";
import { AdminHoursTab } from "@/components/admin/AdminHoursTab";
import { AdminUsageTab } from "@/components/admin/AdminUsageTab";

export type ConfigSubTab =
  | "access"
  | "hours"
  | "catalog"
  | "gallery"
  | "usage"
  | "backup";

const DEV_ANALYTICS_EMAIL = "antoniomarcos.mc36@gmail.com";

interface AdminAccessTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
  initialSubTab?: ConfigSubTab;
  currentUserEmail?: string;
}

export function AdminAccessTab({
  getAuthHeaders,
  initialSubTab = "access",
  currentUserEmail = "",
}: AdminAccessTabProps) {
  const isDevAnalyticsUser =
    currentUserEmail.trim().toLowerCase() === DEV_ANALYTICS_EMAIL;
  const [subTab, setSubTab] = useState<ConfigSubTab>(initialSubTab);
  const [changelogOpen, setChangelogOpen] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (isDevAnalyticsUser) return;
    const labels: Record<ConfigSubTab, string> = {
      access: "Config • Ajustes",
      hours: "Config • Horários",
      catalog: "Config • Serviços & Barbeiros",
      gallery: "Config • Fotos da Landing",
      usage: "Config • Telas Mais Usadas",
      backup: "Config • Backups",
    };
    getAuthHeaders()
      .then((headers) =>
        fetch("/api/admin/analytics", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            screenKey: `config:${subTab}`,
            label: labels[subTab],
          }),
        })
      )
      .catch(() => {});
  }, [subTab, isDevAnalyticsUser, getAuthHeaders]);

  const [inactiveAlertMonths, setInactiveAlertMonths] = useState<number>(2);
  const [savingInactiveMonths, setSavingInactiveMonths] = useState(false);
  const [inactiveMonthsSaved, setInactiveMonthsSaved] = useState(false);

  const [emails, setEmails] = useState<string[]>([]);
  const [ownerEmails, setOwnerEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [whatsappInput, setWhatsappInput] = useState("");
  const [templates, setTemplates] = useState<MessageTemplatesConfig>({
    ...DEFAULT_MESSAGE_TEMPLATES,
  });
  const [activeTemplateField, setActiveTemplateField] =
    useState<keyof MessageTemplatesConfig>("inactiveClient");
  const [savingTemplates, setSavingTemplates] = useState(false);
  const [templatesSaved, setTemplatesSaved] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(
    DEFAULT_PAYMENT_METHODS
  );
  const [newPmName, setNewPmName] = useState("");
  const [newPmFee, setNewPmFee] = useState("");
  const [savingPm, setSavingPm] = useState(false);
  const [lastDriveBackupAt, setLastDriveBackupAt] = useState<string>("");
  const [lastDriveBackupEmail, setLastDriveBackupEmail] = useState<string>("");
  const [lastDriveBackupUrl, setLastDriveBackupUrl] = useState<string>("");
  const [snapshots, setSnapshots] = useState<DailyCloudBackupSummary[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingAccess, setSavingAccess] = useState(false);
  const [savingWa, setSavingWa] = useState(false);
  const [waSaved, setWaSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [driveUploading, setDriveUploading] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const [accessRes, settingsRes, snapRes] = await Promise.all([
        fetch("/api/admin/access", { headers, cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/admin/backup?list=snapshots", { headers, cache: "no-store" }),
      ]);
      if (accessRes.ok) {
        const data = await accessRes.json();
        setEmails(Array.isArray(data.emails) ? data.emails : []);
        setOwnerEmails(Array.isArray(data.ownerEmails) ? data.ownerEmails : []);
      }
      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        const s = sData?.settings;
        if (s?.whatsappPhone) setWhatsappInput(formatPhoneInput(s.whatsappPhone));
        if (s?.messageTemplates) {
          setTemplates({
            ...DEFAULT_MESSAGE_TEMPLATES,
            ...s.messageTemplates,
          });
        }
        if (Array.isArray(s?.paymentMethods)) {
          setPaymentMethods(s.paymentMethods);
        }
        setLastDriveBackupAt(s?.lastDriveBackupAt ?? "");
        setLastDriveBackupEmail(s?.lastDriveBackupEmail ?? "");
        setLastDriveBackupUrl(s?.lastDriveBackupUrl ?? "");
        if (typeof s?.inactiveAlertMonths === "number") {
          setInactiveAlertMonths(s.inactiveAlertMonths);
        }
      }
      if (snapRes.ok) {
        const sn = await snapRes.json();
        setSnapshots(Array.isArray(sn.snapshots) ? sn.snapshots : []);
      }
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveEmails(nextList: string[]) {
    setSavingAccess(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/access", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ emails: nextList }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar acessos.");
      setEmails(data.emails ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingAccess(false);
    }
  }

  async function handleAddEmail(e: React.FormEvent) {
    e.preventDefault();
    const clean = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setErrorMsg("Digite um e-mail válido.");
      return;
    }
    if (emails.includes(clean)) {
      setNewEmail("");
      return;
    }
    setNewEmail("");
    await saveEmails([...emails, clean]);
  }

  async function handleSaveWhatsapp(e: React.FormEvent) {
    e.preventDefault();
    setSavingWa(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsappPhone: normalizePhone(whatsappInput),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao salvar WhatsApp.");
      }
      setWaSaved(true);
      setTimeout(() => setWaSaved(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingWa(false);
    }
  }

  async function handleSaveTemplates(e: React.FormEvent) {
    e.preventDefault();
    setSavingTemplates(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ messageTemplates: templates }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao salvar mensagens automáticas.");
      }
      setTemplatesSaved(true);
      setTimeout(() => setTemplatesSaved(false), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingTemplates(false);
    }
  }

  function insertMacro(token: string) {
    setTemplates((prev) => ({
      ...prev,
      [activeTemplateField]: `${prev[activeTemplateField]}${prev[activeTemplateField].endsWith(" ") || prev[activeTemplateField].length === 0 ? "" : " "}${token}`,
    }));
  }

  async function savePaymentMethodsList(nextList: PaymentMethodConfig[]) {
    setSavingPm(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethods: nextList }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao salvar métodos de pagamento.");
      }
      const data = await res.json();
      if (Array.isArray(data?.settings?.paymentMethods)) {
        setPaymentMethods(data.settings.paymentMethods);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingPm(false);
    }
  }

  async function handleAddPaymentMethod(e: React.FormEvent) {
    e.preventDefault();
    const name = newPmName.trim();
    if (!name) return;
    const feeNum = Number(newPmFee.trim().replace(",", "."));
    const feePercent =
      Number.isFinite(feeNum) && feeNum >= 0 && feeNum <= 100
        ? Math.round(feeNum * 10000) / 10000
        : 0;
    const id =
      name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") +
      "-" +
      Date.now().toString(36).slice(-3);

    setNewPmName("");
    setNewPmFee("");
    await savePaymentMethodsList([
      ...paymentMethods,
      { id, name, feePercent },
    ]);
  }

  async function handleExportJson() {
    setExporting(true);
    setBackupFeedback(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/backup", { headers, cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao exportar backup.");

      const jsonStr = JSON.stringify(data.backup, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `lorak-barbearia-backup-${getFortalezaNow().dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setBackupFeedback({
        type: "success",
        text: "Backup completo (.json) baixado para o seu dispositivo!",
      });
    } catch (err) {
      setBackupFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao exportar backup.",
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleImportJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupFeedback(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const appts = Array.isArray(parsed.appointments) ? parsed.appointments.length : 0;
      const custs = Array.isArray(parsed.customers) ? parsed.customers.length : 0;
      const imgs = Array.isArray(parsed.gallery) ? parsed.gallery.length : 0;

      const confirmed = confirm(
        `Restaurar backup "${file.name}"?\n\nEncontrados:\n• ${appts} agendamentos\n• ${custs} clientes\n• ${imgs} fotos da galeria\n• Configurações e catálogo\n\nDeseja continuar?`
      );
      if (!confirmed) {
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }

      setImporting(true);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ backup: parsed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao importar backup.");

      setBackupFeedback({
        type: "success",
        text: `Backup restaurado! (${data.summary.appointmentsRestored} agendamentos, ${data.summary.customersRestored} clientes, ${data.summary.galleryRestored} fotos).`,
      });
      await load();
    } catch (err) {
      setBackupFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Arquivo JSON inválido ou erro ao restaurar.",
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleBackupToGoogleDrive() {
    setDriveUploading(true);
    setBackupFeedback(null);
    try {
      const auth = await getClientAuth();
      const provider = createGoogleDriveProvider();
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const googleAccessToken = credential?.accessToken;
      if (!googleAccessToken) {
        throw new Error(
          "Não foi possível obter permissão do Google Drive. Tente novamente."
        );
      }

      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/backup/google-drive", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ googleAccessToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao enviar backup ao Google Drive.");
      }

      setLastDriveBackupAt(data.uploadedAt);
      setLastDriveBackupUrl(data.webViewLink);
      setBackupFeedback({
        type: "success",
        text: `Backup "${data.fileName}" salvo na pasta "Lorak Barbearia Backups" do seu Google Drive!`,
      });
      await load();
    } catch (err) {
      setBackupFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Erro ao enviar backup para o Google Drive.",
      });
    } finally {
      setDriveUploading(false);
    }
  }

  async function handleSaveInactiveMonths(months: number) {
    setInactiveAlertMonths(months);
    setSavingInactiveMonths(true);
    setInactiveMonthsSaved(false);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ inactiveAlertMonths: months }),
      });
      if (res.ok) {
        setInactiveMonthsSaved(true);
        setTimeout(() => setInactiveMonthsSaved(false), 2000);
      }
    } finally {
      setSavingInactiveMonths(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Sub-abas organizadas de Config */}
      {/* Botão Changelog / Novidades da Versão */}
      <button
        type="button"
        onClick={() => setChangelogOpen(true)}
        className="w-full rounded-2xl border border-orange-500/35 bg-orange-500/10 px-4 py-3 flex items-center justify-between gap-3 hover:bg-orange-500/15 transition cursor-pointer"
      >
        <div className="flex items-center gap-2.5 text-left">
          <div className="w-8 h-8 rounded-xl bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-white">
              Changelog — Novidades e Correções
            </p>
            <p className="text-[11px] text-zinc-400">
              Veja todas as melhorias lançadas por versão
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-orange-500 text-zinc-950 shrink-0">
          v{APP_VERSION}
        </span>
      </button>

      <ChangelogModal
        open={changelogOpen}
        onClose={() => setChangelogOpen(false)}
      />

      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border border-zinc-800 bg-zinc-950">
        {(
          [
            ["access", "Ajustes", ShieldCheck],
            ["hours", "Horários", Clock],
            ["catalog", "Catálogo", Scissors],
            ["gallery", "Fotos", ImageIcon],
            ...(isDevAnalyticsUser
              ? ([["usage", "Uso", Activity]] as const)
              : []),
            ["backup", "Backups", HardDrive],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer ${
              subTab === key
                ? "bg-orange-500 text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {subTab === "hours" ? (
        <AdminHoursTab getAuthHeaders={getAuthHeaders} />
      ) : subTab === "catalog" ? (
        <AdminCatalogTab getAuthHeaders={getAuthHeaders} />
      ) : subTab === "gallery" ? (
        <AdminGalleryTab getAuthHeaders={getAuthHeaders} />
      ) : subTab === "usage" && isDevAnalyticsUser ? (
        <AdminUsageTab getAuthHeaders={getAuthHeaders} />
      ) : loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        </div>
      ) : subTab === "backup" ? (
        <div className="space-y-4 animate-fade-in-up">
          {/* Backup Local (.json) Exportar & Importar */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-white">
                Backup Local no Dispositivo (.json)
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Salve uma cópia completa — incluindo agendamentos (com flag Pago), clientes, serviços, barbeiros, horários, WhatsApp, mensagens automáticas, e-mails liberados e fotos — no seu aparelho ou restaure a qualquer momento.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 px-4 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 transition cursor-pointer"
              >
                {exporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Exportar Backup (.json)
              </button>

              <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 py-3 px-4 text-xs font-bold text-zinc-100 hover:border-orange-500/60 transition cursor-pointer">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportJsonFile}
                  className="hidden"
                />
                {importing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-orange-400" />
                ) : (
                  <Upload className="w-4 h-4 text-orange-400" />
                )}
                {importing ? "Restaurando..." : "Importar Backup (.json)"}
              </label>
            </div>
          </div>

          {/* Backup na Conta Google (Google Drive) */}
          <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-zinc-950 to-zinc-950 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                Backup no Google Drive (Conta Google)
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Envia o arquivo completo para a pasta{" "}
              <strong className="text-zinc-200">Lorak Barbearia Backups</strong>{" "}
              diretamente no Google Drive da sua conta conectada.
            </p>

            {lastDriveBackupAt && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs text-zinc-300 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-emerald-400 font-semibold">
                    Último envio ao Drive:{" "}
                    {new Date(lastDriveBackupAt).toLocaleString("pt-BR", {
                      timeZone: "America/Fortaleza",
                    })}
                  </p>
                  {lastDriveBackupEmail && (
                    <p className="text-[11px] text-zinc-400 truncate">
                      Conta: {lastDriveBackupEmail}
                    </p>
                  )}
                </div>
                {lastDriveBackupUrl && (
                  <a
                    href={lastDriveBackupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-400 hover:underline shrink-0"
                  >
                    Abrir
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={driveUploading}
              onClick={handleBackupToGoogleDrive}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 px-4 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
            >
              {driveUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Cloud className="w-4 h-4" />
              )}
              {driveUploading
                ? "Enviando ao Google Drive..."
                : "Salvar Backup no meu Google Drive"}
            </button>
          </div>

          {backupFeedback && (
            <div
              className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                backupFeedback.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-300"
                  : "bg-red-500/10 border-red-500/35 text-red-300"
              }`}
            >
              {backupFeedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{backupFeedback.text}</span>
            </div>
          )}

          {/* Backups Diários Automáticos (Vercel Cron -> Firebase da conta Google) */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Backups Diários Automáticos (03:00)
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                Ativo
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Todos os dias às 03:00 (Fortaleza), um snapshot automático é salvo na nuvem Firebase da sua conta Google (retendo os últimos 30 dias).
            </p>

            {snapshots.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-3">
                O primeiro backup automático será gravado na próxima madrugada (ou ao salvar no Google Drive acima).
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {snapshots.map((sn) => (
                  <div
                    key={sn.id}
                    className="rounded-lg bg-zinc-900/70 px-3 py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-white">
                      {sn.id.split("-").reverse().join("/")}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {sn.appointmentsCount} agend. • {sn.customersCount} clientes
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          {/* WhatsApp da Barbearia */}
          <form
            onSubmit={handleSaveWhatsapp}
            className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3"
          >
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#25D366]" />
              <h3 className="text-sm font-bold text-white">
                WhatsApp da Barbearia
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Número aberto automaticamente quando o cliente clica em{" "}
              <strong>Solicitar no WhatsApp</strong> no site.
            </p>

            <div className="flex gap-2">
              <input
                type="tel"
                inputMode="tel"
                placeholder="(85) 99999-9999"
                value={whatsappInput}
                onChange={(e) => setWhatsappInput(formatPhoneInput(e.target.value))}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingWa}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 cursor-pointer"
              >
                {waSaved ? (
                  <>
                    <Check className="w-4 h-4" />
                    Salvo!
                  </>
                ) : savingWa ? (
                  "Salvando..."
                ) : (
                  "Salvar"
                )}
              </button>
            </div>
          </form>

          {/* Tempo do Alerta de Clientes Inativos */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">
                  Alerta de Clientes Inativos
                </h3>
              </div>
              {savingInactiveMonths ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : inactiveMonthsSaved ? (
                <span className="text-[11px] font-bold text-emerald-400 inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Salvo!
                </span>
              ) : null}
            </div>
            <p className="text-xs text-zinc-400">
              Defina após quantos meses sem cortar um cliente aparece no alerta de inativos na aba Clientes.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 2, 3, 6].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSaveInactiveMonths(m)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    inactiveAlertMonths === m
                      ? "bg-orange-500 text-zinc-950 border-orange-500"
                      : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-orange-500/50"
                  }`}
                >
                  {m} {m === 1 ? "mês" : "meses"}
                </button>
              ))}
            </div>
          </div>

          {/* Mensagens Automáticas com Macros */}
          <form
            onSubmit={handleSaveTemplates}
            className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-orange-400" />
                <h3 className="text-sm font-bold text-white">
                  Mensagens Automáticas (Macros)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTemplates({ ...DEFAULT_MESSAGE_TEMPLATES })}
                className="text-[11px] text-zinc-400 hover:text-orange-400 cursor-pointer"
              >
                Restaurar padrão
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Personalize as mensagens enviadas no WhatsApp. Toque em uma macro abaixo para inserir automaticamente no campo selecionado.
            </p>

            {/* Chips de Macros clicáveis */}
            <div className="flex flex-wrap gap-1.5">
              {AVAILABLE_MACROS.map((m) => (
                <button
                  key={m.token}
                  type="button"
                  onClick={() => insertMacro(m.token)}
                  title={m.label}
                  className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 hover:border-orange-500/60 text-[11px] font-mono text-orange-300 cursor-pointer transition"
                >
                  {m.token}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-amber-300">
                  Cliente que parou de ir (preocupação / retorno)
                </label>
                <textarea
                  rows={3}
                  value={templates.inactiveClient}
                  onFocus={() => setActiveTemplateField("inactiveClient")}
                  onChange={(e) =>
                    setTemplates({ ...templates, inactiveClient: e.target.value })
                  }
                  className={`w-full rounded-xl border bg-zinc-900 p-2.5 text-xs text-white focus:outline-none ${
                    activeTemplateField === "inactiveClient"
                      ? "border-orange-500"
                      : "border-zinc-800"
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-emerald-300">
                  Cliente mais fiel (parabenizar / presentear)
                </label>
                <textarea
                  rows={3}
                  value={templates.loyalClient}
                  onFocus={() => setActiveTemplateField("loyalClient")}
                  onChange={(e) =>
                    setTemplates({ ...templates, loyalClient: e.target.value })
                  }
                  className={`w-full rounded-xl border bg-zinc-900 p-2.5 text-xs text-white focus:outline-none ${
                    activeTemplateField === "loyalClient"
                      ? "border-orange-500"
                      : "border-zinc-800"
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-200">
                  Confirmação de agendamento (Agenda)
                </label>
                <textarea
                  rows={2}
                  value={templates.appointmentConfirm}
                  onFocus={() => setActiveTemplateField("appointmentConfirm")}
                  onChange={(e) =>
                    setTemplates({
                      ...templates,
                      appointmentConfirm: e.target.value,
                    })
                  }
                  className={`w-full rounded-xl border bg-zinc-900 p-2.5 text-xs text-white focus:outline-none ${
                    activeTemplateField === "appointmentConfirm"
                      ? "border-orange-500"
                      : "border-zinc-800"
                  }`}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-300">
                  🎂 Aniversariante do Dia (Parabéns automático)
                </label>
                <textarea
                  rows={2}
                  value={templates.birthdayClient}
                  onFocus={() => setActiveTemplateField("birthdayClient")}
                  onChange={(e) =>
                    setTemplates({
                      ...templates,
                      birthdayClient: e.target.value,
                    })
                  }
                  className={`w-full rounded-xl border bg-zinc-900 p-2.5 text-xs text-white focus:outline-none ${
                    activeTemplateField === "birthdayClient"
                      ? "border-orange-500"
                      : "border-zinc-800"
                  }`}
                />
              </div>
            </div>

            {/* Pré-visualização ao vivo da macro selecionada */}
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Pré-visualização (exemplo)
              </p>
              <p className="text-xs text-zinc-200 leading-relaxed">
                {renderMessageTemplate(templates[activeTemplateField], {
                  clientName: "Marcos Silva",
                  clientPhone: "(85) 99999-9999",
                  clientCuts: 8,
                  clientDaysAway: 65,
                  clientLastVisit: "14/10/2026",
                  appointmentService: "Corte Clássico / Fade",
                  appointmentDate: "21/12/2026",
                  appointmentTime: "14:00",
                  appointmentBarber: "Karol",
                })}
              </p>
            </div>

            <button
              type="submit"
              disabled={savingTemplates}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 cursor-pointer"
            >
              {templatesSaved ? (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  Mensagens salvas!
                </>
              ) : savingTemplates ? (
                "Salvando..."
              ) : (
                "Salvar Mensagens Automáticas"
              )}
            </button>
          </form>

          {/* Métodos de Pagamento & Taxas (%) */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">
                Métodos de Pagamento &amp; Taxas (%)
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Cadastre as formas de pagamento e suas taxas exatas (ex.: <strong>0,37</strong>% ou <strong>3,99</strong>%) para calcular automaticamente o lucro bruto e líquido no Dashboard.
            </p>

            <form
              onSubmit={handleAddPaymentMethod}
              className="grid grid-cols-12 gap-2"
            >
              <input
                type="text"
                required
                placeholder="Ex: Crédito, Pix..."
                value={newPmName}
                onChange={(e) => setNewPmName(e.target.value)}
                className="col-span-6 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
              />
              <input
                type="text"
                inputMode="decimal"
                placeholder="Taxa % (0,37)"
                value={newPmFee}
                onChange={(e) => setNewPmFee(e.target.value)}
                className="col-span-3 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingPm}
                className="col-span-3 inline-flex items-center justify-center gap-1 rounded-xl bg-orange-500 px-2 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            <div className="space-y-2">
              {paymentMethods.map((pm, idx) => (
                <div
                  key={pm.id}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {pm.name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Taxa:{" "}
                      <span className="text-orange-400 font-semibold">
                        {pm.feePercent.toString().replace(".", ",")}%
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingPm}
                    onClick={() =>
                      savePaymentMethodsList(
                        paymentMethods.filter((_, i) => i !== idx)
                      )
                    }
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                    aria-label={`Remover ${pm.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Liberação de Login */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-white">
                Liberação de Login (/admin)
              </h3>
            </div>
            <p className="text-xs text-zinc-400">
              Apenas contas Google listadas abaixo podem acessar este painel.
            </p>

            <form onSubmit={handleAddEmail} className="flex gap-2">
              <input
                type="email"
                required
                placeholder="novo.email@gmail.com"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={savingAccess}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 cursor-pointer"
              >
                <MailPlus className="w-4 h-4" />
                Liberar
              </button>
            </form>

            {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}

            <div className="space-y-2">
              {emails.map((email) => {
                const isOwner = ownerEmails.includes(email);
                return (
                  <div
                    key={email}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">
                        {email}
                      </p>
                      {isOwner && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
                          Administrador Principal
                        </span>
                      )}
                    </div>
                    {!isOwner && (
                      <button
                        type="button"
                        disabled={savingAccess}
                        onClick={() =>
                          saveEmails(emails.filter((e) => e !== email))
                        }
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 cursor-pointer"
                        aria-label={`Remover ${email}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
