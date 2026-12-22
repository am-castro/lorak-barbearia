"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  HeartHandshake,
  MessageCircle,
  Scissors,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { formatPriceBRL } from "@/config/barbershop";
import type { AppointmentRecord } from "@/lib/appointments-store";
import type { CustomerRecord } from "@/lib/customers-store";
import { formatPhoneDisplay } from "@/lib/phone";

interface AdminBarberReportsSectionProps {
  confirmedInPeriod: AppointmentRecord[];
  allConfirmed: AppointmentRecord[];
  customersMap: Map<string, CustomerRecord>;
  periodLabel: string;
}

interface BarberClientEntry {
  phone: string;
  name: string;
  cutsInPeriod: number;
  paidSpentCents: number;
  exclusive: boolean;
  lastDate: string;
}

interface BarberReport {
  barberKey: string;
  barberName: string;
  totalCount: number;
  paidCount: number;
  unpaidCount: number;
  grossPaidCents: number;
  feePaidCents: number;
  netPaidCents: number;
  pendingCents: number;
  avgTicketCents: number;
  totalMinutes: number;
  revenueSharePct: number;
  uniqueClientsCount: number;
  exclusiveClients: BarberClientEntry[];
  sharedClientsCount: number;
  returningClientsCount: number;
  retentionPct: number;
  allClientsInPeriod: BarberClientEntry[];
  topServices: Array<{ name: string; count: number; revenueCents: number }>;
  paymentBreakdown: Array<{
    name: string;
    count: number;
    grossCents: number;
    feeCents: number;
    netCents: number;
  }>;
}

function formatDurationHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function AdminBarberReportsSection({
  confirmedInPeriod,
  allConfirmed,
  customersMap,
  periodLabel,
}: AdminBarberReportsSectionProps) {
  const [selectedBarberKey, setSelectedBarberKey] = useState<string | null>(
    null
  );
  const [clientListTab, setClientListTab] = useState<"exclusive" | "all">(
    "exclusive"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const reports = useMemo<BarberReport[]>(() => {
    const barbersByClientPhone = new Map<string, Set<string>>();
    const visitsByBarberAndPhone = new Map<string, number>();

    for (const a of allConfirmed) {
      const bKey = (a.barberName || a.barberId || "Barbeiro").trim().toLowerCase();
      if (!a.phone) continue;
      let set = barbersByClientPhone.get(a.phone);
      if (!set) {
        set = new Set();
        barbersByClientPhone.set(a.phone, set);
      }
      set.add(bKey);

      const pairKey = `${bKey}::${a.phone}`;
      visitsByBarberAndPhone.set(
        pairKey,
        (visitsByBarberAndPhone.get(pairKey) ?? 0) + 1
      );
    }

    const byBarber = new Map<
      string,
      { barberName: string; items: AppointmentRecord[] }
    >();

    for (const a of confirmedInPeriod) {
      const name = (a.barberName || "Profissional").trim();
      const key = name.toLowerCase();
      const prev = byBarber.get(key) ?? { barberName: name, items: [] };
      prev.items.push(a);
      byBarber.set(key, prev);
    }

    let totalShopNetCents = 0;
    const rawList: Omit<BarberReport, "revenueSharePct">[] = [];

    for (const [barberKey, group] of byBarber.entries()) {
      let grossPaidCents = 0;
      let feePaidCents = 0;
      let netPaidCents = 0;
      let pendingCents = 0;
      let paidCount = 0;
      let unpaidCount = 0;
      let totalMinutes = 0;

      const svcMap = new Map<
        string,
        { name: string; count: number; revenueCents: number }
      >();
      const pmMap = new Map<
        string,
        {
          name: string;
          count: number;
          grossCents: number;
          feeCents: number;
          netCents: number;
        }
      >();
      const clientMap = new Map<string, BarberClientEntry>();

      for (const a of group.items) {
        const gross = a.paid
          ? Math.max(0, (a.priceCents || 0) - (a.discountCents || 0)) +
            (a.tipCents || 0)
          : a.priceCents || 0;
        totalMinutes += a.durationMinutes || 30;

        if (a.paid) {
          const fee =
            typeof a.feeCents === "number"
              ? a.feeCents
              : Math.round(gross * ((a.feePercent ?? 0) / 100));
          const net = Math.max(0, gross - fee);
          grossPaidCents += gross;
          feePaidCents += fee;
          netPaidCents += net;
          paidCount += 1;

          const pmName = a.paymentMethodName?.trim() || "Não informado (0%)";
          const pmPrev = pmMap.get(pmName) ?? {
            name: pmName,
            count: 0,
            grossCents: 0,
            feeCents: 0,
            netCents: 0,
          };
          pmPrev.count += 1;
          pmPrev.grossCents += gross;
          pmPrev.feeCents += fee;
          pmPrev.netCents += net;
          pmMap.set(pmName, pmPrev);
        } else {
          pendingCents += gross;
          unpaidCount += 1;
        }

        const names =
          Array.isArray(a.serviceNames) && a.serviceNames.length > 0
            ? a.serviceNames
            : [a.serviceName || "Atendimento"];
        const perItemRev = Math.round(gross / names.length);
        for (const sName of names) {
          const sPrev = svcMap.get(sName) ?? {
            name: sName,
            count: 0,
            revenueCents: 0,
          };
          sPrev.count += 1;
          sPrev.revenueCents += perItemRev;
          svcMap.set(sName, sPrev);
        }

        if (a.phone) {
          const reg = customersMap.get(a.phone);
          const displayName = reg?.name || a.customerName || "Cliente";
          const clientBarbers = barbersByClientPhone.get(a.phone);
          const isExclusive =
            Boolean(clientBarbers) &&
            clientBarbers!.size === 1 &&
            clientBarbers!.has(barberKey);

          const cPrev = clientMap.get(a.phone) ?? {
            phone: a.phone,
            name: displayName,
            cutsInPeriod: 0,
            paidSpentCents: 0,
            exclusive: isExclusive,
            lastDate: a.date,
          };
          cPrev.cutsInPeriod += 1;
          if (a.paid) cPrev.paidSpentCents += gross;
          if (a.date > cPrev.lastDate) cPrev.lastDate = a.date;
          if (reg) cPrev.name = reg.name;
          clientMap.set(a.phone, cPrev);
        }
      }

      totalShopNetCents += netPaidCents;

      const allClientsInPeriod = Array.from(clientMap.values()).sort((a, b) => {
        if (b.cutsInPeriod !== a.cutsInPeriod)
          return b.cutsInPeriod - a.cutsInPeriod;
        return b.paidSpentCents - a.paidSpentCents;
      });
      const exclusiveClients = allClientsInPeriod.filter((c) => c.exclusive);
      const uniqueClientsCount = allClientsInPeriod.length;
      const sharedClientsCount = uniqueClientsCount - exclusiveClients.length;

      let returningClientsCount = 0;
      for (const c of allClientsInPeriod) {
        const lifetimeWithBarber =
          visitsByBarberAndPhone.get(`${barberKey}::${c.phone}`) ?? 1;
        if (lifetimeWithBarber >= 2) returningClientsCount += 1;
      }

      const retentionPct =
        uniqueClientsCount > 0
          ? Math.round((returningClientsCount / uniqueClientsCount) * 100)
          : 0;

      rawList.push({
        barberKey,
        barberName: group.barberName,
        totalCount: group.items.length,
        paidCount,
        unpaidCount,
        grossPaidCents,
        feePaidCents,
        netPaidCents,
        pendingCents,
        avgTicketCents:
          paidCount > 0 ? Math.round(grossPaidCents / paidCount) : 0,
        totalMinutes,
        uniqueClientsCount,
        exclusiveClients,
        sharedClientsCount,
        returningClientsCount,
        retentionPct,
        allClientsInPeriod,
        topServices: Array.from(svcMap.values()).sort(
          (a, b) => b.count - a.count
        ),
        paymentBreakdown: Array.from(pmMap.values()).sort(
          (a, b) => b.netCents - a.netCents
        ),
      });
    }

    return rawList
      .map((r) => ({
        ...r,
        revenueSharePct:
          totalShopNetCents > 0
            ? Math.round((r.netPaidCents / totalShopNetCents) * 100)
            : 0,
      }))
      .sort((a, b) => {
        if (b.netPaidCents !== a.netPaidCents)
          return b.netPaidCents - a.netPaidCents;
        return b.totalCount - a.totalCount;
      });
  }, [confirmedInPeriod, allConfirmed, customersMap]);

  if (reports.length === 0) return null;

  const activeReport =
    reports.find((r) => r.barberKey === selectedBarberKey) ??
    (reports.length === 1 ? reports[0] : null);

  function handleCopySummary(r: BarberReport) {
    const topSvc = r.topServices[0]
      ? `${r.topServices[0].name} (${r.topServices[0].count}x)`
      : "—";
    const text = [
      `*Relatório do Barbeiro — ${r.barberName}* 💈`,
      `📅 Período: ${periodLabel}`,
      "",
      `💰 Líquido (Pago): *${formatPriceBRL(r.netPaidCents)}*`,
      `💵 Bruto (Pago): ${formatPriceBRL(r.grossPaidCents)}`,
      `📉 Taxas: -${formatPriceBRL(r.feePaidCents)}`,
      `⏳ Previsto (A receber): ${formatPriceBRL(r.pendingCents)}`,
      "",
      `✂️ Atendimentos: ${r.totalCount} (${r.paidCount} pagos)`,
      `🎟️ Ticket médio: ${formatPriceBRL(r.avgTicketCents)}`,
      `⏱️ Tempo em cadeira: ${formatDurationHours(r.totalMinutes)}`,
      `👥 Clientes únicos: ${r.uniqueClientsCount}`,
      `⭐ Clientes exclusivos (só com ele): ${r.exclusiveClients.length}`,
      `🔁 Taxa de retorno: ${r.retentionPct}%`,
      `🏆 Serviço mais feito: ${topSvc}`,
    ].join("\n");

    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(r.barberKey);
    setTimeout(() => setCopiedKey(null), 2200);
  }

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 sm:p-5 space-y-4 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/35 text-orange-400 flex items-center justify-center shrink-0">
            <Award className="w-4.5 h-4.5" />
          </div>
          <div>
            <h3 className="font-display text-lg uppercase tracking-wide text-white leading-tight">
              Relatório por Barbeiro
            </h3>
            <p className="text-[11px] text-zinc-400">
              Lucro bruto, líquido, taxas, clientes exclusivos e desempenho ({periodLabel})
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-zinc-400 px-2.5 py-1 rounded-full border border-zinc-800 bg-zinc-900/70">
          {reports.length}{" "}
          {reports.length === 1 ? "profissional" : "profissionais"}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {reports.map((r, idx) => {
          const isOpen = activeReport?.barberKey === r.barberKey;
          return (
            <div
              key={r.barberKey}
              onClick={() =>
                setSelectedBarberKey((curr) =>
                  curr === r.barberKey ? null : r.barberKey
                )
              }
              className={`rounded-2xl border p-4 space-y-3 transition cursor-pointer ${
                isOpen
                  ? "border-orange-500 bg-orange-500/10"
                  : "border-zinc-800 bg-zinc-900/50 hover:border-orange-500/50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? "bg-orange-500 text-zinc-950"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {r.barberName}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {r.paidCount} pagos • {r.totalCount} total •{" "}
                      {formatDurationHours(r.totalMinutes)}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-sm font-extrabold text-emerald-400">
                    {formatPriceBRL(r.netPaidCents)}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    Líquido ({r.revenueSharePct}%)
                  </p>
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-400 animate-bar-x"
                  style={{ width: `${Math.max(4, r.revenueSharePct)}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 px-2 py-1.5">
                  <p className="text-[10px] text-zinc-500">Bruto</p>
                  <p className="text-xs font-bold text-white">
                    {formatPriceBRL(r.grossPaidCents)}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 px-2 py-1.5">
                  <p className="text-[10px] text-zinc-500">Exclusivos</p>
                  <p className="text-xs font-bold text-orange-400">
                    {r.exclusiveClients.length}/{r.uniqueClientsCount}
                  </p>
                </div>
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 px-2 py-1.5">
                  <p className="text-[10px] text-zinc-500">Retorno</p>
                  <p className="text-xs font-bold text-emerald-400">
                    {r.retentionPct}%
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-0.5">
                <span>
                  Ticket médio:{" "}
                  <strong className="text-zinc-200">
                    {formatPriceBRL(r.avgTicketCents)}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 text-orange-400 font-semibold">
                  {isOpen ? "Ocultar Raio-X" : "Ver Raio-X"}
                  {isOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {activeReport && (
        <div className="rounded-2xl border border-orange-500/35 bg-zinc-900/40 p-4 sm:p-5 space-y-5 animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-400">
                Raio-X Individual
              </p>
              <h4 className="font-display text-xl uppercase tracking-wide text-white">
                {activeReport.barberName}
              </h4>
            </div>

            <button
              type="button"
              onClick={() => handleCopySummary(activeReport)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
            >
              {copiedKey === activeReport.barberKey ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Resumo Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copiar Resumo (WhatsApp)
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-emerald-500/30 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1">
                <DollarSign className="w-3 h-3" />
                Líquido (Pago)
              </p>
              <p className="font-display text-xl text-emerald-400 mt-1">
                {formatPriceBRL(activeReport.netPaidCents)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-orange-400" />
                Bruto (Pago)
              </p>
              <p className="font-display text-xl text-white mt-1">
                {formatPriceBRL(activeReport.grossPaidCents)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold flex items-center gap-1">
                <CreditCard className="w-3 h-3 text-red-400" />
                Taxas Pagas
              </p>
              <p className="font-display text-xl text-red-400 mt-1">
                -{formatPriceBRL(activeReport.feePaidCents)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-500/25 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-amber-400 font-bold flex items-center gap-1">
                <Clock className="w-3 h-3" />
                A Receber
              </p>
              <p className="font-display text-xl text-amber-400 mt-1">
                {formatPriceBRL(activeReport.pendingCents)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5 text-orange-400" />
                Serviços mais feitos por {activeReport.barberName}
              </p>
              {activeReport.topServices.length === 0 ? (
                <p className="text-xs text-zinc-500">Sem serviços no período.</p>
              ) : (
                <div className="space-y-2">
                  {activeReport.topServices.slice(0, 5).map((svc) => {
                    const max = activeReport.topServices[0]?.count || 1;
                    const pct = Math.round((svc.count / max) * 100);
                    return (
                      <div key={svc.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-200 truncate pr-2">
                            {svc.name}
                          </span>
                          <span className="text-zinc-400 shrink-0">
                            <strong className="text-white">{svc.count}x</strong> •{" "}
                            {formatPriceBRL(svc.revenueCents)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-orange-500 animate-bar-x"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-orange-400" />
                Pagamentos recebidos por {activeReport.barberName}
              </p>
              {activeReport.paymentBreakdown.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Nenhum pagamento confirmado no período.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeReport.paymentBreakdown.map((pm) => (
                    <div
                      key={pm.name}
                      className="rounded-lg border border-zinc-800/80 bg-zinc-900/60 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {pm.name}
                        </p>
                        <p className="text-[10px] text-zinc-400">
                          {pm.count}x • Bruto {formatPriceBRL(pm.grossCents)}
                          {pm.feeCents > 0
                            ? ` • Taxa -${formatPriceBRL(pm.feeCents)}`
                            : ""}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-400 shrink-0">
                        {formatPriceBRL(pm.netCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 text-orange-400" />
                <p className="text-xs font-bold text-white">
                  Carteira de Clientes de {activeReport.barberName}
                </p>
              </div>
              <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setClientListTab("exclusive")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    clientListTab === "exclusive"
                      ? "bg-orange-500 text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Exclusivos ({activeReport.exclusiveClients.length})
                </button>
                <button
                  type="button"
                  onClick={() => setClientListTab("all")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    clientListTab === "all"
                      ? "bg-orange-500 text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Todos ({activeReport.allClientsInPeriod.length})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-300">
                <UserCheck className="w-3 h-3" />
                {activeReport.exclusiveClients.length} cortam APENAS com{" "}
                {activeReport.barberName}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300">
                <Users className="w-3 h-3" />
                {activeReport.sharedClientsCount} também cortam com outros
              </span>
            </div>

            {(() => {
              const list =
                clientListTab === "exclusive"
                  ? activeReport.exclusiveClients
                  : activeReport.allClientsInPeriod;
              if (list.length === 0) {
                return (
                  <p className="text-xs text-zinc-500 text-center py-3">
                    Nenhum cliente nesta visualização para o período.
                  </p>
                );
              }
              return (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {list.map((c) => {
                    const waDigits = c.phone.replace(/\D/g, "");
                    return (
                      <div
                        key={c.phone}
                        className="rounded-lg border border-zinc-800/70 bg-zinc-900/50 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-white truncate">
                              {c.name}
                            </p>
                            {c.exclusive && (
                              <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-400 border border-orange-500/30 shrink-0">
                                Exclusivo
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-zinc-400">
                            {formatPhoneDisplay(c.phone)} • {c.cutsInPeriod}{" "}
                            {c.cutsInPeriod === 1 ? "atend." : "atends."} • Pago:{" "}
                            <strong className="text-emerald-400">
                              {formatPriceBRL(c.paidSpentCents)}
                            </strong>
                          </p>
                        </div>

                        <a
                          href={`https://wa.me/55${waDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Chamar no WhatsApp"
                          className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-950 text-emerald-400 hover:border-emerald-500/50 shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </section>
  );
}
