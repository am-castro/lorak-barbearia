import { BARBERSHOP_INFO, formatPriceBRL } from "@/config/barbershop";

export interface CalendarAppointmentData {
  id: string;
  customerName: string;
  serviceName: string;
  barberName: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  priceCents: number;
  notes?: string;
}

function toCompactDateTime(date: string, time: string): string {
  const cleanDate = date.replace(/-/g, "");
  const cleanTime = time.replace(/:/g, "") + "00";
  return `${cleanDate}T${cleanTime}`;
}

export function buildGoogleCalendarUrl(appt: CalendarAppointmentData): string {
  const start = toCompactDateTime(appt.date, appt.startTime);
  const end = toCompactDateTime(appt.date, appt.endTime);

  const title = `${BARBERSHOP_INFO.name} — ${appt.serviceName}`;
  const detailsLines = [
    `Serviço: ${appt.serviceName}`,
    `Profissional: ${appt.barberName}`,
    `Cliente: ${appt.customerName}`,
    `Valor estimado: ${formatPriceBRL(appt.priceCents)}`,
    appt.notes ? `Observação: ${appt.notes}` : null,
    "",
    `${BARBERSHOP_INFO.name} — ${BARBERSHOP_INFO.tagline}`,
  ].filter((line): line is string => line !== null);

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    ctz: BARBERSHOP_INFO.timezone,
    location: BARBERSHOP_INFO.address,
    details: detailsLines.join("\n"),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

export function buildIcsContent(appt: CalendarAppointmentData): string {
  const start = toCompactDateTime(appt.date, appt.startTime);
  const end = toCompactDateTime(appt.date, appt.endTime);
  const nowUtc = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const summary = `${BARBERSHOP_INFO.name} — ${appt.serviceName}`;
  const description = [
    `Serviço: ${appt.serviceName}`,
    `Profissional: ${appt.barberName}`,
    `Cliente: ${appt.customerName}`,
    `Valor estimado: ${formatPriceBRL(appt.priceCents)}`,
    appt.notes ? `Observação: ${appt.notes}` : null,
  ]
    .filter(Boolean)
    .join("\\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Lorak Barbearia//Agendamento//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VTIMEZONE",
    "TZID:America/Fortaleza",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    `UID:${appt.id}@lorakbarbearia.com.br`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART;TZID=America/Fortaleza:${start}`,
    `DTEND;TZID=America/Fortaleza:${end}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${escapeIcsText(BARBERSHOP_INFO.address)}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "TRIGGER:-PT30M",
    "ACTION:DISPLAY",
    `DESCRIPTION:Lembrete: seu horário na ${BARBERSHOP_INFO.name} começa em 30 minutos.`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}

export function downloadIcsFile(appt: CalendarAppointmentData): void {
  const ics = buildIcsContent(appt);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `lorak-barbearia-${appt.date}-${appt.startTime.replace(":", "h")}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
