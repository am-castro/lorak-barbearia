import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { GALLERY_CATEGORIES, type GalleryCategory } from "@/config/barbershop";
import { getFirestoreDb, isFirebaseConfigured } from "@/lib/firebase";

export interface GalleryImageRecord {
  id: string;
  title: string;
  category: GalleryCategory;
  caption: string;
  imageBase64: string;
  createdAt: string;
}

export interface CreateGalleryImageInput {
  title: string;
  category: string;
  caption?: string;
  imageBase64: string;
  adminPin?: string;
}

const COLLECTION_NAME = "gallery";
const LOCAL_GALLERY_PATH = path.join(process.cwd(), ".local-gallery.json");
// Firestore limit is 1 MiB per document; keep base64 payload comfortably under 750 KB
const MAX_BASE64_LENGTH = 750_000;

async function readLocalGallery(): Promise<GalleryImageRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_GALLERY_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalGallery(items: GalleryImageRecord[]): Promise<void> {
  await fs.writeFile(LOCAL_GALLERY_PATH, JSON.stringify(items, null, 2), "utf-8");
}

export function isGalleryPinRequired(): boolean {
  return Boolean(process.env.GALLERY_ADMIN_PIN?.trim());
}

function assertValidAdminPin(pin?: string) {
  const expected = process.env.GALLERY_ADMIN_PIN?.trim();
  if (!expected) return;
  if ((pin ?? "").trim() !== expected) {
    throw new Error("PIN de administrador inválido.");
  }
}

export async function listGalleryImages(): Promise<GalleryImageRecord[]> {
  let items: GalleryImageRecord[];
  const db = getFirestoreDb();
  if (db) {
    const snap = await getDocs(collection(db, COLLECTION_NAME));
    items = snap.docs.map((d) => d.data() as GalleryImageRecord);
  } else {
    items = await readLocalGallery();
  }

  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createGalleryImage(
  input: CreateGalleryImageInput
): Promise<GalleryImageRecord> {
  assertValidAdminPin(input.adminPin);

  const title = input.title.trim();
  if (title.length < 2) {
    throw new Error("Informe um título para a imagem (mínimo 2 caracteres).");
  }

  const category = GALLERY_CATEGORIES.includes(input.category as GalleryCategory)
    ? (input.category as GalleryCategory)
    : "Fade";

  const imageBase64 = input.imageBase64.trim();
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(imageBase64)) {
    throw new Error("Formato de imagem inválido. Use JPG, PNG ou WebP.");
  }

  if (imageBase64.length > MAX_BASE64_LENGTH) {
    throw new Error(
      "Imagem muito grande para o Firestore. Tente uma foto menor (a compressão automática reduz o tamanho)."
    );
  }

  const record: GalleryImageRecord = {
    id: crypto.randomUUID(),
    title: title.slice(0, 80),
    category,
    caption: (input.caption ?? "").trim().slice(0, 200),
    imageBase64,
    createdAt: new Date().toISOString(),
  };

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, COLLECTION_NAME, record.id), record);
  } else {
    const all = await readLocalGallery();
    all.unshift(record);
    await writeLocalGallery(all);
  }

  return record;
}

export async function deleteGalleryImage(
  id: string,
  adminPin?: string
): Promise<void> {
  assertValidAdminPin(adminPin);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    return;
  }

  const all = await readLocalGallery();
  const filtered = all.filter((item) => item.id !== id);
  await writeLocalGallery(filtered);
}

export function getGalleryStorageInfo() {
  return {
    storageMode: isFirebaseConfigured() ? "firebase" : "local",
    pinRequired: isGalleryPinRequired(),
  };
}
