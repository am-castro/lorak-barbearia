import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  BARBERSHOP_INFO,
  DEFAULT_PAYMENT_METHODS,
  OPENING_HOURS,
  type DaySchedule,
  type PaymentMethodConfig,
} from "@/config/barbershop";
import { getFirestoreDb } from "@/lib/firebase";
import {
  DEFAULT_MESSAGE_TEMPLATES,
  type MessageTemplatesConfig,
} from "@/lib/message-templates";

export type { PaymentMethodConfig };
export { DEFAULT_PAYMENT_METHODS };

export interface DateScheduleOverride {
  open: string; // "HH:MM"
  close: string; // "HH:MM"
}

export interface BarbershopScheduleSettings {
  openingHours: DaySchedule[];
  slotIntervalMinutes: number;
  blockedDates: string[]; // ["YYYY-MM-DD"]
  dateOverrides: Record<string, DateScheduleOverride>; // { "YYYY-MM-DD": { open, close } }
  whatsappPhone: string; // digits only (DDD + number), e.g. "85997464664"
  inactiveAlertMonths: number; // default 2 meses
  messageTemplates: MessageTemplatesConfig;
  paymentMethods: PaymentMethodConfig[];
  lastDriveBackupAt?: string;
  lastDriveBackupEmail?: string;
  lastDriveBackupUrl?: string;
  updatedAt?: string;
}

const SETTINGS_COLLECTION = "settings";
const SCHEDULE_DOC_ID = "schedule";
const LOCAL_SETTINGS_PATH = path.join(process.cwd(), ".local-settings.json");
export const DEFAULT_BARBERSHOP_WHATSAPP = "85997464664";

export function getDefaultScheduleSettings(): BarbershopScheduleSettings {
  return {
    openingHours: OPENING_HOURS.map((d) => ({ ...d })),
    slotIntervalMinutes: BARBERSHOP_INFO.slotIntervalMinutes,
    blockedDates: [],
    dateOverrides: {},
    whatsappPhone: DEFAULT_BARBERSHOP_WHATSAPP,
    inactiveAlertMonths: 2,
    messageTemplates: { ...DEFAULT_MESSAGE_TEMPLATES },
    paymentMethods: DEFAULT_PAYMENT_METHODS.map((p) => ({ ...p })),
  };
}

function sanitizeSettings(raw: Partial<BarbershopScheduleSettings>): BarbershopScheduleSettings {
  const defaults = getDefaultScheduleSettings();

  const openingHours: DaySchedule[] = defaults.openingHours.map((defDay) => {
    const incoming = Array.isArray(raw.openingHours)
      ? raw.openingHours.find((d) => d.dayOfWeek === defDay.dayOfWeek)
      : undefined;
    if (!incoming) return defDay;

    const validTime = (t: unknown): string | null =>
      typeof t === "string" && /^\d{2}:\d{2}$/.test(t) ? t : null;

    const open = validTime(incoming.open);
    const close = validTime(incoming.close);

    return {
      dayOfWeek: defDay.dayOfWeek,
      label: defDay.label,
      shortLabel: defDay.shortLabel,
      open: open && close ? open : null,
      close: open && close ? close : null,
    };
  });

  const intervalNum = Number(raw.slotIntervalMinutes);
  const slotIntervalMinutes =
    Number.isFinite(intervalNum) && intervalNum >= 10 && intervalNum <= 120
      ? Math.round(intervalNum)
      : defaults.slotIntervalMinutes;

  const blockedDates = Array.isArray(raw.blockedDates)
    ? Array.from(
        new Set(
          raw.blockedDates.filter(
            (d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
          )
        )
      ).sort()
    : [];

  const dateOverrides: Record<string, DateScheduleOverride> = {};
  if (raw.dateOverrides && typeof raw.dateOverrides === "object") {
    for (const [k, v] of Object.entries(raw.dateOverrides)) {
      if (
        /^\d{4}-\d{2}-\d{2}$/.test(k) &&
        v &&
        typeof v === "object" &&
        typeof v.open === "string" &&
        typeof v.close === "string" &&
        /^\d{2}:\d{2}$/.test(v.open) &&
        /^\d{2}:\d{2}$/.test(v.close) &&
        v.open < v.close
      ) {
        dateOverrides[k] = { open: v.open, close: v.close };
      }
    }
  }

  const rawWa = typeof raw.whatsappPhone === "string" ? raw.whatsappPhone.replace(/\D/g, "") : "";
  const cleanedWa =
    rawWa.startsWith("55") && rawWa.length >= 12 ? rawWa.slice(2, 13) : rawWa.slice(0, 11);
  const whatsappPhone = cleanedWa.length >= 10 ? cleanedWa : DEFAULT_BARBERSHOP_WHATSAPP;

  const inactiveRaw = Number(raw.inactiveAlertMonths);
  const inactiveAlertMonths =
    Number.isFinite(inactiveRaw) && inactiveRaw >= 1 && inactiveRaw <= 24
      ? Math.round(inactiveRaw)
      : defaults.inactiveAlertMonths;

  const rawTpl = raw.messageTemplates;
  const cleanTpl = (val: unknown, fallback: string): string =>
    typeof val === "string" && val.trim().length > 0
      ? val.trim().slice(0, 800)
      : fallback;

  const messageTemplates: MessageTemplatesConfig = {
    inactiveClient: cleanTpl(
      rawTpl?.inactiveClient,
      DEFAULT_MESSAGE_TEMPLATES.inactiveClient
    ),
    loyalClient: cleanTpl(
      rawTpl?.loyalClient,
      DEFAULT_MESSAGE_TEMPLATES.loyalClient
    ),
    appointmentConfirm: cleanTpl(
      rawTpl?.appointmentConfirm,
      DEFAULT_MESSAGE_TEMPLATES.appointmentConfirm
    ),
    birthdayClient: cleanTpl(
      rawTpl?.birthdayClient,
      DEFAULT_MESSAGE_TEMPLATES.birthdayClient
    ),
  };

  const paymentMethods: PaymentMethodConfig[] = Array.isArray(raw.paymentMethods)
    ? raw.paymentMethods
        .filter((item): item is PaymentMethodConfig => Boolean(item && typeof item === "object"))
        .map((item, idx) => {
          const name = String(item.name ?? "").trim().slice(0, 50);
          const id =
            String(item.id ?? "").trim() ||
            name
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "") ||
            `pm-${idx}`;
          const parsedFee = Number(
            String(item.feePercent ?? 0).replace(",", ".")
          );
          const feePercent =
            Number.isFinite(parsedFee) && parsedFee >= 0 && parsedFee <= 100
              ? Math.round(parsedFee * 10000) / 10000
              : 0;
          return { id, name, feePercent };
        })
        .filter((item) => item.name.length > 0)
    : defaults.paymentMethods;

  return {
    openingHours,
    slotIntervalMinutes,
    blockedDates,
    dateOverrides,
    whatsappPhone,
    inactiveAlertMonths,
    messageTemplates,
    paymentMethods,
    ...(typeof raw.lastDriveBackupAt === "string"
      ? { lastDriveBackupAt: raw.lastDriveBackupAt }
      : {}),
    ...(typeof raw.lastDriveBackupEmail === "string"
      ? { lastDriveBackupEmail: raw.lastDriveBackupEmail }
      : {}),
    ...(typeof raw.lastDriveBackupUrl === "string"
      ? { lastDriveBackupUrl: raw.lastDriveBackupUrl }
      : {}),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

export async function getScheduleSettings(): Promise<BarbershopScheduleSettings> {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, SCHEDULE_DOC_ID));
      if (snap.exists()) {
        return sanitizeSettings(snap.data() as Partial<BarbershopScheduleSettings>);
      }
    } catch (error) {
      console.error("Failed reading schedule settings from Firestore:", error);
    }
    return getDefaultScheduleSettings();
  }

  try {
    const raw = await fs.readFile(LOCAL_SETTINGS_PATH, "utf-8");
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return getDefaultScheduleSettings();
  }
}

export async function saveScheduleSettings(
  input: Partial<BarbershopScheduleSettings>
): Promise<BarbershopScheduleSettings> {
  const current = await getScheduleSettings();
  // Strip undefined properties so partial updates never wipe existing settings (like whatsappPhone or messageTemplates)
  const definedUpdates: Partial<BarbershopScheduleSettings> = {};
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined) {
      (definedUpdates as Record<string, unknown>)[k] = v;
    }
  }
  const sanitized = sanitizeSettings({
    ...current,
    ...definedUpdates,
    updatedAt: new Date().toISOString(),
  });

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, SETTINGS_COLLECTION, SCHEDULE_DOC_ID), sanitized);
  } else {
    await fs.writeFile(
      LOCAL_SETTINGS_PATH,
      JSON.stringify(sanitized, null, 2),
      "utf-8"
    );
  }

  return sanitized;
}
