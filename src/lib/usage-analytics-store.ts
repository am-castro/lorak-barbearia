import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase";

export interface ScreenUsageStat {
  key: string;
  label: string;
  views: number;
  lastUsedAt: string;
}

export interface UsageAnalyticsDoc {
  screens: Record<string, ScreenUsageStat>;
  updatedAt: string;
}

const SETTINGS_COLLECTION = "settings";
const DOC_ID = "usage_analytics";
const LOCAL_PATH = path.join(process.cwd(), ".local-usage-analytics.json");

export async function getUsageAnalytics(): Promise<ScreenUsageStat[]> {
  const db = getFirestoreDb();
  let screens: Record<string, ScreenUsageStat> = {};
  if (db) {
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, DOC_ID));
      if (snap.exists()) {
        const data = snap.data() as Partial<UsageAnalyticsDoc>;
        if (data.screens && typeof data.screens === "object") {
          screens = data.screens;
        }
      }
    } catch {
      // ignore
    }
  } else {
    try {
      const raw = await fs.readFile(LOCAL_PATH, "utf-8");
      const parsed = JSON.parse(raw) as Partial<UsageAnalyticsDoc>;
      if (parsed.screens) screens = parsed.screens;
    } catch {
      // ignore
    }
  }

  return Object.values(screens).sort((a, b) => b.views - a.views);
}

export async function trackScreenUsage(
  rawKey: string,
  rawLabel: string
): Promise<void> {
  const key = rawKey.trim().toLowerCase().replace(/[^a-z0-9:_-]/g, "").slice(0, 50);
  if (!key) return;
  const label = rawLabel.trim().slice(0, 80) || key;
  const now = new Date().toISOString();

  const db = getFirestoreDb();
  let screens: Record<string, ScreenUsageStat> = {};

  if (db) {
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, DOC_ID));
      if (snap.exists()) {
        const data = snap.data() as Partial<UsageAnalyticsDoc>;
        if (data.screens && typeof data.screens === "object") {
          screens = { ...data.screens };
        }
      }
    } catch {
      // ignore
    }
  } else {
    try {
      const raw = await fs.readFile(LOCAL_PATH, "utf-8");
      const parsed = JSON.parse(raw) as Partial<UsageAnalyticsDoc>;
      if (parsed.screens) screens = { ...parsed.screens };
    } catch {
      // ignore
    }
  }

  const prev = screens[key];
  screens[key] = {
    key,
    label,
    views: (prev?.views ?? 0) + 1,
    lastUsedAt: now,
  };

  const payload: UsageAnalyticsDoc = { screens, updatedAt: now };

  if (db) {
    await setDoc(doc(db, SETTINGS_COLLECTION, DOC_ID), payload);
  } else {
    await fs.writeFile(LOCAL_PATH, JSON.stringify(payload, null, 2), "utf-8");
  }
}

export async function resetUsageAnalytics(): Promise<void> {
  const payload: UsageAnalyticsDoc = {
    screens: {},
    updatedAt: new Date().toISOString(),
  };
  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, SETTINGS_COLLECTION, DOC_ID), payload);
  } else {
    await fs.writeFile(LOCAL_PATH, JSON.stringify(payload, null, 2), "utf-8");
  }
}
