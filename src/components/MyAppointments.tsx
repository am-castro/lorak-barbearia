"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Clock,
  Loader2,
  Phone,
  Scissors,
  Search,
  Trash2,
  User,
} from "lucide-react";
import { formatPriceBRL } from "@/config/barbershop";
import type { AppointmentRecord } from "@/lib/appointments-store";
import {
  formatPhoneDisplay,
  formatPhoneInput,
  isValidBrazilianPhone,
  normalizePhone,
} from "@/lib/phone";
import { formatDateBR, isAppointmentInPast } from "@/lib/schedule";
import { CalendarButtons } from "@/components/CalendarButtons";

const PHONE_STORAGE_KEY = "lorak_customer_phone";

interface MyAppointmentsProps {
  initialPhone?: string;
}

export function MyAppointments({ initialPhone }: MyAppointmentsProps) {
  const [phoneInput, setPhoneInput] = useState<string>(
    initialPhone ? formatPhoneInput(initialPhone) : ""
  );
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const searchByPhone = useCallback(async (rawPhone: string) => {
    setErrorMsg("");
    const normalized = normalizePhone(rawPhone);
    if (!isValidBrazilianPhone(normalized)) {
      setErrorMsg("Digite um número de telefone válido com DDD.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/appointments?phone=${encodeURIComponent(normalized)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao consultar agendamentos.");
      }

      try {
        localStorage.setItem(PHONE_STORAGE_KEY, normalized);
      } catch {
        // ignore
      }

      setAppointments(Array.isArray(data.appointments) ? data.appointments : []);
      setHasSearched(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao buscar agendamentos."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialPhone) {
      setPhoneInput(formatPhoneInput(initialPhone));
      searchByPhone(initialPhone);
      return;
    }
    try {
      const saved = localStorage.getItem(PHONE_STORAGE_KEY);
      if (saved && isValidBrazilianPhone(saved)) {
        setPhoneInput(formatPhoneInput(saved));
        searchByPhone(saved);
      }
    } catch {
      // ignore
    }
  }, [initialPhone, searchByPhone]);

  async function handleCancel(id: string) {
    setCancellingId(id);
    setErrorMsg("");
    try {
      const normalized = normalizePhone(phoneInput);
      const res = await fetch(`/api/appointments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: normalized }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível cancelar o agendamento.");
      }

      setAppointments((prev) =>
        prev.map((item) => (item.id === id ? data.appointment : item))
      );
      setConfirmCancelId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao cancelar agendamento."
      );
    } finally {
      setCancellingId(null);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    searchByPhone(phoneInput);
  }

  const upcoming = appointments.filter(
    (a) =>
      (a.status === "confirmed" || a.status === "pending") &&
      !isAppointmentInPast(a.date, a.endTime)
  );
  const pastOrCancelled = appointments.filter(
    (a) =>
      (a.status !== "confirmed" && a.status !== "pending") ||
      isAppointmentInPast(a.date, a.endTime)
  );

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl uppercase tracking-wide text-white">
            Consultar meus agendamentos
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Digite seu número de telefone com DDD para ver seus horários reservados, adicionar à agenda ou cancelar.
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              inputMode="tel"
              placeholder="(85) 99999-9999"
              value={phoneInput}
              onChange={(e) => setPhoneInput(formatPhoneInput(e.target.value))}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-60 transition cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            Buscar
          </button>
        </form>

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {hasSearched && !loading && appointments.length === 0 && (
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/70 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-zinc-200">
            Nenhum agendamento encontrado para{" "}
            <span className="text-orange-400">{formatPhoneDisplay(phoneInput)}</span>.
          </p>
          <p className="text-xs text-zinc-500">
            Verifique se o número digitado está correto ou faça um novo agendamento na aba ao lado.
          </p>
        </div>
      )}

      {upcoming.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-orange-400 px-1">
            Próximos horários ({upcoming.length})
          </h3>
          {upcoming.map((appt) => (
            <div
              key={appt.id}
              className="rounded-2xl border border-zinc-800 bg-zinc-950/90 p-5 space-y-4 shadow-lg shadow-black/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {appt.status === "pending" ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/35">
                        Aguardando aprovação
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Aprovado
                      </span>
                    )}
                    <span className="text-xs text-zinc-500">
                      {formatPriceBRL(appt.priceCents)}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                    <Scissors className="w-4 h-4 text-orange-500" />
                    {appt.serviceName}
                  </h4>
                </div>

                {confirmCancelId === appt.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={cancellingId === appt.id}
                      onClick={() => handleCancel(appt.id)}
                      className="rounded-lg bg-red-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-400 transition cursor-pointer"
                    >
                      {cancellingId === appt.id ? "Cancelando..." : "Confirmar cancelamento"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelId(null)}
                      className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white cursor-pointer"
                    >
                      Voltar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelId(appt.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:border-red-500/50 hover:text-red-400 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Cancelar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-zinc-300 bg-zinc-900/60 rounded-xl p-3 border border-zinc-800/70">
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span>{formatDateBR(appt.date)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span className="font-semibold text-white">
                    {appt.startTime} às {appt.endTime}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span>{appt.barberName}</span>
                </div>
              </div>

              {appt.notes && (
                <p className="text-xs text-zinc-400 italic">
                  Obs: {appt.notes}
                </p>
              )}

              <CalendarButtons appointment={appt} compact />
            </div>
          ))}
        </div>
      )}

      {pastOrCancelled.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 px-1">
            Histórico ({pastOrCancelled.length})
          </h3>
          {pastOrCancelled.map((appt) => {
            const isCancelled = appt.status === "cancelled";
            const isRejected = appt.status === "rejected";
            return (
              <div
                key={appt.id}
                className="rounded-xl border border-zinc-800/60 bg-zinc-950/50 p-4 opacity-80 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-300">
                    {appt.serviceName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                      isCancelled || isRejected
                        ? "bg-red-500/10 text-red-400 border-red-500/20"
                        : "bg-zinc-800 text-zinc-400 border-zinc-700"
                    }`}
                  >
                    {isRejected
                      ? "Não aprovado"
                      : isCancelled
                        ? "Cancelado"
                        : "Concluído"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
                  <span>{formatDateBR(appt.date)}</span>
                  <span>
                    {appt.startTime} - {appt.endTime}
                  </span>
                  <span>Profissional: {appt.barberName}</span>
                </div>
                {appt.rejectionReason && (
                  <p className="text-xs text-red-300/90">
                    Motivo: {appt.rejectionReason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
