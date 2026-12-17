import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  getActiveBarbers,
  getBarberById,
  getServiceById,
} from "@/config/barbershop";
import { getFirestoreDb, isFirebaseConfigured } from "@/lib/firebase";
import { isValidBrazilianPhone, normalizePhone } from "@/lib/phone";
import {
  generateTimeSlots,
  getScheduleForDate,
  minutesToTime,
  timeToMinutes,
} from "@/lib/schedule";

export type AppointmentStatus = "confirmed" | "cancelled";

export interface AppointmentRecord {
  id: string;
  phone: string; // digits only (DDD + number)
  customerName: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  priceCents: number;
  barberId: string;
  barberName: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  notes: string;
  status: AppointmentStatus;
  createdAt: string;
  cancelledAt?: string;
}

export interface CreateAppointmentInput {
  phone: string;
  customerName: string;
  serviceId: string;
  barberId: string; // specific barber id or "any"
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  notes?: string;
}

const COLLECTION_NAME = "appointments";
const LOCAL_STORE_PATH = path.join(process.cwd(), ".local-appointments.json");

async function readLocalStore(): Promise<AppointmentRecord[]> {
  try {
    const raw = await fs.readFile(LOCAL_STORE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalStore(records: AppointmentRecord[]): Promise<void> {
  await fs.writeFile(LOCAL_STORE_PATH, JSON.stringify(records, null, 2), "utf-8");
}

export function getStorageMode(): "firebase" | "local" {
  return isFirebaseConfigured() ? "firebase" : "local";
}

export async function listAppointmentsByDate(dateStr: string): Promise<AppointmentRecord[]> {
  const db = getFirestoreDb();
  if (db) {
    const q = query(collection(db, COLLECTION_NAME), where("date", "==", dateStr));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AppointmentRecord);
  }

  const all = await readLocalStore();
  return all.filter((a) => a.date === dateStr);
}

export async function listAppointmentsByPhone(rawPhone: string): Promise<AppointmentRecord[]> {
  const phone = normalizePhone(rawPhone);
  if (!isValidBrazilianPhone(phone)) {
    throw new Error("Informe um número de telefone válido com DDD.");
  }

  let items: AppointmentRecord[];
  const db = getFirestoreDb();
  if (db) {
    const q = query(collection(db, COLLECTION_NAME), where("phone", "==", phone));
    const snap = await getDocs(q);
    items = snap.docs.map((d) => d.data() as AppointmentRecord);
  } else {
    const all = await readLocalStore();
    items = all.filter((a) => a.phone === phone);
  }

  // Sort: newest/upcoming first (date desc, startTime desc)
  return items.sort((a, b) => {
    const keyA = `${a.date}T${a.startTime}`;
    const keyB = `${b.date}T${b.startTime}`;
    return keyB.localeCompare(keyA);
  });
}

export async function createAppointment(
  input: CreateAppointmentInput
): Promise<AppointmentRecord> {
  const phone = normalizePhone(input.phone);
  if (!isValidBrazilianPhone(phone)) {
    throw new Error("Informe um número de telefone válido com DDD.");
  }

  const customerName = input.customerName.trim();
  if (customerName.length < 2) {
    throw new Error("Informe seu nome para o agendamento.");
  }

  const service = getServiceById(input.serviceId);
  if (!service) {
    throw new Error("Serviço inválido.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Data inválida.");
  }

  if (!/^\d{2}:\d{2}$/.test(input.startTime)) {
    throw new Error("Horário inválido.");
  }

  const schedule = getScheduleForDate(input.date);
  if (!schedule.open || !schedule.close) {
    throw new Error("A barbearia está fechada nesta data.");
  }

  const activeBarbers = getActiveBarbers();
  if (activeBarbers.length === 0) {
    throw new Error("Nenhum profissional disponível no momento.");
  }

  const requestedBarberId =
    activeBarbers.length === 1 ? activeBarbers[0].id : input.barberId || "any";

  if (requestedBarberId !== "any" && !getBarberById(requestedBarberId)) {
    throw new Error("Profissional selecionado não encontrado.");
  }

  const existingForDate = await listAppointmentsByDate(input.date);
  const slots = generateTimeSlots(
    input.date,
    service.durationMinutes,
    existingForDate,
    requestedBarberId
  );

  const chosenSlot = slots.find((s) => s.time === input.startTime);
  if (!chosenSlot || !chosenSlot.available || chosenSlot.availableBarberIds.length === 0) {
    throw new Error(
      "Este horário não está mais disponível. Por favor, escolha outro horário."
    );
  }

  // Assign chosen barber (or first free barber if "any")
  const assignedBarberId = chosenSlot.availableBarberIds[0];
  const assignedBarber = getBarberById(assignedBarberId) ?? activeBarbers[0];

  const startMin = timeToMinutes(input.startTime);
  const endTime = minutesToTime(startMin + service.durationMinutes);

  const record: AppointmentRecord = {
    id: crypto.randomUUID(),
    phone,
    customerName: customerName.slice(0, 80),
    serviceId: service.id,
    serviceName: service.name,
    durationMinutes: service.durationMinutes,
    priceCents: service.priceCents,
    barberId: assignedBarber.id,
    barberName: assignedBarber.name,
    date: input.date,
    startTime: input.startTime,
    endTime,
    notes: (input.notes ?? "").trim().slice(0, 240),
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, COLLECTION_NAME, record.id), record);
  } else {
    const all = await readLocalStore();
    all.push(record);
    await writeLocalStore(all);
  }

  return record;
}

export async function cancelAppointment(
  id: string,
  rawPhone: string
): Promise<AppointmentRecord> {
  const phone = normalizePhone(rawPhone);
  if (!isValidBrazilianPhone(phone)) {
    throw new Error("Telefone inválido.");
  }

  const db = getFirestoreDb();
  if (db) {
    const ref = doc(db, COLLECTION_NAME, id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error("Agendamento não encontrado.");
    }
    const existing = snap.data() as AppointmentRecord;
    if (existing.phone !== phone) {
      throw new Error("Este agendamento não pertence ao telefone informado.");
    }
    if (existing.status === "cancelled") {
      return existing;
    }

    const cancelledAt = new Date().toISOString();
    await updateDoc(ref, { status: "cancelled", cancelledAt });
    return { ...existing, status: "cancelled", cancelledAt };
  }

  const all = await readLocalStore();
  const idx = all.findIndex((a) => a.id === id);
  if (idx === -1) {
    throw new Error("Agendamento não encontrado.");
  }
  if (all[idx].phone !== phone) {
    throw new Error("Este agendamento não pertence ao telefone informado.");
  }

  const updated: AppointmentRecord = {
    ...all[idx],
    status: "cancelled",
    cancelledAt: new Date().toISOString(),
  };
  all[idx] = updated;
  await writeLocalStore(all);
  return updated;
}
