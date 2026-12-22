"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Plus,
  User,
} from "lucide-react";
import {
  formatPriceBRL,
  type BarberProfile,
} from "@/config/barbershop";
import type { AppointmentRecord } from "@/lib/appointments-store";
import {
  formatDateBR,
  getFortalezaNow,
  minutesToTime,
  timeToMinutes,
} from "@/lib/schedule";

interface AgendaCalendarViewProps {
  appointments: AppointmentRecord[];
  barbers: BarberProfile[];
  selectedDate: string;
  onChangeDate: (isoDate: string) => void;
  selectedBarberId: string; // "all" or barber.id
  onChangeBarberId: (barberId: string) => void;
  onClickEmptySlot: (date: string, startTime: string, barberId?: string) => void;
  onClickAppointment: (appt: AppointmentRecord) => void;
  onClickPayment: (appt: AppointmentRecord) => void;
}

const HOUR_HEIGHT_PX = 84; // 1h = 84px (30min = 42px)
const SLOT_STEP_MIN = 30;

function addDaysToIso(iso: string, delta: number): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function getWeekdayLabel(iso: string): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return "";
  const names = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
  ];
  return names[dt.getUTCDay()] ?? "";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AgendaCalendarView({
  appointments,
  barbers,
  selectedDate,
  onChangeDate,
  selectedBarberId,
  onChangeBarberId,
  onClickEmptySlot,
  onClickAppointment,
  onClickPayment,
}: AgendaCalendarViewProps) {
  const [nowInfo, setNowInfo] = useState<{
    dateStr: string;
    timeStr: string;
    minutesNow: number;
  } | null>(null);

  useEffect(() => {
    const update = () => {
      const n = getFortalezaNow();
      setNowInfo({
        dateStr: n.dateStr,
        timeStr: n.timeStr,
        minutesNow: n.minutesNow,
      });
    };
    update();
    const timer = setInterval(update, 30_000);
    return () => clearInterval(timer);
  }, []);

  const activeBarbers = useMemo(
    () => barbers.filter((b) => b.active !== false),
    [barbers]
  );

  // Agendamentos do dia (excluindo cancelados/recusados)
  const dayAppointments = useMemo(() => {
    return appointments
      .filter(
        (a) =>
          a.date === selectedDate &&
          a.status !== "cancelled" &&
          a.status !== "rejected" &&
          (selectedBarberId === "all" || a.barberId === selectedBarberId)
      )
      .sort((a, b) => {
        const diff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
        if (diff !== 0) return diff;
        return (b.durationMinutes || 30) - (a.durationMinutes || 30);
      });
  }, [appointments, selectedDate, selectedBarberId]);

  // Layout em cascata / lado a lado para horários sobrepostos (estilo Google Calendar)
  const laidOutAppointments = useMemo(() => {
    interface PositionedItem {
      appt: AppointmentRecord;
      startMin: number;
      endMin: number;
      leftPct: number;
      widthPct: number;
      zIndex: number;
      isCascaded: boolean;
      isNarrow: boolean;
    }

    const items = dayAppointments.map((appt) => {
      const s = timeToMinutes(appt.startTime);
      const e = s + Math.max(20, appt.durationMinutes || 30);
      return { appt, startMin: s, endMin: e };
    });

    const result: PositionedItem[] = [];
    let cluster: typeof items = [];
    let clusterEnd = -1;

    const flushCluster = () => {
      if (cluster.length === 0) return;
      if (cluster.length === 1) {
        const only = cluster[0];
        result.push({
          ...only,
          leftPct: 0,
          widthPct: 100,
          zIndex: 20,
          isCascaded: false,
          isNarrow: false,
        });
        cluster = [];
        clusterEnd = -1;
        return;
      }

      const colEnds: number[] = [];
      const assigned: Array<{
        appt: AppointmentRecord;
        startMin: number;
        endMin: number;
        col: number;
      }> = [];

      for (const item of cluster) {
        let colIdx = colEnds.findIndex((end) => end <= item.startMin);
        if (colIdx === -1) {
          colIdx = colEnds.length;
          colEnds.push(item.endMin);
        } else {
          colEnds[colIdx] = item.endMin;
        }
        assigned.push({ ...item, col: colIdx });
      }

      const totalCols = Math.max(1, colEnds.length);

      for (const a of assigned) {
        const hasSimultaneousPeer = assigned.some(
          (other) =>
            other.appt.id !== a.appt.id &&
            Math.abs(other.startMin - a.startMin) < 15 &&
            other.startMin < a.endMin &&
            other.endMin > a.startMin
        );

        if (hasSimultaneousPeer) {
          const widthPct = 100 / totalCols;
          const leftPct = a.col * widthPct;
          result.push({
            appt: a.appt,
            startMin: a.startMin,
            endMin: a.endMin,
            leftPct,
            widthPct,
            zIndex: 20 + a.col,
            isCascaded: a.col > 0,
            isNarrow: totalCols > 1,
          });
        } else if (a.col === 0) {
          result.push({
            appt: a.appt,
            startMin: a.startMin,
            endMin: a.endMin,
            leftPct: 0,
            widthPct: 100,
            zIndex: 20,
            isCascaded: false,
            isNarrow: false,
          });
        } else {
          const step = Math.min(46, Math.round(46 / Math.max(1, totalCols - 1)));
          const leftPct = Math.min(56, a.col * step);
          const widthPct = 100 - leftPct;
          result.push({
            appt: a.appt,
            startMin: a.startMin,
            endMin: a.endMin,
            leftPct,
            widthPct,
            zIndex: 22 + a.col * 2,
            isCascaded: true,
            isNarrow: widthPct < 60,
          });
        }
      }
      cluster = [];
      clusterEnd = -1;
    };

    for (const item of items) {
      if (cluster.length === 0 || item.startMin < clusterEnd) {
        cluster.push(item);
        if (item.endMin > clusterEnd) clusterEnd = item.endMin;
      } else {
        flushCluster();
        cluster.push(item);
        clusterEnd = item.endMin;
      }
    }
    flushCluster();

    return result;
  }, [dayAppointments]);

  // Calcula faixa de horas visível (padrão 08:00 às 20:00, expandindo se houver horário fora)
  const { startHour, endHour } = useMemo(() => {
    let minH = 8;
    let maxH = 20;
    for (const a of dayAppointments) {
      const sH = Math.floor(timeToMinutes(a.startTime) / 60);
      const eH = Math.ceil(
        (timeToMinutes(a.startTime) + Math.max(15, a.durationMinutes || 30)) / 60
      );
      if (sH < minH) minH = Math.max(0, sH);
      if (eH > maxH) maxH = Math.min(24, eH);
    }
    return { startHour: minH, endHour: maxH };
  }, [dayAppointments]);

  const startMin = startHour * 60;
  const endMin = endHour * 60;
  const totalHeightPx = (endHour - startHour) * HOUR_HEIGHT_PX;

  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = startHour; h < endHour; h++) arr.push(h);
    return arr;
  }, [startHour, endHour]);

  const emptySlots = useMemo(() => {
    const list: string[] = [];
    for (let m = startMin; m < endMin; m += SLOT_STEP_MIN) {
      const slotEnd = m + SLOT_STEP_MIN;
      const isOccupied = dayAppointments.some((a) => {
        const aStart = timeToMinutes(a.startTime);
        const aEnd = aStart + Math.max(15, a.durationMinutes || 30);
        return m < aEnd && slotEnd > aStart;
      });
      if (!isOccupied) {
        list.push(minutesToTime(m));
      }
    }
    return list;
  }, [startMin, endMin, dayAppointments]);

  const selectedBarberObj = activeBarbers.find(
    (b) => b.id === selectedBarberId
  );

  const isViewingToday = nowInfo?.dateStr === selectedDate;
  const showNowLine =
    isViewingToday &&
    nowInfo !== null &&
    nowInfo.minutesNow >= startMin &&
    nowInfo.minutesNow <= endMin;
  const nowLineTopPx = showNowLine && nowInfo
    ? ((nowInfo.minutesNow - startMin) / 60) * HOUR_HEIGHT_PX
    : 0;

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-950 overflow-hidden shadow-xl">
      {/* Cabeçalho do Calendário: Profissional + Data + Seletor de Barbeiro */}
      <div className="p-3.5 sm:p-4 border-b border-zinc-800 bg-zinc-900/50 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-400 font-extrabold text-xs flex items-center justify-center shrink-0">
              {selectedBarberObj ? (
                getInitials(selectedBarberObj.name)
              ) : (
                <CalendarIcon className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">
                {selectedBarberObj ? selectedBarberObj.name : "Todos os Barbeiros"}
              </p>
              <p className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                {getWeekdayLabel(selectedDate)} • {formatDateBR(selectedDate)} (
                {dayAppointments.length}{" "}
                {dayAppointments.length === 1 ? "atendimento" : "atendimentos"})
              </p>
            </div>
          </div>

          {/* Navegação de Data */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeDate(addDaysToIso(selectedDate, -1))}
              className="p-2 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-orange-500/50 hover:text-white cursor-pointer transition"
              title="Dia anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value);
              }}
              className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
            />
            <button
              type="button"
              onClick={() => onChangeDate(addDaysToIso(selectedDate, 1))}
              className="p-2 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-orange-500/50 hover:text-white cursor-pointer transition"
              title="Próximo dia"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {nowInfo && selectedDate !== nowInfo.dateStr && (
              <button
                type="button"
                onClick={() => onChangeDate(nowInfo.dateStr)}
                className="px-2.5 py-1.5 rounded-xl border border-orange-500/40 bg-orange-500/15 text-[11px] font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
              >
                Hoje
              </button>
            )}
          </div>
        </div>

        {/* Pills de Barbeiros (igual ao topo direito do print!) */}
        {activeBarbers.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeBarberId("all")}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                selectedBarberId === "all"
                  ? "bg-orange-500 text-zinc-950 border-orange-500"
                  : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white"
              }`}
            >
              Todos
            </button>
            {activeBarbers.map((b) => {
              const active = selectedBarberId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onChangeBarberId(b.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "bg-orange-500 text-zinc-950 border-orange-500"
                      : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-orange-500/50"
                  }`}
                >
                  <User className="w-3 h-3" />
                  {b.name.split(" ")[0]}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Grade de Horários (Timeline Vertical) */}
      <div className="overflow-y-auto max-h-[70vh] relative">
        <div
          className="relative flex"
          style={{ height: `${totalHeightPx}px` }}
        >
          {/* Coluna de Horas (Esquerda) */}
          <div className="w-14 sm:w-16 shrink-0 border-r border-zinc-800/80 bg-zinc-950/90 relative select-none">
            {hours.map((h) => {
              const top = (h - startHour) * HOUR_HEIGHT_PX;
              return (
                <div
                  key={h}
                  style={{ top: `${top}px`, height: `${HOUR_HEIGHT_PX}px` }}
                  className="absolute inset-x-0 flex items-start justify-end pr-2 pt-1 text-[11px] font-mono text-zinc-500"
                >
                  {String(h).padStart(2, "0")}:00
                </div>
              );
            })}
          </div>

          {/* Área Principal da Timeline */}
          <div className="flex-1 relative">
            {/* Linhas horizontais de cada hora e meia hora */}
            {hours.map((h) => {
              const top = (h - startHour) * HOUR_HEIGHT_PX;
              return (
                <div
                  key={h}
                  style={{ top: `${top}px`, height: `${HOUR_HEIGHT_PX}px` }}
                  className="absolute inset-x-0 border-t border-zinc-800/70 pointer-events-none"
                >
                  <div
                    style={{ top: `${HOUR_HEIGHT_PX / 2}px` }}
                    className="absolute inset-x-0 border-t border-dashed border-zinc-800/35"
                  />
                </div>
              );
            })}

            {/* Faixas clicáveis para horários livres ("+ Agendar às HH:MM") */}
            {emptySlots.map((slot) => {
              const slotMin = timeToMinutes(slot);
              const top = ((slotMin - startMin) / 60) * HOUR_HEIGHT_PX;
              const height = (SLOT_STEP_MIN / 60) * HOUR_HEIGHT_PX;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() =>
                    onClickEmptySlot(
                      selectedDate,
                      slot,
                      selectedBarberId !== "all" ? selectedBarberId : undefined
                    )
                  }
                  style={{ top: `${top}px`, height: `${height}px` }}
                  className="group absolute inset-x-1.5 rounded-lg flex items-center px-3 text-left transition hover:bg-orange-500/10 border border-transparent hover:border-orange-500/30 cursor-pointer z-10"
                >
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-400/75 group-hover:text-orange-300 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 transition">
                    <Plus className="w-3 h-3 stroke-[3]" />
                    Agendar às {slot}
                  </span>
                </button>
              );
            })}

            {/* Blocos de Agendamentos (em cascata / lado a lado estilo Google Agenda) */}
            {laidOutAppointments.map(({ appt, startMin: aStart, leftPct, widthPct, zIndex, isCascaded, isNarrow }) => {
              const dur = Math.max(20, appt.durationMinutes || 30);
              const top = ((aStart - startMin) / 60) * HOUR_HEIGHT_PX + 2;
              const height = Math.max(
                36,
                (dur / 60) * HOUR_HEIGHT_PX - 4
              );
              const isCompact = height < 54;
              const isPending = appt.status === "pending";
              const isWalkIn = appt.origin === "walkin";
              const totalWithTip =
                Math.max(0, (appt.priceCents || 0) - (appt.paid ? appt.discountCents || 0 : 0)) +
                (appt.paid ? appt.tipCents || 0 : 0);

              const cardStyle = isPending
                ? "border-amber-500/55 bg-[#1a160c] border-l-amber-400"
                : isWalkIn
                  ? "border-violet-500/55 bg-[#171124] border-l-violet-400"
                  : "border-emerald-500/45 bg-[#0d1c17] border-l-emerald-400";

              return (
                <div
                  key={appt.id}
                  onClick={() => onClickAppointment(appt)}
                  style={{
                    top: `${top}px`,
                    height: `${height}px`,
                    left: `calc(${leftPct}% + 4px)`,
                    width: `calc(${widthPct}% - 8px)`,
                    zIndex,
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onClickAppointment(appt);
                    }
                  }}
                  className={`absolute rounded-xl border border-l-4 ${
                    isNarrow ? "px-2 py-1" : "px-3 py-1.5"
                  } ${
                    isCascaded ? "ring-2 ring-zinc-950 shadow-xl" : "shadow-md"
                  } flex items-start justify-between gap-1.5 overflow-hidden cursor-pointer hover:brightness-110 hover:!z-40 transition ${cardStyle}`}
                >
                  <div className="min-w-0 flex-1">
                    {isCompact ? (
                      <p className="text-xs text-white truncate leading-tight">
                        <span className="font-mono text-[11px] text-zinc-400 mr-1.5">
                          {appt.startTime}–{appt.endTime}
                        </span>
                        <strong className="font-bold">{appt.customerName}</strong>
                        <span className="text-zinc-400 ml-1.5 text-[11px]">
                          {appt.serviceName}
                        </span>
                      </p>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-mono text-zinc-400">
                            {appt.startTime} – {appt.endTime}
                          </span>
                          <span
                            className={`inline-flex items-center gap-0.5 font-bold ${
                              isPending
                                ? "text-amber-300"
                                : isWalkIn
                                  ? "text-violet-300"
                                  : "text-emerald-400"
                            }`}
                          >
                            <Check className="w-3 h-3" />
                            {isPending
                              ? "Pendente"
                              : isWalkIn
                                ? "Avulso"
                                : "Confirmado"}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-white truncate leading-tight">
                          {appt.customerName}
                        </p>
                        <p className="text-[11px] text-zinc-300 truncate leading-tight">
                          {appt.serviceName}
                          {selectedBarberId === "all" && appt.barberName
                            ? ` • ${appt.barberName}`
                            : ""}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Pill de Preço / Pagamento (igual ao print!) */}
                  {totalWithTip > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClickPayment(appt);
                      }}
                      title={
                        appt.paid
                          ? "Pago (clique para modificar pagamento ou gorjeta)"
                          : "A pagar (clique para marcar como pago)"
                      }
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                        appt.paid
                          ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                          : "bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-orange-500"
                      }`}
                    >
                      <DollarSign className="w-3 h-3" />
                      {formatPriceBRL(totalWithTip)}
                    </button>
                  )}
                </div>
              );
            })}

            {/* Linha vermelha do horário atual (igual ao print!) */}
            {showNowLine && nowInfo && (
              <div
                style={{ top: `${nowLineTopPx}px` }}
                className="absolute inset-x-0 z-30 pointer-events-none flex items-center"
              >
                <span className="-ml-14 sm:-ml-16 px-1.5 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-extrabold font-mono shadow-lg">
                  {nowInfo.timeStr}
                </span>
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1 shrink-0 shadow" />
                <div className="flex-1 h-[2px] bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Rodapé com legenda */}
      <div className="px-4 py-2.5 border-t border-zinc-800 bg-zinc-900/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
            Pago
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-zinc-700 border border-zinc-600 inline-block" />
            A pagar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-violet-500 inline-block" />
            Avulso
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-zinc-500">
          <Clock className="w-3 h-3" />
          Toque em um horário vago para agendar • no valor para pagar • no card para editar
        </span>
      </div>
    </div>
  );
}
