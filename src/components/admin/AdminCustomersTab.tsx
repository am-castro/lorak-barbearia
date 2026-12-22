"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  Cake,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gift,
  List,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { formatPriceBRL } from "@/config/barbershop";
import type { AppointmentRecord } from "@/lib/appointments-store";
import type { CustomerRecord } from "@/lib/customers-store";
import {
  DEFAULT_MESSAGE_TEMPLATES,
  renderMessageTemplate,
  type MessageTemplatesConfig,
} from "@/lib/message-templates";
import { formatPhoneDisplay, formatPhoneInput } from "@/lib/phone";
import { getFortalezaNow } from "@/lib/schedule";
import { PaginationBar } from "@/components/admin/PaginationBar";

interface AdminCustomersTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

interface UnifiedClient {
  phone: string;
  name: string;
  notes: string;
  birthDate?: string;
  isRegistered: boolean;
  totalCuts: number;
  totalSpentCents: number;
  lastVisitDate: string | null; // "YYYY-MM-DD"
  daysSinceLastVisit: number | null;
  history: AppointmentRecord[];
}

const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function formatBirthDayMonth(iso?: string): string | null {
  if (!iso || iso.length < 10) return null;
  const [, m, d] = iso.split("-");
  if (!m || !d) return null;
  return `${d}/${m}`;
}

function isBirthdayToday(birthDate: string | undefined, todayIso: string): boolean {
  if (!birthDate || birthDate.length < 10 || todayIso.length < 10) return false;
  return birthDate.slice(5, 10) === todayIso.slice(5, 10);
}

function getMonthCalendarCells(year: number, monthIndex: number): Array<number | null> {
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function formatDateBRShort(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function diffDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00Z`).getTime();
  const b = new Date(`${toIso}T12:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / (1000 * 60 * 60 * 24)));
}

export function AdminCustomersTab({ getAuthHeaders }: AdminCustomersTabProps) {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [inactiveMonths, setInactiveMonths] = useState<number>(2);
  const [templates, setTemplates] = useState<MessageTemplatesConfig>({
    ...DEFAULT_MESSAGE_TEMPLATES,
  });
  const [loading, setLoading] = useState(true);
  const [savingMonths, setSavingMonths] = useState(false);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "inactive" | "loyal" | "unregistered">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [expandedPhone, setExpandedPhone] = useState<string | null>(null);

  const [modal, setModal] = useState<{
    phone: string;
    name: string;
    notes: string;
    birthDate: string;
    isEdit: boolean;
  } | null>(null);
  const [savingModal, setSavingModal] = useState(false);

  const todayIso = useMemo(() => getFortalezaNow().dateStr, []);
  const [viewMode, setViewMode] = useState<"list" | "birthdays">("list");
  const [calYear, setCalYear] = useState<number>(() => Number(todayIso.slice(0, 4)) || 2026);
  const [calMonth, setCalMonth] = useState<number>(() => Math.max(0, (Number(todayIso.slice(5, 7)) || 1) - 1));
  const [selectedCalDay, setSelectedCalDay] = useState<number | null>(() => Number(todayIso.slice(8, 10)) || null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const [custRes, apptRes, setRes] = await Promise.all([
        fetch("/api/admin/customers", { headers, cache: "no-store" }),
        fetch("/api/admin/appointments", { headers, cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (custRes.ok) {
        const c = await custRes.json();
        setCustomers(Array.isArray(c.customers) ? c.customers : []);
      }
      if (apptRes.ok) {
        const a = await apptRes.json();
        setAppointments(Array.isArray(a.appointments) ? a.appointments : []);
      }
      if (setRes.ok) {
        const s = await setRes.json();
        if (typeof s?.settings?.inactiveAlertMonths === "number") {
          setInactiveMonths(s.settings.inactiveAlertMonths);
        }
        if (s?.settings?.messageTemplates) {
          setTemplates({
            ...DEFAULT_MESSAGE_TEMPLATES,
            ...s.settings.messageTemplates,
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleChangeInactiveMonths(months: number) {
    setInactiveMonths(months);
    setSavingMonths(true);
    try {
      const headers = await getAuthHeaders();
      await fetch("/api/settings", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ inactiveAlertMonths: months }),
      });
    } finally {
      setSavingMonths(false);
    }
  }

  // Unifica clientes cadastrados + clientes que têm agendamentos
  const unifiedClients = useMemo<UnifiedClient[]>(() => {
    const map = new Map<string, UnifiedClient>();

    for (const c of customers) {
      map.set(c.phone, {
        phone: c.phone,
        name: c.name,
        notes: c.notes,
        birthDate: c.birthDate,
        isRegistered: true,
        totalCuts: 0,
        totalSpentCents: 0,
        lastVisitDate: null,
        daysSinceLastVisit: null,
        history: [],
      });
    }

    for (const a of appointments) {
      if (a.status !== "confirmed") continue;
      const existing = map.get(a.phone) ?? {
        phone: a.phone,
        name: a.customerName || "Cliente",
        notes: "",
        isRegistered: false,
        totalCuts: 0,
        totalSpentCents: 0,
        lastVisitDate: null,
        daysSinceLastVisit: null,
        history: [],
      };
      existing.totalCuts += 1;
      existing.totalSpentCents += a.priceCents || 0;
      existing.history.push(a);
      if (!existing.lastVisitDate || a.date > existing.lastVisitDate) {
        existing.lastVisitDate = a.date;
      }
      map.set(a.phone, existing);
    }

    const list = Array.from(map.values()).map((c) => {
      c.history.sort((a, b) =>
        `${b.date}T${b.startTime}`.localeCompare(`${a.date}T${a.startTime}`)
      );
      if (c.lastVisitDate && c.lastVisitDate <= todayIso) {
        c.daysSinceLastVisit = diffDays(c.lastVisitDate, todayIso);
      } else if (c.lastVisitDate) {
        c.daysSinceLastVisit = 0;
      }
      return c;
    });

    return list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [customers, appointments, todayIso]);

  const thresholdDays = inactiveMonths * 30;

  const inactiveClients = useMemo(
    () =>
      unifiedClients
        .filter(
          (c) =>
            c.daysSinceLastVisit !== null &&
            c.daysSinceLastVisit >= thresholdDays
        )
        .sort(
          (a, b) =>
            (b.daysSinceLastVisit ?? 0) - (a.daysSinceLastVisit ?? 0)
        ),
    [unifiedClients, thresholdDays]
  );

  const filtered = useMemo(() => {
    let base = unifiedClients;
    if (filter === "inactive") {
      base = inactiveClients;
    } else if (filter === "loyal") {
      base = [...unifiedClients]
        .filter((c) => c.totalCuts > 0)
        .sort((a, b) => b.totalCuts - a.totalCuts);
    } else if (filter === "unregistered") {
      base = unifiedClients.filter((c) => !c.isRegistered);
    }

    const q = search.trim().toLowerCase();
    if (!q) return base;
    const qDigits = q.replace(/\D/g, "");
    return base.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (qDigits.length > 0 && c.phone.includes(qDigits))
    );
  }, [unifiedClients, inactiveClients, filter, search]);

  useEffect(() => {
    setPage(1);
  }, [filter, search, pageSize]);

  const paginated = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const topLoyalClients = useMemo(
    () =>
      [...unifiedClients]
        .filter((c) => c.totalCuts > 0)
        .sort((a, b) => {
          if (b.totalCuts !== a.totalCuts) return b.totalCuts - a.totalCuts;
          return b.totalSpentCents - a.totalSpentCents;
        })
        .slice(0, 5),
    [unifiedClients]
  );

  const todayBirthdayClients = useMemo(
    () => unifiedClients.filter((c) => isBirthdayToday(c.birthDate, todayIso)),
    [unifiedClients, todayIso]
  );

  const monthBirthdaysByDay = useMemo(() => {
    const map = new Map<number, UnifiedClient[]>();
    const targetMonth = String(calMonth + 1).padStart(2, "0");
    for (const c of unifiedClients) {
      if (!c.birthDate || c.birthDate.length < 10) continue;
      if (c.birthDate.slice(5, 7) !== targetMonth) continue;
      const dayNum = Number(c.birthDate.slice(8, 10));
      if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) continue;
      const list = map.get(dayNum) ?? [];
      list.push(c);
      map.set(dayNum, list);
    }
    return map;
  }, [unifiedClients, calMonth]);

  const monthBirthdayClients = useMemo(() => {
    const entries: Array<{ day: number; client: UnifiedClient }> = [];
    for (const [day, list] of monthBirthdaysByDay.entries()) {
      for (const client of list) {
        entries.push({ day, client });
      }
    }
    return entries.sort((a, b) => a.day - b.day || a.client.name.localeCompare(b.client.name, "pt-BR"));
  }, [monthBirthdaysByDay]);

  const calendarCells = useMemo(
    () => getMonthCalendarCells(calYear, calMonth),
    [calYear, calMonth]
  );

  const selectedDayBirthdays = useMemo(
    () => (selectedCalDay ? monthBirthdaysByDay.get(selectedCalDay) ?? [] : []),
    [selectedCalDay, monthBirthdaysByDay]
  );

  function goPrevMonth() {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
    setSelectedCalDay(null);
  }

  function goNextMonth() {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
    setSelectedCalDay(null);
  }

  function goTodayMonth() {
    setCalYear(Number(todayIso.slice(0, 4)) || 2026);
    setCalMonth(Math.max(0, (Number(todayIso.slice(5, 7)) || 1) - 1));
    setSelectedCalDay(Number(todayIso.slice(8, 10)) || null);
  }

  function buildBirthdayWaUrl(c: UnifiedClient): string {
    const msg = renderMessageTemplate(templates.birthdayClient, {
      clientName: c.name,
      clientPhone: formatPhoneDisplay(c.phone),
      clientCuts: c.totalCuts,
    });
    return `https://wa.me/55${c.phone}?text=${encodeURIComponent(msg)}`;
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    if (!modal) return;
    setSavingModal(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: modal.phone,
          name: modal.name,
          notes: modal.notes,
          birthDate: modal.birthDate || "",
        }),
      });
      if (res.ok) {
        setModal(null);
        await load();
      }
    } finally {
      setSavingModal(false);
    }
  }

  async function handleDeleteCustomer(phone: string, name: string) {
    if (!confirm(`Remover "${name}" da base de clientes cadastrados?`)) return;
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/admin/customers?phone=${encodeURIComponent(phone)}`,
      { method: "DELETE", headers }
    );
    if (res.ok) load();
  }

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Alerta de Aniversariantes de Hoje */}
      {todayBirthdayClients.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-2.5 animate-fade-in-up">
          <div className="flex items-center gap-2.5">
            <Cake className="w-4 h-4 text-orange-400 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Aniversariante(s) de Hoje ({todayBirthdayClients.length})
              </h2>
              <p className="text-xs text-zinc-500">
                Envie uma mensagem automática de parabéns no WhatsApp.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {todayBirthdayClients.map((c) => (
              <div
                key={c.phone}
                className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {c.name}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {formatPhoneDisplay(c.phone)} • {c.totalCuts}{" "}
                    {c.totalCuts === 1 ? "corte" : "cortes"}
                  </p>
                </div>
                <a
                  href={buildBirthdayWaUrl(c)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500/50 shrink-0 transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Parabéns
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Resumo compacto: Clientes Mais Frequentes + Status de Inativos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {topLoyalClients.length > 0 && (
          <section className="lg:col-span-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-2.5 animate-fade-in-up">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-orange-400 shrink-0" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                  Clientes Mais Frequentes
                </h2>
              </div>
              <span className="text-[11px] text-zinc-500">Top {topLoyalClients.length}</span>
            </div>
            <div className="space-y-1.5">
              {topLoyalClients.slice(0, 3).map((c, idx) => {
                const loyalMsg = renderMessageTemplate(templates.loyalClient, {
                  clientName: c.name,
                  clientPhone: formatPhoneDisplay(c.phone),
                  clientCuts: c.totalCuts,
                  clientLastVisit: c.lastVisitDate
                    ? formatDateBRShort(c.lastVisitDate)
                    : undefined,
                });
                return (
                  <div
                    key={c.phone}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] font-bold text-orange-400 flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {c.name}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {c.totalCuts} {c.totalCuts === 1 ? "corte" : "cortes"} •{" "}
                          {formatPriceBRL(c.totalSpentCents)}
                        </p>
                      </div>
                    </div>
                    {idx === 0 && (
                      <a
                        href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(loyalMsg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:border-orange-500/50 hover:text-orange-400 transition shrink-0"
                        title="Parabenizar cliente mais fiel no WhatsApp"
                      >
                        <Gift className="w-3 h-3 text-orange-400" />
                        Fidelidade
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className={topLoyalClients.length > 0 ? "lg:col-span-6" : "lg:col-span-12"}>
          {inactiveClients.length === 0 ? (
            <div className="h-full rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3.5 flex items-center justify-between gap-2 text-xs text-zinc-300 animate-fade-in-up">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                Todos os clientes estão ativos
              </span>
              <span className="text-[11px] text-zinc-500 shrink-0">
                Alerta: {inactiveMonths} {inactiveMonths === 1 ? "mês" : "meses"}
              </span>
            </div>
          ) : (
            <section className="h-full rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-2.5 animate-fade-in-up">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                      Clientes Inativos ({inactiveClients.length})
                    </h2>
                    <p className="text-[11px] text-zinc-500">
                      Sem cortar há {inactiveMonths}{" "}
                      {inactiveMonths === 1 ? "mês" : "meses"} ou mais.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {inactiveClients.slice(0, 6).map((c) => {
                  const waMsg = renderMessageTemplate(templates.inactiveClient, {
                    clientName: c.name,
                    clientPhone: formatPhoneDisplay(c.phone),
                    clientCuts: c.totalCuts,
                    clientDaysAway: c.daysSinceLastVisit,
                    clientLastVisit: c.lastVisitDate
                      ? formatDateBRShort(c.lastVisitDate)
                      : undefined,
                  });
                  return (
                    <div
                      key={c.phone}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {c.name}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          Há {c.daysSinceLastVisit} dias •{" "}
                          {c.totalCuts} {c.totalCuts === 1 ? "corte" : "cortes"}
                        </p>
                      </div>
                      <a
                        href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(waMsg)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500/50 shrink-0 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Chamar
                      </a>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Ações + Busca */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            setModal({
              phone: "",
              name: "",
              notes: "",
              birthDate: "",
              isEdit: false,
            })
          }
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-2.5 px-4 text-xs font-bold text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Novo Cliente
        </button>
        <button
          type="button"
          onClick={() =>
            setViewMode(viewMode === "birthdays" ? "list" : "birthdays")
          }
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition cursor-pointer ${
            viewMode === "birthdays"
              ? "border-orange-500 bg-orange-500/15 text-orange-400"
              : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white"
          }`}
        >
          {viewMode === "birthdays" ? (
            <>
              <List className="w-3.5 h-3.5" />
              Ver Lista
            </>
          ) : (
            <>
              <Cake className="w-3.5 h-3.5 text-orange-400" />
              Aniversários
            </>
          )}
        </button>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs text-zinc-300 hover:border-orange-500/50 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar
        </button>
      </div>

      {viewMode === "birthdays" ? (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 sm:p-5 space-y-4 animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cake className="w-4 h-4 text-orange-400" />
              <div>
                <h3 className="text-sm font-bold text-white">
                  Calendário de Aniversários
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {monthBirthdayClients.length} aniversariante(s) em{" "}
                  {MONTH_NAMES_PT[calMonth]}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer"
                title="Mês anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold text-white min-w-[120px] text-center">
                {MONTH_NAMES_PT[calMonth]} {calYear}
              </span>
              <button
                type="button"
                onClick={goNextMonth}
                className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white cursor-pointer"
                title="Próximo mês"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goTodayMonth}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-[11px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Hoje
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-1.5">
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAY_SHORT_PT.map((w) => (
                  <div
                    key={w}
                    className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 py-1"
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} className="h-12 sm:h-14" />;
                  }
                  const list = monthBirthdaysByDay.get(day) ?? [];
                  const hasBday = list.length > 0;
                  const isTodayCell =
                    calYear === Number(todayIso.slice(0, 4)) &&
                    calMonth === Number(todayIso.slice(5, 7)) - 1 &&
                    day === Number(todayIso.slice(8, 10));
                  const isSelected = selectedCalDay === day;

                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedCalDay(day)}
                      className={`h-12 sm:h-14 rounded-xl border p-1 flex flex-col items-center justify-between transition cursor-pointer ${
                        isSelected
                          ? "border-orange-500 bg-orange-500/15 text-white"
                          : hasBday
                            ? "border-orange-500/40 bg-zinc-900 text-zinc-100 hover:border-orange-500/70"
                            : isTodayCell
                              ? "border-zinc-600 bg-zinc-900 text-white"
                              : "border-zinc-800/70 bg-zinc-900/40 text-zinc-500 hover:border-zinc-700"
                      }`}
                    >
                      <span className="text-[11px] font-bold leading-none">
                        {day}
                      </span>
                      {hasBday ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/20 px-1.5 py-0.5 text-[9px] font-bold text-orange-300">
                          🎂 {list.length}
                        </span>
                      ) : isTodayCell ? (
                        <span className="text-[9px] font-semibold text-zinc-400">
                          Hoje
                        </span>
                      ) : (
                        <span className="h-3" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              {selectedCalDay !== null && selectedDayBirthdays.length > 0 && (
                <div className="rounded-xl border border-orange-500/35 bg-zinc-900/70 p-3 space-y-2">
                  <p className="text-xs font-bold text-orange-400">
                    Dia {String(selectedCalDay).padStart(2, "0")}/
                    {String(calMonth + 1).padStart(2, "0")} (
                    {selectedDayBirthdays.length})
                  </p>
                  <div className="space-y-1.5">
                    {selectedDayBirthdays.map((c) => (
                      <div
                        key={c.phone}
                        className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {c.name}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {formatPhoneDisplay(c.phone)}
                          </p>
                        </div>
                        <a
                          href={buildBirthdayWaUrl(c)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500/50 shrink-0 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Parabéns
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Todos de {MONTH_NAMES_PT[calMonth]} ({monthBirthdayClients.length})
                </p>
                {monthBirthdayClients.length === 0 ? (
                  <p className="text-xs text-zinc-500 rounded-xl border border-dashed border-zinc-800 p-4">
                    Nenhum cliente com aniversário cadastrado em{" "}
                    {MONTH_NAMES_PT[calMonth]}. Edite um cliente para informar a
                    data de aniversário.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                    {monthBirthdayClients.map(({ day, client: c }) => {
                      const isToday = isBirthdayToday(c.birthDate, todayIso);
                      return (
                        <div
                          key={`${day}-${c.phone}`}
                          className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                            isToday
                              ? "border-orange-500/45 bg-zinc-900"
                              : "border-zinc-800 bg-zinc-900/40"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              <span className="text-orange-400 mr-1.5">
                                {String(day).padStart(2, "0")}/
                                {String(calMonth + 1).padStart(2, "0")}
                              </span>
                              {c.name}
                              {isToday && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-orange-500 text-zinc-950 text-[9px] font-extrabold">
                                  HOJE
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {formatPhoneDisplay(c.phone)} • {c.totalCuts}{" "}
                              {c.totalCuts === 1 ? "corte" : "cortes"}
                            </p>
                          </div>
                          <a
                            href={buildBirthdayWaUrl(c)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-400 hover:border-emerald-500/50 shrink-0 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Parabéns
                          </a>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>

      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Buscar por nome ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
        />
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", `Todos (${unifiedClients.length})`],
            ["inactive", `Inativos (${inactiveClients.length})`],
            ["loyal", "Mais fiéis"],
            [
              "unregistered",
              `Sem cadastro (${unifiedClients.filter((c) => !c.isRegistered).length})`,
            ],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
              filter === val
                ? "bg-orange-500 text-zinc-950 border-orange-500"
                : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Lista de Clientes */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-500 space-y-2">
          <Users className="w-7 h-7 text-zinc-700 mx-auto" />
          <p>Nenhum cliente encontrado neste filtro.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {paginated.map((c) => {
            const isExpanded = expandedPhone === c.phone;
            const isInactive =
              c.daysSinceLastVisit !== null &&
              c.daysSinceLastVisit >= thresholdDays;

            return (
              <div
                key={c.phone}
                className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-3.5 space-y-2.5 transition hover:border-zinc-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPhone(isExpanded ? null : c.phone)
                    }
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white truncate">
                        {c.name}
                      </span>
                      {isBirthdayToday(c.birthDate, todayIso) ? (
                        <span className="px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-300 border border-orange-500/30 text-[10px] font-semibold">
                          🎂 Hoje
                        </span>
                      ) : formatBirthDayMonth(c.birthDate) ? (
                        <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[10px] font-medium">
                          🎂 {formatBirthDayMonth(c.birthDate)}
                        </span>
                      ) : null}
                      {isInactive && (
                        <span className="px-2 py-0.5 rounded-full bg-zinc-900 border border-amber-500/30 text-amber-400 text-[10px] font-semibold">
                          Inativo ({c.daysSinceLastVisit}d)
                        </span>
                      )}
                      {!c.isRegistered && (
                        <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 text-[10px] font-semibold">
                          Só no histórico
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {formatPhoneDisplay(c.phone)} •{" "}
                      <strong className="text-orange-400">
                        {c.totalCuts} {c.totalCuts === 1 ? "corte" : "cortes"}
                      </strong>
                      {c.totalSpentCents > 0 && (
                        <> • {formatPriceBRL(c.totalSpentCents)}</>
                      )}
                    </p>
                    {c.lastVisitDate && (
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Última visita: {formatDateBRShort(c.lastVisitDate)}
                      </p>
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {isBirthdayToday(c.birthDate, todayIso) && (
                      <a
                        href={buildBirthdayWaUrl(c)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg text-pink-400 hover:bg-pink-500/15"
                        title="Enviar Parabéns no WhatsApp"
                      >
                        <Cake className="w-4 h-4" />
                      </a>
                    )}
                    <a
                      href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(
                        `Olá ${c.name}! Aqui é da Lorak Barbearia 💈`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-emerald-400 hover:bg-zinc-900"
                      title="WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setModal({
                          phone: formatPhoneInput(c.phone),
                          name: c.name,
                          notes: c.notes,
                          birthDate: c.birthDate || "",
                          isEdit: c.isRegistered,
                        })
                      }
                      className="p-2 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                      title="Editar / Cadastrar"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {c.isRegistered && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomer(c.phone, c.name)}
                        className="p-2 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Remover da base"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPhone(isExpanded ? null : c.phone)
                      }
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-white cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {c.notes && (
                  <p className="text-xs text-zinc-400 italic">Obs: {c.notes}</p>
                )}

                {/* Histórico completo do cliente */}
                {isExpanded && (
                  <div className="pt-2 border-t border-zinc-800/80 space-y-1.5 animate-fade-in-up">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Histórico de atendimentos ({c.history.length})
                    </p>
                    {c.history.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        Nenhum atendimento registrado ainda.
                      </p>
                    ) : (
                      c.history.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg bg-zinc-900/70 px-3 py-1.5 flex items-center justify-between text-xs"
                        >
                          <span className="text-zinc-200 truncate">
                            <Calendar className="w-3 h-3 inline mr-1.5 text-orange-400" />
                            {formatDateBRShort(a.date)} às {a.startTime} —{" "}
                            {a.serviceName}
                          </span>
                          {a.priceCents > 0 && (
                            <span className="text-orange-400 font-semibold shrink-0 ml-2">
                              {formatPriceBRL(a.priceCents)}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
          </div>

          <PaginationBar
            totalItems={filtered.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}
        </>
      )}

      {/* Modal Novo / Editar Cliente */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4">
          <form
            onSubmit={handleSaveModal}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                {modal.isEdit ? "Editar Cliente" : "Cadastrar Cliente"}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="tel"
              required
              placeholder="Telefone com DDD *"
              value={modal.phone}
              onChange={(e) =>
                setModal({ ...modal, phone: formatPhoneInput(e.target.value) })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="Nome completo *"
              value={modal.name}
              onChange={(e) => setModal({ ...modal, name: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              placeholder="Preferência de corte / observação (opcional)"
              value={modal.notes}
              onChange={(e) => setModal({ ...modal, notes: e.target.value })}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1">
                  <Cake className="w-3.5 h-3.5 text-pink-400" />
                  Data de aniversário (opcional)
                </label>
                {modal.birthDate && (
                  <button
                    type="button"
                    onClick={() => setModal({ ...modal, birthDate: "" })}
                    className="text-[10px] text-zinc-500 hover:text-zinc-300 cursor-pointer"
                  >
                    Limpar
                  </button>
                )}
              </div>
              <input
                type="date"
                value={modal.birthDate}
                onChange={(e) =>
                  setModal({ ...modal, birthDate: e.target.value })
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingModal}
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 cursor-pointer"
            >
              {savingModal ? "Salvando..." : "Salvar Cliente"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
