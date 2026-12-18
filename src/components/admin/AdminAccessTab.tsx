"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  ExternalLink,
  HardDrive,
  Loader2,
  MailPlus,
  MessageCircle,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import type { DailyCloudBackupSummary } from "@/lib/backup-store";
import { createGoogleDriveProvider, getClientAuth } from "@/lib/firebase-client";
import { formatPhoneInput, normalizePhone } from "@/lib/phone";
import { getFortalezaNow } from "@/lib/schedule";
import { AdminHoursTab } from "@/components/admin/AdminHoursTab";

interface AdminAccessTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

type ConfigSubTab = "hours" | "backup" | "access";

export function AdminAccessTab({ getAuthHeaders }: AdminAccessTabProps) {
  const [subTab, setSubTab] = useState<ConfigSubTab>("backup");

  const [emails, setEmails] = useState<string[]>([]);
  const [ownerEmails, setOwnerEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [whatsappInput, setWhatsappInput] = useState("");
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
        setLastDriveBackupAt(s?.lastDriveBackupAt ?? "");
        setLastDriveBackupEmail(s?.lastDriveBackupEmail ?? "");
        setLastDriveBackupUrl(s?.lastDriveBackupUrl ?? "");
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

  return (
    <div className="space-y-4">
      {/* Sub-abas organizadas de Config */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border border-zinc-800 bg-zinc-950">
        {(
          [
            ["backup", "Backups", HardDrive],
            ["hours", "Horários", Clock],
            ["access", "Acessos", ShieldCheck],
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
              Salve uma cópia completa (agendamentos, clientes, serviços, barbeiros, horários e fotos) no seu aparelho ou restaure a qualquer momento.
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
