"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { OPENING_HOURS, type DaySchedule } from "@/config/barbershop";
import { getShopStatusNow, type ScheduleOverrides } from "@/lib/schedule";

export function LiveStatusPill() {
  const [status, setStatus] = useState<ReturnType<typeof getShopStatusNow> | null>(null);

  useEffect(() => {
    let active = true;
    setStatus(getShopStatusNow());
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.settings) {
          setStatus(getShopStatusNow(data.settings as ScheduleOverrides));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!status) {
    return (
      <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border border-zinc-800 bg-zinc-900/80 text-zinc-400">
        <Clock className="w-3.5 h-3.5 text-orange-500" />
        Fortaleza - CE
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
        status.isOpen
          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/35"
          : "bg-zinc-900/90 text-zinc-300 border-zinc-700"
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          status.isOpen ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
        }`}
      />
      {status.statusText} • {status.todayHours}
    </span>
  );
}

export function OpeningHoursGrid() {
  const [todayDayOfWeek, setTodayDayOfWeek] = useState<number | null>(null);
  const [hours, setHours] = useState<DaySchedule[]>(OPENING_HOURS);

  useEffect(() => {
    let active = true;
    setTodayDayOfWeek(getShopStatusNow().todayDayOfWeek);
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.settings?.openingHours)) {
          setHours(data.settings.openingHours);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-2">
      {hours.map((day) => {
        const isToday = todayDayOfWeek === day.dayOfWeek;
        return (
          <div
            key={day.dayOfWeek}
            className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm border transition ${
              isToday
                ? "bg-orange-500/12 border-orange-500/40 text-orange-100 font-semibold"
                : "bg-zinc-900/60 border-zinc-800/70 text-zinc-300"
            }`}
          >
            <span className="flex items-center gap-2">
              {day.label}
              {isToday && (
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500 text-zinc-950 font-bold">
                  Hoje
                </span>
              )}
            </span>
            <span className={day.open ? "text-white font-medium" : "text-zinc-500"}>
              {day.open && day.close ? `${day.open} – ${day.close}` : "Fechada"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
