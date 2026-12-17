"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Clock, ExternalLink, MapPin } from "lucide-react";
import { BARBERSHOP_INFO, OPENING_HOURS, type DaySchedule } from "@/config/barbershop";
import { getShopStatusNow, type ScheduleOverrides } from "@/lib/schedule";

export function BarbershopInfoSection() {
  const [hoursOpen, setHoursOpen] = useState(false);
  const [hours, setHours] = useState<DaySchedule[]>(OPENING_HOURS);
  const [status, setStatus] = useState<ReturnType<typeof getShopStatusNow> | null>(null);

  useEffect(() => {
    let active = true;
    setStatus(getShopStatusNow());
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.settings) {
          const settings = data.settings as ScheduleOverrides;
          if (Array.isArray(settings.openingHours)) {
            setHours(settings.openingHours);
          }
          setStatus(getShopStatusNow(settings));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 backdrop-blur-md p-5 sm:p-6 shadow-xl shadow-black/40">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <div className="relative shrink-0">
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border border-orange-500/30 bg-black shadow-lg shadow-orange-950/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-lorak.jpg"
              alt="Logo Lorak Barbearia"
              className="w-full h-full object-contain bg-black"
            />
          </div>
        </div>

        <div className="flex-1 text-center sm:text-left space-y-2.5">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide uppercase text-white">
              {BARBERSHOP_INFO.name}
            </h1>
            {status && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                  status.isOpen
                    ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    : "bg-zinc-800/80 text-zinc-400 border-zinc-700"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    status.isOpen ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
                  }`}
                />
                {status.statusText}
              </span>
            )}
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">
            {BARBERSHOP_INFO.mission}
          </p>

          <p className="text-xs font-medium text-orange-400 tracking-wide">
            {BARBERSHOP_INFO.tagline}
          </p>

          <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <a
              href={BARBERSHOP_INFO.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-orange-400 bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/40 px-3 py-1.5 rounded-lg transition"
            >
              <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
              <span>{BARBERSHOP_INFO.addressShort}</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>

            <button
              type="button"
              onClick={() => setHoursOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-orange-400 bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/40 px-3 py-1.5 rounded-lg transition cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-orange-500" />
              <span>{status ? `Hoje: ${status.todayHours}` : "Ver horários"}</span>
              {hoursOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {hoursOpen && (
        <div className="mt-4 pt-4 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
          {hours.map((day) => {
            const isToday = status ? day.dayOfWeek === status.todayDayOfWeek : false;
            return (
              <div
                key={day.dayOfWeek}
                className={`flex items-center justify-between px-3 py-1.5 rounded-lg ${
                  isToday
                    ? "bg-orange-500/10 border border-orange-500/30 text-orange-200 font-medium"
                    : "bg-zinc-900/50 text-zinc-400"
                }`}
              >
                <span>
                  {day.label} {isToday && "(hoje)"}
                </span>
                <span className={day.open ? "text-zinc-200" : "text-zinc-500"}>
                  {day.open && day.close ? `${day.open} - ${day.close}` : "Fechada"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
