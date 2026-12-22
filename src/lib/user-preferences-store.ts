import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase";

export interface AgendaFiltersPreference {
  filter?: "upcoming" | "today" | "all" | "date";
  pickedDate?: string;
  paidFilter?: "all" | "paid" | "unpaid";
  originFilter?: "all" | "scheduled" | "walkin";
  paymentMethodFilter?: string;
  barberFilter?: string;
}

export interface UserAdminPreferences {
  activeTab?: string;
  agendaViewMode?: "calendar" | "list";
  agendaFilters?: AgendaFiltersPreference;
  lastSeenVersion?: string;
  updatedAt?: string;
}

const SETTINGS_COLLECTION = "settings";

function sanitizeEmailKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .slice(0, 80);
}

function sanitizePreferences(
  raw: Partial<UserAdminPreferences>
): UserAdminPreferences {
  const out: UserAdminPreferences = {};
  if (typeof raw.activeTab === "string" && raw.activeTab.trim()) {
    out.activeTab = raw.activeTab.trim().slice(0, 40);
  }
  if (raw.agendaViewMode === "calendar" || raw.agendaViewMode === "list") {
    out.agendaViewMode = raw.agendaViewMode;
  }
  if (raw.agendaFilters && typeof raw.agendaFilters === "object") {
    const f = raw.agendaFilters;
    const cleanFilters: AgendaFiltersPreference = {};
    if (
      f.filter === "upcoming" ||
      f.filter === "today" ||
      f.filter === "all" ||
      f.filter === "date"
    ) {
      cleanFilters.filter = f.filter;
    }
    if (typeof f.pickedDate === "string") {
      cleanFilters.pickedDate = f.pickedDate.slice(0, 10);
    }
    if (
      f.paidFilter === "all" ||
      f.paidFilter === "paid" ||
      f.paidFilter === "unpaid"
    ) {
      cleanFilters.paidFilter = f.paidFilter;
    }
    if (
      f.originFilter === "all" ||
      f.originFilter === "scheduled" ||
      f.originFilter === "walkin"
    ) {
      cleanFilters.originFilter = f.originFilter;
    }
    if (typeof f.paymentMethodFilter === "string") {
      cleanFilters.paymentMethodFilter = f.paymentMethodFilter.slice(0, 80);
    }
    if (typeof f.barberFilter === "string") {
      cleanFilters.barberFilter = f.barberFilter.slice(0, 80);
    }
    out.agendaFilters = cleanFilters;
  }
  if (typeof raw.lastSeenVersion === "string" && raw.lastSeenVersion.trim()) {
    out.lastSeenVersion = raw.lastSeenVersion.trim().slice(0, 30);
  }
  if (typeof raw.updatedAt === "string") {
    out.updatedAt = raw.updatedAt;
  }
  return out;
}

function localPrefsPath(emailKey: string): string {
  return path.join(process.cwd(), `.local-prefs-${emailKey}.json`);
}

export async function getUserAdminPreferences(
  email: string
): Promise<UserAdminPreferences> {
  const key = sanitizeEmailKey(email);
  if (!key) return {};

  const db = getFirestoreDb();
  if (db) {
    try {
      const snap = await getDoc(
        doc(db, SETTINGS_COLLECTION, `user_prefs_${key}`)
      );
      if (snap.exists()) {
        return sanitizePreferences(snap.data() as Partial<UserAdminPreferences>);
      }
    } catch {
      // ignore
    }
    return {};
  }

  try {
    const raw = await fs.readFile(localPrefsPath(key), "utf-8");
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return {};
  }
}

export async function saveUserAdminPreferences(
  email: string,
  patch: Partial<UserAdminPreferences>
): Promise<UserAdminPreferences> {
  const key = sanitizeEmailKey(email);
  if (!key) return {};

  const current = await getUserAdminPreferences(email);
  const merged = sanitizePreferences({
    ...current,
    ...patch,
    ...(patch.agendaFilters
      ? {
          agendaFilters: {
            ...(current.agendaFilters ?? {}),
            ...patch.agendaFilters,
          },
        }
      : {}),
    updatedAt: new Date().toISOString(),
  });

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, SETTINGS_COLLECTION, `user_prefs_${key}`), merged);
  } else {
    await fs.writeFile(
      localPrefsPath(key),
      JSON.stringify(merged, null, 2),
      "utf-8"
    );
  }

  return merged;
}
