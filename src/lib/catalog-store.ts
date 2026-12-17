import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  BARBERS,
  SERVICES,
  type BarberProfile,
  type ServiceItem,
} from "@/config/barbershop";
import { getFirestoreDb } from "@/lib/firebase";

export interface CatalogData {
  services: ServiceItem[];
  barbers: BarberProfile[];
  updatedAt?: string;
}

const SETTINGS_COLLECTION = "settings";
const CATALOG_DOC_ID = "catalog";
const LOCAL_CATALOG_PATH = path.join(process.cwd(), ".local-catalog.json");

export function getDefaultCatalog(): CatalogData {
  return {
    services: SERVICES.map((s) => ({ ...s })),
    barbers: BARBERS.map((b) => ({ ...b })),
  };
}

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || crypto.randomUUID().slice(0, 8);
}

function sanitizeServices(raw: unknown): ServiceItem[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const result: ServiceItem[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name ?? "").trim().slice(0, 80);
    if (name.length < 1) continue;

    let id = String(obj.id ?? "").trim() || slugifyId(name);
    if (usedIds.has(id)) {
      id = `${id}-${crypto.randomUUID().slice(0, 4)}`;
    }
    usedIds.add(id);

    const durationRaw = Number(obj.durationMinutes);
    const durationMinutes =
      Number.isFinite(durationRaw) && durationRaw >= 5 && durationRaw <= 360
        ? Math.round(durationRaw)
        : 30;

    const priceRaw = Number(obj.priceCents);
    const priceCents =
      Number.isFinite(priceRaw) && priceRaw >= 0
        ? Math.round(priceRaw)
        : 0;

    result.push({
      id,
      name,
      description: String(obj.description ?? "").trim().slice(0, 200),
      durationMinutes,
      priceCents,
      popular: Boolean(obj.popular),
    });
  }

  return result;
}

function sanitizeBarbers(raw: unknown): BarberProfile[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const result: BarberProfile[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name ?? "").trim().slice(0, 60);
    if (name.length < 1) continue;

    let id = String(obj.id ?? "").trim() || slugifyId(name);
    if (usedIds.has(id)) {
      id = `${id}-${crypto.randomUUID().slice(0, 4)}`;
    }
    usedIds.add(id);

    result.push({
      id,
      name,
      role: String(obj.role ?? "Barbeiro(a)").trim().slice(0, 60) || "Barbeiro(a)",
      bio: String(obj.bio ?? "").trim().slice(0, 200),
      active: obj.active === undefined ? true : Boolean(obj.active),
    });
  }

  return result;
}

export async function getCatalog(): Promise<CatalogData> {
  const db = getFirestoreDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, CATALOG_DOC_ID));
      if (snap.exists()) {
        const data = snap.data() as Partial<CatalogData>;
        return {
          services: Array.isArray(data.services)
            ? sanitizeServices(data.services)
            : getDefaultCatalog().services,
          barbers: Array.isArray(data.barbers)
            ? sanitizeBarbers(data.barbers)
            : getDefaultCatalog().barbers,
          updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
        };
      }
    } catch (error) {
      console.error("Failed reading catalog from Firestore:", error);
    }
    return getDefaultCatalog();
  }

  try {
    const raw = await fs.readFile(LOCAL_CATALOG_PATH, "utf-8");
    const data = JSON.parse(raw) as Partial<CatalogData>;
    return {
      services: Array.isArray(data.services)
        ? sanitizeServices(data.services)
        : getDefaultCatalog().services,
      barbers: Array.isArray(data.barbers)
        ? sanitizeBarbers(data.barbers)
        : getDefaultCatalog().barbers,
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : undefined,
    };
  } catch {
    return getDefaultCatalog();
  }
}

export async function saveCatalog(
  input: Partial<CatalogData>
): Promise<CatalogData> {
  const current = await getCatalog();
  const next: CatalogData = {
    services:
      input.services !== undefined
        ? sanitizeServices(input.services)
        : current.services,
    barbers:
      input.barbers !== undefined
        ? sanitizeBarbers(input.barbers)
        : current.barbers,
    updatedAt: new Date().toISOString(),
  };

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, SETTINGS_COLLECTION, CATALOG_DOC_ID), next);
  } else {
    await fs.writeFile(LOCAL_CATALOG_PATH, JSON.stringify(next, null, 2), "utf-8");
  }

  return next;
}
