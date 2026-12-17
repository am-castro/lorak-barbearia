"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Loader2,
  MailPlus,
  MessageCircle,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { formatPhoneInput, normalizePhone } from "@/lib/phone";

interface AdminAccessTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

export function AdminAccessTab({ getAuthHeaders }: AdminAccessTabProps) {
  const [emails, setEmails] = useState<string[]>([]);
  const [ownerEmails, setOwnerEmails] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [whatsappInput, setWhatsappInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingAccess, setSavingAccess] = useState(false);
  const [savingWa, setSavingWa] = useState(false);
  const [waSaved, setWaSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const [accessRes, settingsRes] = await Promise.all([
        fetch("/api/admin/access", { headers, cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (accessRes.ok) {
        const data = await accessRes.json();
        setEmails(Array.isArray(data.emails) ? data.emails : []);
        setOwnerEmails(Array.isArray(data.ownerEmails) ? data.ownerEmails : []);
      }
      if (settingsRes.ok) {
        const sData = await settingsRes.json();
        if (sData?.settings?.whatsappPhone) {
          setWhatsappInput(formatPhoneInput(sData.settings.whatsappPhone));
        }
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

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Configuração do WhatsApp da Barbearia */}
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
          Número que será aberto automaticamente quando o cliente clicar em{" "}
          <strong>Solicitar no WhatsApp</strong> na página de agendamento.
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

      {/* Liberação de Login (E-mails autorizados) */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-orange-400" />
          <h3 className="text-sm font-bold text-white">
            Liberação de Login (/admin)
          </h3>
        </div>
        <p className="text-xs text-zinc-400">
          Apenas contas Google listadas abaixo podem acessar este painel e modificar agenda, serviços, fotos ou horários.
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
  );
}
