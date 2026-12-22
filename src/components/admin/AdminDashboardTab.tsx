"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BarChart3,
  CalendarRange,
  Clock,
  CreditCard,
  Crown,
  DollarSign,
  Gift,
  HardDrive,
  Loader2,
  Package,
  Receipt,
  RefreshCw,
  Scissors,
  Search,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import type {
  ExpenseRecord,
  ProductRecord,
  ProductSaleRecord,
} from "@/lib/inventory-store";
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
import { AdminBarberReportsSection } from "@/components/admin/AdminBarberReportsSection";

interface AdminDashboardTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
  onOpenBackups?: () => void;
  onOpenFinance?: () => void;
}

type PeriodMode = "day" | "week" | "month" | "year" | "custom";

function formatShortDateBR(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function formatCompactDateBR(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y.slice(-2)}`;
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAY_FULL_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

export function AdminDashboardTab({
  getAuthHeaders,
  onOpenBackups,
  onOpenFinance,
}: AdminDashboardTabProps) {
  const [hasTodayBackup, setHasTodayBackup] = useState<boolean>(true);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [productSales, setProductSales] = useState<ProductSaleRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [templates, setTemplates] = useState<MessageTemplatesConfig>({
    ...DEFAULT_MESSAGE_TEMPLATES,
  });
  const [loading, setLoading] = useState(true);

  const todayIso = useMemo(() => getFortalezaNow().dateStr, []);
  const [period, setPeriod] = useState<PeriodMode>("month");
  const [customStart, setCustomStart] = useState<string>(() =>
    addDaysIso(getFortalezaNow().dateStr, -30)
  );
  const [customEnd, setCustomEnd] = useState<string>(() =>
    getFortalezaNow().dateStr
  );
  const [selectedWeekday, setSelectedWeekday] = useState<number | null>(null);

  // Base de clientes busca & modal
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerModal, setCustomerModal] = useState<{
    phone: string;
    name: string;
    notes: string;
  } | null>(null);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const [apptsRes, custRes, setRes, invRes, snapRes] = await Promise.all([
        fetch("/api/admin/appointments", { headers, cache: "no-store" }),
        fetch("/api/admin/customers", { headers, cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/admin/inventory", { headers, cache: "no-store" }),
        fetch("/api/admin/backup?list=snapshots", { headers, cache: "no-store" }),
      ]);
      const todayStr = getFortalezaNow().dateStr;
      let backedUpToday = false;
      if (apptsRes.ok) {
        const d = await apptsRes.json();
        setAppointments(Array.isArray(d.appointments) ? d.appointments : []);
      }
      if (custRes.ok) {
        const c = await custRes.json();
        setCustomers(Array.isArray(c.customers) ? c.customers : []);
      }
      if (setRes.ok) {
        const s = await setRes.json();
        if (s?.settings?.messageTemplates) {
          setTemplates({
            ...DEFAULT_MESSAGE_TEMPLATES,
            ...s.settings.messageTemplates,
          });
        }
        const driveAt = s?.settings?.lastDriveBackupAt;
        if (typeof driveAt === "string" && driveAt) {
          try {
            const driveDay = new Intl.DateTimeFormat("en-CA", {
              timeZone: "America/Fortaleza",
            }).format(new Date(driveAt));
            if (driveDay === todayStr) backedUpToday = true;
          } catch {
            // ignore
          }
        }
      }
      if (snapRes.ok) {
        const sn = await snapRes.json();
        const snaps = Array.isArray(sn?.snapshots) ? sn.snapshots : [];
        if (snaps.some((x: { id?: string }) => x?.id === todayStr)) {
          backedUpToday = true;
        }
      }
      setHasTodayBackup(backedUpToday);
      if (invRes.ok) {
        const inv = await invRes.json();
        setProducts(Array.isArray(inv.products) ? inv.products : []);
        setProductSales(Array.isArray(inv.sales) ? inv.sales : []);
        setExpenses(Array.isArray(inv.expenses) ? inv.expenses : []);
      }
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    load();
  }, [load]);

  const customersMap = useMemo(() => {
    const map = new Map<string, CustomerRecord>();
    for (const c of customers) map.set(c.phone, c);
    return map;
  }, [customers]);

  // Calcula intervalo [startDate, endDate] conforme filtro
  const { startDate, endDate, periodLabel } = useMemo(() => {
    const [yyyy, mm] = todayIso.split("-");
    switch (period) {
      case "day":
        return {
          startDate: todayIso,
          endDate: todayIso,
          periodLabel: `Hoje (${formatShortDateBR(todayIso)})`,
        };
      case "week": {
        const start = addDaysIso(todayIso, -6);
        return {
          startDate: start,
          endDate: todayIso,
          periodLabel: `Últimos 7 dias`,
        };
      }
      case "month": {
        const start = `${yyyy}-${mm}-01`;
        const end = `${yyyy}-${mm}-31`;
        return {
          startDate: start,
          endDate: end,
          periodLabel: `Mês atual (${mm}/${yyyy})`,
        };
      }
      case "year": {
        return {
          startDate: `${yyyy}-01-01`,
          endDate: `${yyyy}-12-31`,
          periodLabel: `Ano de ${yyyy}`,
        };
      }
      case "custom": {
        const s = customStart || todayIso;
        const e = customEnd || todayIso;
        return {
          startDate: s <= e ? s : e,
          endDate: s <= e ? e : s,
          periodLabel: `${formatShortDateBR(s)} até ${formatShortDateBR(e)}`,
        };
      }
    }
  }, [period, todayIso, customStart, customEnd]);

  // Filtra atendimentos no período
  const periodAppointments = useMemo(() => {
    return appointments.filter(
      (a) => a.date >= startDate && a.date <= endDate
    );
  }, [appointments, startDate, endDate]);

  const confirmedInPeriod = useMemo(
    () => periodAppointments.filter((a) => a.status === "confirmed"),
    [periodAppointments]
  );

  const allConfirmed = useMemo(
    () => appointments.filter((a) => a.status === "confirmed"),
    [appointments]
  );

  const inventoryMetrics = useMemo(() => {
    const salesInPeriod = productSales.filter(
      (s) => s.date >= startDate && s.date <= endDate
    );
    const expensesInPeriod = expenses.filter(
      (e) => e.date >= startDate && e.date <= endDate
    );

    const productSaleGrossCents = salesInPeriod.reduce(
      (sum, s) => sum + s.totalSaleCents,
      0
    );
    const productNetProfitCents = salesInPeriod.reduce(
      (sum, s) => sum + s.netProfitCents,
      0
    );
    const productUnitsSold = salesInPeriod.reduce(
      (sum, s) => sum + s.quantity,
      0
    );
    const expensesTotalCents = expensesInPeriod.reduce(
      (sum, e) => sum + e.amountCents,
      0
    );
    const lowStockProducts = products.filter((p) => p.stockQty <= p.minStock);

    return {
      productSaleGrossCents,
      productNetProfitCents,
      productUnitsSold,
      expensesTotalCents,
      expensesCount: expensesInPeriod.length,
      lowStockProducts,
    };
  }, [productSales, expenses, products, startDate, endDate]);

  const cancelledInPeriod = useMemo(
    () =>
      periodAppointments.filter(
        (a) => a.status === "cancelled" || a.status === "rejected"
      ),
    [periodAppointments]
  );

  // KPIs financeiros: Bruto, Taxas, Líquido (Pago) vs Previsto (A Receber)
  const totalCuts = confirmedInPeriod.length;
  const paidInPeriod = useMemo(
    () => confirmedInPeriod.filter((a) => Boolean(a.paid)),
    [confirmedInPeriod]
  );
  const unpaidInPeriod = useMemo(
    () => confirmedInPeriod.filter((a) => !a.paid),
    [confirmedInPeriod]
  );
  const collectedRevenueCents = useMemo(
    () =>
      paidInPeriod.reduce(
        (sum, a) =>
          sum +
          Math.max(0, (a.priceCents || 0) - (a.discountCents || 0)) +
          (a.tipCents || 0),
        0
      ),
    [paidInPeriod]
  );
  const totalFeesCents = useMemo(
    () =>
      paidInPeriod.reduce((sum, a) => {
        if (typeof a.feeCents === "number") return sum + a.feeCents;
        const pct = a.feePercent ?? 0;
        const gross =
          Math.max(0, (a.priceCents || 0) - (a.discountCents || 0)) +
          (a.tipCents || 0);
        return sum + Math.round(gross * (pct / 100));
      }, 0),
    [paidInPeriod]
  );
  const totalTipsCents = useMemo(
    () => paidInPeriod.reduce((sum, a) => sum + (a.tipCents || 0), 0),
    [paidInPeriod]
  );
  const tippedCount = useMemo(
    () => paidInPeriod.filter((a) => (a.tipCents || 0) > 0).length,
    [paidInPeriod]
  );
  const totalDiscountsCents = useMemo(
    () => paidInPeriod.reduce((sum, a) => sum + (a.discountCents || 0), 0),
    [paidInPeriod]
  );
  const discountedCount = useMemo(
    () => paidInPeriod.filter((a) => (a.discountCents || 0) > 0).length,
    [paidInPeriod]
  );
  const birthdayClientsToday = useMemo(() => {
    const todayMmDd = todayIso.slice(5, 10);
    return customers.filter(
      (c) => c.birthDate && c.birthDate.slice(5, 10) === todayMmDd
    );
  }, [customers, todayIso]);
  const netCollectedCents = Math.max(0, collectedRevenueCents - totalFeesCents);
  const expectedRevenueCents = useMemo(
    () => unpaidInPeriod.reduce((sum, a) => sum + (a.priceCents || 0), 0),
    [unpaidInPeriod]
  );
  const totalRevenueCents = collectedRevenueCents + expectedRevenueCents;
  const avgTicketCents =
    totalCuts > 0 ? Math.round(totalRevenueCents / totalCuts) : 0;

  // Comparativo: Com Agendamento vs Sem Agendamento (Avulso)
  const originStats = useMemo(() => {
    const calcNet = (a: AppointmentRecord) => {
      const gross =
        Math.max(0, (a.priceCents || 0) - (a.discountCents || 0)) +
        (a.tipCents || 0);
      const fee =
        typeof a.feeCents === "number"
          ? a.feeCents
          : Math.round(gross * ((a.feePercent ?? 0) / 100));
      return Math.max(0, gross - fee);
    };

    const scheduledAll = confirmedInPeriod.filter((a) => a.origin !== "walkin");
    const walkinAll = confirmedInPeriod.filter((a) => a.origin === "walkin");
    const scheduledPaid = paidInPeriod.filter((a) => a.origin !== "walkin");
    const walkinPaid = paidInPeriod.filter((a) => a.origin === "walkin");

    const scheduledGrossCents = scheduledPaid.reduce(
      (s, a) =>
        s +
        Math.max(0, (a.priceCents || 0) - (a.discountCents || 0)) +
        (a.tipCents || 0),
      0
    );
    const scheduledNetCents = scheduledPaid.reduce((s, a) => s + calcNet(a), 0);
    const walkinGrossCents = walkinPaid.reduce(
      (s, a) =>
        s +
        Math.max(0, (a.priceCents || 0) - (a.discountCents || 0)) +
        (a.tipCents || 0),
      0
    );
    const walkinNetCents = walkinPaid.reduce((s, a) => s + calcNet(a), 0);
    const totalNet = scheduledNetCents + walkinNetCents;

    return {
      scheduled: {
        count: scheduledAll.length,
        paidCount: scheduledPaid.length,
        grossCents: scheduledGrossCents,
        netCents: scheduledNetCents,
        pct: totalNet > 0 ? Math.round((scheduledNetCents / totalNet) * 100) : 0,
      },
      walkin: {
        count: walkinAll.length,
        paidCount: walkinPaid.length,
        grossCents: walkinGrossCents,
        netCents: walkinNetCents,
        pct: totalNet > 0 ? Math.round((walkinNetCents / totalNet) * 100) : 0,
      },
    };
  }, [confirmedInPeriod, paidInPeriod]);

  // Métodos de pagamento mais usados no período (entre os pagos)
  const paymentMethodStats = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; grossCents: number; feeCents: number; netCents: number }
    >();
    for (const a of paidInPeriod) {
      const name = a.paymentMethodName?.trim() || "Não informado (0%)";
      const gross = a.priceCents || 0;
      const fee =
        typeof a.feeCents === "number"
          ? a.feeCents
          : Math.round(gross * ((a.feePercent ?? 0) / 100));
      const net = Math.max(0, gross - fee);
      const prev = map.get(name) ?? {
        name,
        count: 0,
        grossCents: 0,
        feeCents: 0,
        netCents: 0,
      };
      prev.count += 1;
      prev.grossCents += gross;
      prev.feeCents += fee;
      prev.netCents += net;
      map.set(name, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [paidInPeriod]);

  // Ranking de Serviços Mais Contratados (considera múltiplos serviços por agendamento)
  const topServices = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; revenueCents: number }
    >();
    for (const a of confirmedInPeriod) {
      const names =
        Array.isArray(a.serviceNames) && a.serviceNames.length > 0
          ? a.serviceNames
          : [a.serviceName || "Atendimento"];
      const perItemRevenue = Math.round((a.priceCents || 0) / names.length);
      for (const name of names) {
        const prev = map.get(name) ?? { name, count: 0, revenueCents: 0 };
        prev.count += 1;
        prev.revenueCents += perItemRevenue;
        map.set(name, prev);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [confirmedInPeriod]);

  // Ranking de Clientes Mais Fiéis no período (APENAS cortes PAGOS)
  const loyalClients = useMemo(() => {
    const map = new Map<
      string,
      {
        phone: string;
        name: string;
        cuts: number;
        totalSpentCents: number;
        lastDate: string;
        isRegistered: boolean;
      }
    >();

    for (const a of paidInPeriod) {
      const registered = customersMap.get(a.phone);
      const displayName = registered?.name || a.customerName || "Cliente";
      const prev = map.get(a.phone) ?? {
        phone: a.phone,
        name: displayName,
        cuts: 0,
        totalSpentCents: 0,
        lastDate: a.date,
        isRegistered: Boolean(registered),
      };
      prev.cuts += 1;
      prev.totalSpentCents += a.priceCents || 0;
      if (a.date > prev.lastDate) prev.lastDate = a.date;
      if (registered) {
        prev.name = registered.name;
        prev.isRegistered = true;
      }
      map.set(a.phone, prev);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.cuts !== a.cuts) return b.cuts - a.cuts;
      return b.totalSpentCents - a.totalSpentCents;
    });
  }, [paidInPeriod, customersMap]);

  const uniqueClientsCount = useMemo(
    () => new Set(confirmedInPeriod.map((a) => a.phone)).size,
    [confirmedInPeriod]
  );
  const returningClientsCount = loyalClients.filter((c) => c.cuts >= 2).length;

  // Movimento por dia da semana (agrupando os agendamentos por dia da semana + data de referência)
  const weekdayStats = useMemo(() => {
    const groups: AppointmentRecord[][] = [[], [], [], [], [], [], []];
    for (const a of confirmedInPeriod) {
      const dow = new Date(`${a.date}T12:00:00Z`).getUTCDay();
      groups[dow].push(a);
    }

    // Mapeia cada dia da semana (0..6) para a data atual/próxima (hoje + próximos 6 dias)
    // para que o usuário veja o dia atual e os dias da semana que vem (ex: sex - 18/12/26)
    const refDateByDow: string[] = new Array(7).fill("");
    for (let offset = 0; offset < 7; offset++) {
      const iso = addDaysIso(todayIso, offset);
      const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
      refDateByDow[dow] = iso;
    }

    const max = Math.max(1, ...groups.map((g) => g.length));
    return groups.map((items, idx) => ({
      dayOfWeek: idx,
      label: WEEKDAY_LABELS[idx],
      fullLabel: WEEKDAY_FULL_LABELS[idx],
      refDateIso: refDateByDow[idx],
      refDateCompact: formatCompactDateBR(refDateByDow[idx]),
      isToday: refDateByDow[idx] === todayIso,
      count: items.length,
      pct: Math.round((items.length / max) * 100),
      appointments: items.sort((a, b) =>
        `${b.date}T${b.startTime}`.localeCompare(`${a.date}T${a.startTime}`)
      ),
    }));
  }, [confirmedInPeriod, todayIso]);

  const busiestDay = useMemo(() => {
    const nonZero = weekdayStats.filter((d) => d.count > 0);
    if (nonZero.length === 0) return null;
    return nonZero.reduce((best, cur) => (cur.count > best.count ? cur : best));
  }, [weekdayStats]);

  const quietestOpenDay = useMemo(() => {
    // Entre dias úteis de atendimento (Seg, Qua, Qui, Sex, Sáb)
    const openDays = weekdayStats.filter((d) =>
      [1, 3, 4, 5, 6].includes(d.dayOfWeek)
    );
    if (openDays.length === 0) return null;
    return openDays.reduce((min, cur) => (cur.count < min.count ? cur : min));
  }, [weekdayStats]);

  const selectedWeekdayData =
    selectedWeekday !== null ? weekdayStats[selectedWeekday] : null;

  // Total histórico de cortes por telefone (para base de clientes)
  const lifetimeCutsByPhone = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of appointments) {
      if (a.status === "confirmed") {
        map.set(a.phone, (map.get(a.phone) ?? 0) + 1);
      }
    }
    return map;
  }, [appointments]);

  const filteredCustomersList = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q.replace(/\D/g, ""))
    );
  }, [customers, customerSearch]);

  async function handleSaveCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!customerModal) return;
    setSavingCustomer(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(customerModal),
      });
      if (res.ok) {
        setCustomerModal(null);
        await load();
      }
    } finally {
      setSavingCustomer(false);
    }
  }

  const dueRecurringExpenses = useMemo(() => {
    if (!todayIso) return [];
    const [ty, tm, td] = todayIso.split("-").map(Number);
    return expenses.filter((e) => {
      if (e.recurrence !== "monthly" && e.recurrence !== "yearly") return false;
      const lastPaid = e.lastPaidDate || e.date || "";
      const [py, pm] = lastPaid.split("-").map(Number);
      if (e.recurrence === "monthly") {
        if (py === ty && pm === tm) return false;
        return td >= (e.recurrenceDay ?? 1) - 5;
      }
      if (py === ty) return false;
      const dueMonth = e.recurrenceMonth ?? 1;
      const dueDay = e.recurrenceDay ?? 1;
      if (tm > dueMonth) return true;
      return tm === dueMonth && td >= dueDay - 5;
    });
  }, [expenses, todayIso]);

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-zinc-400">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
        <span>Montando indicadores da barbearia...</span>
      </div>
    );
  }

  const maxServiceCount = topServices[0]?.count || 1;
  const champion = loyalClients[0];

  return (
    <div key={`${period}-${startDate}-${endDate}`} className="space-y-5">
      {/* Alerta de Aniversariantes de Hoje */}
      {birthdayClientsToday.length > 0 && (
        <div className="rounded-2xl border border-pink-500/40 bg-pink-500/10 px-4 py-3.5 space-y-2.5 animate-fade-in-up">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-pink-300">
            <Gift className="w-4 h-4 text-pink-400 shrink-0" />
            🎂 Aniversariante(s) de Hoje ({birthdayClientsToday.length})
          </div>
          <div className="space-y-2">
            {birthdayClientsToday.map((c) => {
              const msg = renderMessageTemplate(templates.birthdayClient, {
                clientName: c.name,
                clientPhone: formatPhoneDisplay(c.phone),
              });
              return (
                <div
                  key={c.phone}
                  className="rounded-xl border border-pink-500/25 bg-zinc-950/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-bold text-white">
                    🎉 {c.name}{" "}
                    <span className="text-zinc-400 font-normal">
                      ({formatPhoneDisplay(c.phone)})
                    </span>
                  </span>
                  <a
                    href={`https://wa.me/55${c.phone}?text=${encodeURIComponent(
                      msg
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-[11px] font-extrabold text-zinc-950 hover:brightness-110 transition"
                  >
                    Enviar Parabéns no WhatsApp
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Lembrete de Gastos Recorrentes (Mensais / Anuais) */}
      {dueRecurringExpenses.length > 0 && (
        <div className="rounded-2xl border border-violet-500/40 bg-violet-500/12 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-fade-in-up">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <Receipt className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-violet-200">
                Lembrete: {dueRecurringExpenses.length} gasto(s) recorrente(s) próximo(s) ou vencido(s)
              </p>
              <p className="text-[11px] text-violet-300/85 truncate">
                {dueRecurringExpenses
                  .map((e) => `${e.title} (${formatPriceBRL(e.amountCents)})`)
                  .join(" • ")}
              </p>
            </div>
          </div>
          {onOpenFinance && (
            <button
              type="button"
              onClick={onOpenFinance}
              className="rounded-xl bg-violet-400 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-violet-300 transition cursor-pointer shrink-0"
            >
              Ver Financeiro
            </button>
          )}
        </div>
      )}

      {/* Alerta caso o backup de hoje ainda não tenha sido realizado */}
      {!hasTodayBackup && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-fade-in-up">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <HardDrive className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-200">
                Backup de hoje ainda não realizado
              </p>
              <p className="text-[11px] text-amber-300/80">
                Salve um backup em Config → Backups para manter seus dados protegidos.
              </p>
            </div>
          </div>
          {onOpenBackups && (
            <button
              type="button"
              onClick={onOpenBackups}
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-amber-300 transition cursor-pointer shrink-0"
            >
              Fazer Backup
            </button>
          )}
        </div>
      )}

      {/* Cabeçalho + Filtros de Período */}
      <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 space-y-3 animate-fade-in-up">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-orange-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
              {periodLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-orange-400 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {(
            [
              ["day", "Dia"],
              ["week", "Semana"],
              ["month", "Mês"],
              ["year", "Ano"],
              ["custom", "Período"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`rounded-xl py-2 text-xs font-bold border transition cursor-pointer ${
                period === key
                  ? "bg-orange-500 text-zinc-950 border-orange-500 shadow-md shadow-orange-950/40"
                  : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {period === "custom" && (
          <div className="grid grid-cols-2 gap-2.5 pt-1 animate-fade-in-up">
            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400 flex items-center gap-1">
                <CalendarRange className="w-3 h-3 text-orange-400" />
                Início
              </label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400 flex items-center gap-1">
                <CalendarRange className="w-3 h-3 text-orange-400" />
                Fim
              </label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* KPIs Principais: Arrecadado (Pago) vs Previsto (A Receber) */}
      <div className="grid grid-cols-2 gap-3">
        <div
          className="rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 via-zinc-950 to-zinc-950 p-4 space-y-1.5 animate-fade-in-up"
          style={{ animationDelay: "40ms" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              Líquido (Pago)
            </span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold text-emerald-400">
            {formatPriceBRL(netCollectedCents)}
          </p>
          <div className="text-[11px] text-zinc-400 space-y-0.5">
            <p>
              Bruto: <strong className="text-zinc-200">{formatPriceBRL(collectedRevenueCents)}</strong> ({paidInPeriod.length}/{totalCuts})
            </p>
            <p className={totalTipsCents > 0 ? "text-emerald-400 font-semibold" : "text-zinc-500"}>
              Gorjetas: +{formatPriceBRL(totalTipsCents)}
              {tippedCount > 0 ? ` (${tippedCount})` : ""}
            </p>
            <p className={totalDiscountsCents > 0 ? "text-amber-400 font-semibold" : "text-zinc-500"}>
              Descontos: -{formatPriceBRL(totalDiscountsCents)}
              {discountedCount > 0 ? ` (${discountedCount})` : ""}
            </p>
            <p className={totalFeesCents > 0 ? "text-rose-400 font-semibold" : "text-zinc-500"}>
              Taxas: -{formatPriceBRL(totalFeesCents)}
            </p>
          </div>
        </div>

        <div
          className="rounded-2xl border border-orange-500/35 bg-gradient-to-br from-zinc-950 via-zinc-950 to-orange-950/30 p-4 space-y-1.5 animate-fade-in-up"
          style={{ animationDelay: "90ms" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">
              Previsto (A Receber)
            </span>
            <Clock className="w-4 h-4 text-orange-400" />
          </div>
          <p className="font-display text-2xl sm:text-3xl font-bold text-orange-400">
            {formatPriceBRL(expectedRevenueCents)}
          </p>
          <p className="text-[11px] text-zinc-400">
            Total geral: {formatPriceBRL(totalRevenueCents)}
          </p>
        </div>

        <div
          className="rounded-2xl border border-zinc-800 bg-gradient-to-br from-zinc-950 to-zinc-900/70 p-4 space-y-1.5 animate-fade-in-up"
          style={{ animationDelay: "140ms" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Cortes / Atend.
            </span>
            <Scissors className="w-4 h-4 text-orange-400" />
          </div>
          <p className="font-display text-3xl font-bold text-white">
            {totalCuts}
          </p>
          <p className="text-[11px] text-zinc-500">
            Ticket médio: {formatPriceBRL(avgTicketCents)}
            {cancelledInPeriod.length > 0
              ? ` • ${cancelledInPeriod.length} canc.`
              : ""}
          </p>
        </div>

        <div
          className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-1.5 animate-fade-in-up"
          style={{ animationDelay: "190ms" }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Clientes Únicos
            </span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="font-display text-3xl font-bold text-white">
            {uniqueClientsCount}
          </p>
          <p className="text-[11px] text-emerald-400">
            {returningClientsCount} recorrente(s) • {customers.length} salvos
          </p>
        </div>
      </div>

      {/* Destaque Campeão de Fidelidade do Período */}
      {champion && (
        <div
          className="relative overflow-hidden rounded-2xl border border-amber-500/45 bg-gradient-to-br from-amber-500/15 via-zinc-950 to-orange-950/30 p-5 space-y-3 shadow-xl shadow-black/40 animate-fade-in-up"
          style={{ animationDelay: "220ms" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center shadow-lg shadow-amber-950/50 animate-crown shrink-0">
                <Crown className="w-6 h-6" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-amber-300">
                  Cliente #1 Mais Fiel — {periodLabel}
                </p>
                <h3 className="font-display text-2xl uppercase text-white leading-tight">
                  {champion.name}
                </h3>
                <p className="text-xs text-zinc-300">
                  {champion.cuts} {champion.cuts === 1 ? "corte" : "cortes"} •{" "}
                  <span className="text-amber-300 font-bold">
                    {formatPriceBRL(champion.totalSpentCents)}
                  </span>{" "}
                  • {formatPhoneDisplay(champion.phone)}
                </p>
              </div>
            </div>
          </div>

          <a
            href={`https://wa.me/55${champion.phone}?text=${encodeURIComponent(
              renderMessageTemplate(templates.loyalClient, {
                clientName: champion.name,
                clientPhone: formatPhoneDisplay(champion.phone),
                clientCuts: champion.cuts,
                clientLastVisit: formatShortDateBR(champion.lastDate),
              })
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide text-zinc-950 hover:bg-amber-300 transition"
          >
            <Gift className="w-4 h-4" />
            Presentear / Parabenizar no WhatsApp
          </a>
        </div>
      )}

      {/* Serviços Mais Contratados */}
      <section
        className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-4 animate-fade-in-up"
        style={{ animationDelay: "260ms" }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-400" />
            <h3 className="font-display text-lg uppercase tracking-wide text-white">
              Serviços Mais Contratados
            </h3>
          </div>
          <span className="text-[11px] text-zinc-500">
            {topServices.length} tipo(s)
          </span>
        </div>

        {topServices.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-6">
            Nenhum atendimento confirmado neste período.
          </p>
        ) : (
          <div className="space-y-3">
            {topServices.map((s, idx) => {
              const widthPct = Math.max(
                8,
                Math.round((s.count / maxServiceCount) * 100)
              );
              const sharePct =
                totalCuts > 0 ? Math.round((s.count / totalCuts) * 100) : 0;
              return (
                <div key={s.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-white truncate">
                      {idx + 1}. {s.name}
                    </span>
                    <span className="text-zinc-300 shrink-0">
                      <strong className="text-orange-400">{s.count}x</strong> ({sharePct}%) •{" "}
                      {formatPriceBRL(s.revenueCents)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-orange-400 animate-bar-x"
                      style={{
                        width: `${widthPct}%`,
                        animationDelay: `${idx * 80}ms`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Comparativo: Com Agendamento vs Sem Agendamento (Avulso) */}
      <section
        className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-3.5 animate-fade-in-up"
        style={{ animationDelay: "260ms" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg uppercase tracking-wide text-white">
              Agendamento vs Sem Agendamento
            </h3>
            <p className="text-[11px] text-zinc-400">
              Lucro líquido e volume de cortes pagos por origem no período
            </p>
          </div>
          <span className="text-[11px] font-bold text-zinc-400">
            {originStats.scheduled.count + originStats.walkin.count} cortes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-orange-500/30 bg-orange-500/[0.05] p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                Via Agendamento
              </span>
              <span className="text-[11px] font-bold text-orange-300">
                {originStats.scheduled.pct}%
              </span>
            </div>
            <p className="font-display text-2xl font-bold text-white">
              {formatPriceBRL(originStats.scheduled.netCents)}
            </p>
            <p className="text-[11px] text-zinc-400">
              {originStats.scheduled.paidCount} pagos ({originStats.scheduled.count}{" "}
              total) • Bruto {formatPriceBRL(originStats.scheduled.grossCents)}
            </p>
          </div>

          <div className="rounded-xl border border-violet-500/30 bg-violet-500/[0.06] p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                Sem Agendamento (Avulso)
              </span>
              <span className="text-[11px] font-bold text-violet-300">
                {originStats.walkin.pct}%
              </span>
            </div>
            <p className="font-display text-2xl font-bold text-white">
              {formatPriceBRL(originStats.walkin.netCents)}
            </p>
            <p className="text-[11px] text-zinc-400">
              {originStats.walkin.paidCount} pagos ({originStats.walkin.count}{" "}
              total) • Bruto {formatPriceBRL(originStats.walkin.grossCents)}
            </p>
          </div>
        </div>

        {(originStats.scheduled.netCents > 0 || originStats.walkin.netCents > 0) && (
          <div className="h-2.5 w-full rounded-full overflow-hidden bg-zinc-900 flex">
            <div
              className="h-full bg-orange-500 transition-all duration-500"
              style={{ width: `${originStats.scheduled.pct}%` }}
            />
            <div
              className="h-full bg-violet-500 transition-all duration-500"
              style={{ width: `${originStats.walkin.pct}%` }}
            />
          </div>
        )}
      </section>

      {/* Métodos de Pagamento Mais Usados no Período (exibido quando há pagamentos no período) */}
      {paymentMethodStats.length > 0 && (
        <section
          className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-3.5 animate-fade-in-up"
          style={{ animationDelay: "285ms" }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-lg uppercase tracking-wide text-white">
                Formas de Pagamento
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">
              Mais usado: {paymentMethodStats[0].name}
            </span>
          </div>

          <div className="space-y-3">
            {paymentMethodStats.map((pm, idx) => {
              const maxPm = paymentMethodStats[0].count || 1;
              const widthPct = Math.max(10, Math.round((pm.count / maxPm) * 100));
              const sharePct = Math.round((pm.count / paidInPeriod.length) * 100);
              return (
                <div key={pm.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-semibold text-white truncate">
                      {pm.name}
                    </span>
                    <span className="text-zinc-300 shrink-0">
                      <strong className="text-emerald-400">{pm.count}x</strong> ({sharePct}%) •{" "}
                      {formatPriceBRL(pm.netCents)}
                      {pm.feeCents > 0 && (
                        <span className="text-rose-400">
                          {" "}(-{formatPriceBRL(pm.feeCents)})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 animate-bar-x"
                      style={{
                        width: `${widthPct}%`,
                        animationDelay: `${idx * 70}ms`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Movimento por Dia da Semana (clicável para inspecionar os horários usados) */}
      <section
        className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-4 animate-fade-in-up"
        style={{ animationDelay: "310ms" }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-orange-400" />
              <h3 className="font-display text-lg uppercase tracking-wide text-white">
                Movimento por Dia da Semana
              </h3>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Toque em uma barra para ver os horários agendados naquele dia.
            </p>
          </div>
        </div>

        {(busiestDay || quietestOpenDay) && totalCuts > 0 && (
          <div className="flex flex-wrap gap-2 text-[11px]">
            {busiestDay && (
              <span className="px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-500/35 text-orange-300 font-semibold">
                Mais disputado: <strong>{busiestDay.fullLabel}</strong> ({busiestDay.count})
              </span>
            )}
            {quietestOpenDay && quietestOpenDay.dayOfWeek !== busiestDay?.dayOfWeek && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-semibold">
                Mais livre: <strong>{quietestOpenDay.fullLabel}</strong> ({quietestOpenDay.count})
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-7 gap-1 items-end h-36 pt-2">
          {weekdayStats.map((day, idx) => {
            const isSelected = selectedWeekday === day.dayOfWeek;
            return (
              <button
                key={day.label}
                type="button"
                onClick={() =>
                  setSelectedWeekday((curr) =>
                    curr === day.dayOfWeek ? null : day.dayOfWeek
                  )
                }
                className={`flex flex-col items-center gap-1 h-full justify-end rounded-xl px-0.5 py-1 transition cursor-pointer ${
                  isSelected
                    ? "bg-orange-500/15 ring-1 ring-orange-500/60"
                    : day.isToday
                      ? "bg-zinc-900/70 ring-1 ring-zinc-700/70"
                      : "hover:bg-zinc-900/70"
                }`}
              >
                <span
                  className={`text-[10px] font-bold ${
                    isSelected ? "text-orange-300" : "text-orange-400/90"
                  }`}
                >
                  {day.count > 0 ? day.count : "0"}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[24px] rounded-t-lg animate-bar-y transition ${
                      day.count > 0
                        ? isSelected
                          ? "bg-gradient-to-t from-orange-500 to-amber-300 shadow-md shadow-orange-500/30"
                          : "bg-gradient-to-t from-orange-600 to-amber-400"
                        : "bg-zinc-800/80"
                    }`}
                    style={{
                      height: `${day.count > 0 ? Math.max(18, day.pct) : 8}%`,
                      animationDelay: `${idx * 60}ms`,
                    }}
                  />
                </div>
                <span
                  className={`text-[10px] font-bold leading-none ${
                    isSelected || day.isToday ? "text-white" : "text-zinc-300"
                  }`}
                >
                  {day.label}
                </span>
                <span
                  className={`text-[8.5px] leading-none tracking-tight ${
                    day.isToday
                      ? "text-orange-400 font-bold"
                      : "text-zinc-500"
                  }`}
                >
                  {day.refDateCompact}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detalhe dos agendamentos do dia da semana clicado */}
        {selectedWeekdayData && (
          <div className="pt-3 border-t border-zinc-800/80 space-y-2.5 animate-fade-in-up">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-orange-300">
                {selectedWeekdayData.label} - {selectedWeekdayData.refDateCompact} ({selectedWeekdayData.fullLabel}) • {selectedWeekdayData.count}{" "}
                {selectedWeekdayData.count === 1 ? "agendamento" : "agendamentos"}
              </p>
              <button
                type="button"
                onClick={() => setSelectedWeekday(null)}
                className="text-zinc-400 hover:text-white p-1 cursor-pointer"
                aria-label="Fechar detalhes do dia"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedWeekdayData.appointments.length === 0 ? (
              <p className="text-xs text-zinc-500 bg-zinc-900/50 rounded-xl p-3 text-center">
                Nenhum agendamento registrado em {selectedWeekdayData.fullLabel} neste período.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {selectedWeekdayData.appointments.map((appt) => {
                  const savedCustomer = customersMap.get(appt.phone);
                  return (
                    <div
                      key={appt.id}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">
                          {savedCustomer?.name || appt.customerName}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {appt.serviceName} • {formatShortDateBR(appt.date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            appt.paid
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {appt.paid ? "Pago" : "A pagar"}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-300 font-bold">
                          {appt.startTime} – {appt.endTime}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Ranking Completo de Clientes Fiéis */}
      <section
        className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-3.5 animate-fade-in-up"
        style={{ animationDelay: "360ms" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400" />
            <h3 className="font-display text-lg uppercase tracking-wide text-white">
              Ranking de Clientes Fiéis
            </h3>
          </div>
          <span className="text-[11px] text-emerald-400 font-semibold">
            Apenas cortes pagos
          </span>
        </div>

        {loyalClients.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-6">
            Nenhum corte pago registrado neste período ainda. Marque como &quot;Pago&quot; na aba Agenda para pontuar no ranking.
          </p>
        ) : (
          <div className="space-y-2.5">
            {loyalClients.slice(0, 15).map((client, idx) => {
              const medal =
                idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`;
              return (
                <div
                  key={client.phone}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-sm font-bold text-orange-400 shrink-0">
                      {medal}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {client.name}
                      </p>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {formatPhoneDisplay(client.phone)} • Último:{" "}
                        {formatShortDateBR(client.lastDate)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <p className="text-sm font-extrabold text-orange-400">
                      {client.cuts} {client.cuts === 1 ? "corte" : "cortes"}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {formatPriceBRL(client.totalSpentCents)}
                    </p>
                    {!client.isRegistered && (
                      <button
                        type="button"
                        onClick={() =>
                          setCustomerModal({
                            phone: formatPhoneInput(client.phone),
                            name: client.name,
                            notes: "",
                          })
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 hover:underline cursor-pointer"
                      >
                        <UserPlus className="w-3 h-3" />
                        Cadastrar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Base de Clientes Cadastrados */}
      <section
        className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-3.5 animate-fade-in-up"
        style={{ animationDelay: "410ms" }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-orange-400" />
            <h3 className="font-display text-lg uppercase tracking-wide text-white">
              Clientes Cadastrados ({customers.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              setCustomerModal({ phone: "", name: "", notes: "" })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-orange-500/15 border border-orange-500/40 px-2.5 py-1.5 text-[11px] font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Novo Cliente
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar cliente por nome ou telefone..."
            value={customerSearch}
            onChange={(e) => setCustomerSearch(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
          />
        </div>

        {filteredCustomersList.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-4">
            Nenhum cliente encontrado na base.
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {filteredCustomersList.map((c) => {
              const totalLife = lifetimeCutsByPhone.get(c.phone) ?? 0;
              return (
                <div
                  key={c.phone}
                  onClick={() =>
                    setCustomerModal({
                      phone: formatPhoneInput(c.phone),
                      name: c.name,
                      notes: c.notes,
                    })
                  }
                  className="rounded-xl border border-zinc-800/70 bg-zinc-900/50 px-3 py-2.5 flex items-center justify-between gap-2 hover:border-orange-500/40 transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">
                      {c.name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {formatPhoneDisplay(c.phone)}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-zinc-950 border border-zinc-800 text-[11px] font-bold text-orange-400 shrink-0">
                    {totalLife} {totalLife === 1 ? "corte" : "cortes"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Cards de Produtos, Gastos & Lucro Final Real do Negócio */}
      <div className="space-y-3 animate-fade-in-up">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-cyan-500/30 bg-zinc-950 p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                Lucro Produtos
              </span>
              <ShoppingBag className="w-4 h-4 text-cyan-400 shrink-0" />
            </div>
            <p className="font-display text-2xl font-bold text-cyan-400">
              {formatPriceBRL(inventoryMetrics.productNetProfitCents)}
            </p>
            <p className="text-[10px] text-zinc-400">
              Venda: {formatPriceBRL(inventoryMetrics.productSaleGrossCents)} •{" "}
              {inventoryMetrics.productUnitsSold} un.
            </p>
          </div>

          <div className="rounded-2xl border border-red-500/30 bg-zinc-950 p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                Gastos / Mantim.
              </span>
              <Receipt className="w-4 h-4 text-red-400 shrink-0" />
            </div>
            <p className="font-display text-2xl font-bold text-red-400">
              -{formatPriceBRL(inventoryMetrics.expensesTotalCents)}
            </p>
            <p className="text-[10px] text-zinc-400">
              {inventoryMetrics.expensesCount}{" "}
              {inventoryMetrics.expensesCount === 1
                ? "lançamento"
                : "lançamentos"}
            </p>
          </div>
        </div>

        {(() => {
          const finalBusinessNetCents =
            netCollectedCents +
            inventoryMetrics.productNetProfitCents -
            inventoryMetrics.expensesTotalCents;
          const isPositive = finalBusinessNetCents >= 0;
          return (
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                isPositive
                  ? "border-emerald-500/40 bg-gradient-to-r from-emerald-500/12 via-zinc-950 to-zinc-950"
                  : "border-red-500/40 bg-gradient-to-r from-red-500/12 via-zinc-950 to-zinc-950"
              }`}
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <TrendingUp
                    className={`w-3.5 h-3.5 ${
                      isPositive ? "text-emerald-400" : "text-red-400"
                    }`}
                  />
                  Resultado Final no Bolso ({periodLabel})
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Serviços ({formatPriceBRL(netCollectedCents)}) + Produtos (
                  {formatPriceBRL(inventoryMetrics.productNetProfitCents)}) −
                  Gastos ({formatPriceBRL(inventoryMetrics.expensesTotalCents)})
                </p>
              </div>
              <p
                className={`font-display text-3xl font-bold shrink-0 ${
                  isPositive ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {isPositive ? "" : "-"}
                {formatPriceBRL(Math.abs(finalBusinessNetCents))}
              </p>
            </div>
          );
        })()}

        {inventoryMetrics.lowStockProducts.length > 0 && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-bold text-amber-300 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5" />
                Estoque baixo ({inventoryMetrics.lowStockProducts.length}{" "}
                {inventoryMetrics.lowStockProducts.length === 1
                  ? "produto"
                  : "produtos"}
                )
              </p>
              <p className="text-[11px] text-amber-200/80 truncate mt-0.5">
                {inventoryMetrics.lowStockProducts
                  .map((p) => `${p.name} (${p.stockQty} un.)`)
                  .join(" • ")}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Relatório completo por Barbeiro */}
      <AdminBarberReportsSection
        confirmedInPeriod={confirmedInPeriod}
        allConfirmed={allConfirmed}
        customersMap={customersMap}
        periodLabel={periodLabel}
      />

      {/* Modal Cadastrar / Editar Cliente */}
      {customerModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4">
          <form
            onSubmit={handleSaveCustomer}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                Cadastrar / Editar Cliente
              </h3>
              <button
                type="button"
                onClick={() => setCustomerModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="tel"
              required
              placeholder="Telefone com DDD *"
              value={customerModal.phone}
              onChange={(e) =>
                setCustomerModal({
                  ...customerModal,
                  phone: formatPhoneInput(e.target.value),
                })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              required
              placeholder="Nome completo do cliente *"
              value={customerModal.name}
              onChange={(e) =>
                setCustomerModal({ ...customerModal, name: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              placeholder="Observação / preferência de corte (opcional)"
              value={customerModal.notes}
              onChange={(e) =>
                setCustomerModal({ ...customerModal, notes: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={savingCustomer}
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 cursor-pointer"
            >
              {savingCustomer ? "Salvando..." : "Salvar Cliente"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
