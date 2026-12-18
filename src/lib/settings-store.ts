import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  BARBERSHOP_INFO,
  OPENING_HOURS,
  type DaySchedule,
} from "@/config/barbershop";
import { getFirestoreDb } from "@/lib/firebase";
import {
  DEFAULT_MESSAGE_TEMPLATES,
  type MessageTemplatesConfig,
} from "@/lib/message-templates";

export interface BarbershopScheduleSettings {
  openingHours: DaySchedule[];
  slotIntervalMinutes: number;
  blockedDates: string[]; // ["YYYY-MM-DD"]
  whatsappPhone: string; // digits only (DDD + number), e.g. "85999999999"
  inactiveAlertMonths: number; // default 2 meses
  messageTemplates: MessageTemplatesConfig;
  lastDriveBackupAt?: string;
  lastDriveBackupEmail?: string;
  lastDriveBackupUrl?: string;
  updatedAt?: string;
}

const SETTINGS_COLLECTION = "settings";
const SCHEDULE_DOC_ID = "schedule";
const LOCAL_SETTINGS_PATH = path.join(process.cwd(), ".local-settings.json");

export function getDefaultScheduleSettings(): BarbershopScheduleSettings {
  return {
    openingHours: OPENING_HOURS.map((d) => ({ ...d })),
    slotIntervalMinutes: BARBERSHOP_INFO.slotIntervalMinutes,
    blockedDates: [],
    whatsappPhone: "",
    inactiveAlertMonths: 2,
    messageTemplates: { ...DEFAULT_MESSAGE_TEMPLATES },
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

  const rawWa = typeof raw.whatsappPhone === "string" ? raw.whatsappPhone.replace(/\D/g, "") : "";
  const whatsappPhone =
    rawWa.startsWith("55") && rawWa.length >= 12 ? rawWa.slice(2, 13) : rawWa.slice(0, 11);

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
  };

  return {
    openingHours,
    slotIntervalMinutes,
    blockedDates,
    whatsappPhone,
    inactiveAlertMonths,
    messageTemplates,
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
  const sanitized = sanitizeSettings({
    ...current,
    ...input,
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
