"use client";

import { CalendarPlus, Download } from "lucide-react";
import {
  buildGoogleCalendarUrl,
  downloadIcsFile,
  type CalendarAppointmentData,
} from "@/lib/calendar";

interface CalendarButtonsProps {
  appointment: CalendarAppointmentData;
  compact?: boolean;
}

export function CalendarButtons({
  appointment,
  compact = false,
}: CalendarButtonsProps) {
  const googleUrl = buildGoogleCalendarUrl(appointment);

  return (
    <div
      className={`flex flex-wrap gap-2.5 ${compact ? "pt-1" : "pt-2"}`}
    >
      <a
        href={googleUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 text-zinc-950 font-semibold hover:bg-orange-400 active:scale-[0.99] transition ${
          compact ? "px-3.5 py-2 text-xs" : "px-4 py-2.5 text-sm flex-1 min-w-[190px]"
        }`}
      >
        <CalendarPlus className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
        Google Agenda
      </a>

      <button
        type="button"
        onClick={() => downloadIcsFile(appointment)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/90 text-zinc-100 font-medium hover:border-orange-500/60 hover:text-orange-300 active:scale-[0.99] transition cursor-pointer ${
          compact ? "px-3.5 py-2 text-xs" : "px-4 py-2.5 text-sm flex-1 min-w-[190px]"
        }`}
      >
        <Download className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
        Apple / Outlook (.ics)
      </button>
    </div>
  );
}
