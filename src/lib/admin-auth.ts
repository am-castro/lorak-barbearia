import fs from "fs/promises";
import path from "path";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { NextRequest } from "next/server";
import { getFirestoreDb } from "@/lib/firebase";

export const OWNER_ADMIN_EMAILS = [
  "lorakbarbearia@gmail.com",
] as const;

const DEFAULT_NORMAL_ADMIN_EMAILS = [
  "antoniomarcos.mc36@gmail.com",
] as const;

const SETTINGS_COLLECTION = "settings";
const ADMINS_DOC_ID = "admins";
const LOCAL_ADMINS_PATH = path.join(process.cwd(), ".local-admins.json");

export interface VerifiedAdminUser {
  email: string;
  displayName?: string;
  photoUrl?: string;
}

function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function getAllowedAdminEmails(): Promise<string[]> {
  const base = new Set<string>(OWNER_ADMIN_EMAILS.map(normalizeEmail));
  const db = getFirestoreDb();

  if (db) {
    try {
      const snap = await getDoc(doc(db, SETTINGS_COLLECTION, ADMINS_DOC_ID));
      if (snap.exists()) {
        const data = snap.data() as { emails?: unknown };
        if (Array.isArray(data.emails)) {
          for (const e of data.emails) {
            if (typeof e === "string" && isValidEmail(normalizeEmail(e))) {
              base.add(normalizeEmail(e));
            }
          }
        }
      } else {
        for (const e of DEFAULT_NORMAL_ADMIN_EMAILS) {
          base.add(normalizeEmail(e));
        }
      }
    } catch (error) {
      console.error("Failed to read admin emails from Firestore:", error);
      for (const e of DEFAULT_NORMAL_ADMIN_EMAILS) {
        base.add(normalizeEmail(e));
      }
    }
    return Array.from(base).sort();
  }

  try {
    const raw = await fs.readFile(LOCAL_ADMINS_PATH, "utf-8");
    const parsed = JSON.parse(raw) as { emails?: unknown };
    if (Array.isArray(parsed.emails)) {
      for (const e of parsed.emails) {
        if (typeof e === "string" && isValidEmail(normalizeEmail(e))) {
          base.add(normalizeEmail(e));
        }
      }
    }
  } catch {
    for (const e of DEFAULT_NORMAL_ADMIN_EMAILS) {
      base.add(normalizeEmail(e));
    }
  }

  return Array.from(base).sort();
}

export async function saveAllowedAdminEmails(emails: string[]): Promise<string[]> {
  const next = new Set<string>(OWNER_ADMIN_EMAILS.map(normalizeEmail));
  for (const raw of emails) {
    const clean = normalizeEmail(raw);
    if (isValidEmail(clean)) {
      next.add(clean);
    }
  }

  const list = Array.from(next).sort();
  const payload = {
    emails: list,
    updatedAt: new Date().toISOString(),
  };

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, SETTINGS_COLLECTION, ADMINS_DOC_ID), payload);
  } else {
    await fs.writeFile(LOCAL_ADMINS_PATH, JSON.stringify(payload, null, 2), "utf-8");
  }

  return list;
}

export class AdminAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function verifyAdminRequest(
  request: NextRequest
): Promise<VerifiedAdminUser> {
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    throw new AdminAuthError("Faça login para acessar o painel administrativo.", 401);
  }

  const apiKey =
    process.env.FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    throw new AdminAuthError("Firebase API Key não configurada no servidor.", 500);
  }

  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      cache: "no-store",
    }
  );

  if (!lookupRes.ok) {
    throw new AdminAuthError("Sessão expirada ou inválida. Faça login novamente.", 401);
  }

  const lookupData = (await lookupRes.json()) as {
    users?: Array<{
      email?: string;
      displayName?: string;
      photoUrl?: string;
    }>;
  };

  const user = lookupData.users?.[0];
  const email = user?.email ? normalizeEmail(user.email) : "";
  if (!email) {
    throw new AdminAuthError("Não foi possível identificar o e-mail da conta.", 401);
  }

  const allowed = await getAllowedAdminEmails();
  if (!allowed.includes(email)) {
    throw new AdminAuthError(
      `O e-mail ${email} não tem permissão para acessar o painel. Peça ao administrador para liberar seu acesso.`,
      403
    );
  }

  return {
    email,
    displayName: user?.displayName,
    photoUrl: user?.photoUrl,
  };
}
