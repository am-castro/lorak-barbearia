import { formatPhoneDisplay, normalizePhone } from "@/lib/phone";

export interface WhatsAppBookingPayload {
  customerName: string;
  phone: string;
  serviceName?: string;
  barberName?: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  notes?: string;
}

export interface ParsedWhatsAppBooking {
  matched: boolean;
  error?: string;
  customerName: string;
  phone: string;
  serviceName: string;
  barberName: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  notes: string;
}

function isoDateToBR(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function buildWhatsAppBookingMessage(
  data: WhatsAppBookingPayload
): string {
  const lines = [
    "*SOLICITAÇÃO DE AGENDAMENTO — LORAK BARBEARIA*",
    `Cliente: ${data.customerName.trim()}`,
    `Telefone: ${formatPhoneDisplay(data.phone)}`,
    data.serviceName ? `Serviço: ${data.serviceName.trim()}` : null,
    data.barberName ? `Profissional: ${data.barberName.trim()}` : null,
    `Data: ${isoDateToBR(data.date)}`,
    `Horário: ${data.startTime}`,
    data.notes?.trim() ? `Obs: ${data.notes.trim()}` : null,
  ].filter((line): line is string => line !== null);

  return lines.join("\n");
}

export function buildWhatsAppUrl(
  barbershopPhone: string,
  message: string
): string {
  const digits = normalizePhone(barbershopPhone);
  const encoded = encodeURIComponent(message);
  if (digits.length >= 10) {
    return `https://wa.me/55${digits}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

function extractField(text: string, labels: string[]): string {
  for (const label of labels) {
    const regex = new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, "im");
    const match = text.match(regex);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return "";
}

function parseBrDateToIso(raw: string): string {
  const m = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) {
    const iso = raw.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
    return "";
  }
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return "";
  }
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseTimeToHHMM(raw: string): string {
  const m = raw.match(/(\d{1,2})[:hH](\d{2})/);
  if (!m) return "";
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function parseWhatsAppBookingMessage(
  rawText: string
): ParsedWhatsAppBooking {
  const text = rawText.replace(/\r\n/g, "\n").trim();

  const customerName = extractField(text, ["Cliente", "Nome"]);
  const rawPhone = extractField(text, ["Telefone", "WhatsApp", "Celular"]);
  const phone = normalizePhone(rawPhone);
  const serviceName = extractField(text, ["Serviço", "Servico"]);
  const barberName = extractField(text, ["Profissional", "Barbeiro", "Barbeira"]);
  const rawDate = extractField(text, ["Data"]);
  const date = parseBrDateToIso(rawDate);
  const rawTime = extractField(text, ["Horário", "Horario", "Hora"]);
  const startTime = parseTimeToHHMM(rawTime);
  const notes = extractField(text, ["Obs", "Observação", "Observacao"]);

  const missing: string[] = [];
  if (!customerName) missing.push("Cliente");
  if (!date) missing.push("Data");
  if (!startTime) missing.push("Horário");

  if (missing.length > 0) {
    return {
      matched: false,
      error: `O padrão da mensagem não bate com o formato do site (não foi possível identificar: ${missing.join(", ")}). Faça o cadastro do horário manualmente abaixo.`,
      customerName,
      phone,
      serviceName,
      barberName,
      date,
      startTime,
      notes,
    };
  }

  return {
    matched: true,
    customerName,
    phone,
    serviceName,
    barberName,
    date,
    startTime,
    notes,
  };
}
