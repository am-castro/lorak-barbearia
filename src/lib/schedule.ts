import {
  BARBERSHOP_INFO,
  OPENING_HOURS,
  getActiveBarbers,
  type DaySchedule,
} from "@/config/barbershop";

export interface ExistingSlotAppointment {
  barberId: string;
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  status: string;
}

export interface AvailableDateOption {
  date: string; // "YYYY-MM-DD"
  dayOfWeek: number;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
  isToday: boolean;
  open: string;
  close: string;
}

export interface TimeSlotOption {
  time: string; // "HH:MM"
  endTime: string; // "HH:MM"
  available: boolean;
  availableBarberIds: string[];
}

export interface ScheduleOverrides {
  openingHours?: DaySchedule[];
  slotIntervalMinutes?: number;
  blockedDates?: string[];
  dateOverrides?: Record<string, { open: string; close: string }>;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getFortalezaNow(): {
  dateStr: string;
  timeStr: string;
  minutesNow: number;
  dayOfWeek: number;
} {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BARBERSHOP_INFO.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));

  const dateStr = `${year}-${month}-${day}`;
  const timeStr = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();

  return {
    dateStr,
    timeStr,
    minutesNow: hour * 60 + minute,
    dayOfWeek,
  };
}

export function getScheduleForDayOfWeek(
  dayOfWeek: number,
  openingHours: DaySchedule[] = OPENING_HOURS
): DaySchedule {
  return (
    openingHours.find((d) => d.dayOfWeek === dayOfWeek) ?? {
      dayOfWeek,
      label: "",
      shortLabel: "",
      open: null,
      close: null,
    }
  );
}

export function getScheduleForDate(
  dateStr: string,
  overrides?: ScheduleOverrides
): DaySchedule {
  const dayOfWeek = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
  const schedule = getScheduleForDayOfWeek(
    dayOfWeek,
    overrides?.openingHours ?? OPENING_HOURS
  );
  if (overrides?.blockedDates?.includes(dateStr)) {
    return { ...schedule, open: null, close: null };
  }
  const special = overrides?.dateOverrides?.[dateStr];
  if (special && special.open && special.close && special.open < special.close) {
    return { ...schedule, open: special.open, close: special.close };
  }
  return schedule;
}

export function getShopStatusNow(overrides?: ScheduleOverrides): {
  isOpen: boolean;
  statusText: string;
  todayHours: string;
  todayDayOfWeek: number;
} {
  const { dateStr, dayOfWeek, minutesNow } = getFortalezaNow();
  const today = getScheduleForDate(dateStr, overrides);

  if (!today.open || !today.close) {
    return {
      isOpen: false,
      statusText: "Fechada hoje",
      todayHours: "Fechada",
      todayDayOfWeek: dayOfWeek,
    };
  }

  const openMin = timeToMinutes(today.open);
  const closeMin = timeToMinutes(today.close);
  const isOpen = minutesNow >= openMin && minutesNow < closeMin;

  return {
    isOpen,
    statusText: isOpen
      ? "Aberta agora"
      : minutesNow < openMin
        ? `Abre às ${today.open}`
        : "Fechada agora",
    todayHours: `${today.open} - ${today.close}`,
    todayDayOfWeek: dayOfWeek,
  };
}

export function getUpcomingOpenDates(
  daysAhead = 21,
  overrides?: ScheduleOverrides
): AvailableDateOption[] {
  const { dateStr: todayStr } = getFortalezaNow();
  const baseDate = new Date(`${todayStr}T12:00:00Z`);
  const result: AvailableDateOption[] = [];

  const monthNames = [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ];

  for (let i = 0; i < daysAhead; i++) {
    const d = new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const dayOfWeek = d.getUTCDay();
    const schedule = getScheduleForDate(dateStr, overrides);

    if (!schedule.open || !schedule.close) continue;

    result.push({
      date: dateStr,
      dayOfWeek,
      weekdayShort: schedule.shortLabel,
      dayNumber: dd,
      monthShort: monthNames[d.getUTCMonth()],
      isToday: i === 0,
      open: schedule.open,
      close: schedule.close,
    });
  }

  return result;
}

export function generateTimeSlots(
  dateStr: string,
  durationMinutes: number,
  existingAppointments: ExistingSlotAppointment[],
  requestedBarberId: string,
  overrides?: ScheduleOverrides,
  customActiveBarberIds?: string[]
): TimeSlotOption[] {
  const schedule = getScheduleForDate(dateStr, overrides);
  if (!schedule.open || !schedule.close) {
    return [];
  }

  const activeIds =
    customActiveBarberIds !== undefined
      ? customActiveBarberIds
      : getActiveBarbers().map((b) => b.id);

  // If no barbers are configured at all, use a single virtual "geral" slot track
  const effectiveBarberIds = activeIds.length > 0 ? activeIds : ["geral"];

  const targetBarberIds =
    requestedBarberId === "any" || requestedBarberId === "" || activeIds.length === 0
      ? effectiveBarberIds
      : effectiveBarberIds.filter((id) => id === requestedBarberId);

  if (targetBarberIds.length === 0) {
    return [];
  }

  const openMin = timeToMinutes(schedule.open);
  const closeMin = timeToMinutes(schedule.close);
  const interval =
    overrides?.slotIntervalMinutes ?? BARBERSHOP_INFO.slotIntervalMinutes;

  const { dateStr: todayStr, minutesNow } = getFortalezaNow();
  const isToday = dateStr === todayStr;
  const minAllowedStart = isToday ? minutesNow + 15 : 0;

  const activeAppointments = existingAppointments.filter(
    (a) => a.status === "confirmed" || a.status === "pending"
  );

  const slots: TimeSlotOption[] = [];

  for (let start = openMin; start + durationMinutes <= closeMin; start += interval) {
    const end = start + durationMinutes;
    const isPast = start < minAllowedStart;

    const freeBarbers = isPast
      ? []
      : targetBarberIds.filter((barberId) => {
          const barberAppts = activeAppointments.filter(
            (a) => a.barberId === barberId
          );
          return !barberAppts.some((a) => {
            const aStart = timeToMinutes(a.startTime);
            const aEnd = timeToMinutes(a.endTime);
            return start < aEnd && end > aStart;
          });
        });

    slots.push({
      time: minutesToTime(start),
      endTime: minutesToTime(end),
      available: freeBarbers.length > 0,
      availableBarberIds: freeBarbers,
    });
  }

  return slots;
}

export function formatDateBR(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  const schedule = getScheduleForDate(dateStr);
  return `${schedule.label}, ${d}/${m}/${y}`;
}

export function isAppointmentInPast(dateStr: string, endTime: string): boolean {
  const { dateStr: todayStr, minutesNow } = getFortalezaNow();
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  return timeToMinutes(endTime) <= minutesNow;
}
