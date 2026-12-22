import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { BARBERSHOP_INFO } from "@/config/barbershop";
import { getCatalog } from "@/lib/catalog-store";
import { getFirestoreDb, isFirebaseConfigured } from "@/lib/firebase";
import { isValidBrazilianPhone, normalizePhone } from "@/lib/phone";
import {
  generateTimeSlots,
  getScheduleForDate,
  minutesToTime,
  timeToMinutes,
} from "@/lib/schedule";
import { getScheduleSettings } from "@/lib/settings-store";

export type AppointmentStatus = "pending" | "confirmed" | "rejected" | "cancelled";
export type AppointmentOrigin = "scheduled" | "walkin";

export interface AppointmentRecord {
  id: string;
  phone: string;
  customerName: string;
  serviceId: string;
  serviceName: string;
  serviceIds?: string[];
  serviceNames?: string[];
  durationMinutes: number;
  priceCents: number;
  barberId: string;
  barberName: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  notes: string;
  status: AppointmentStatus;
  origin?: AppointmentOrigin;
  paid?: boolean;
  paidAt?: string;
  paymentMethodId?: string;
  paymentMethodName?: string;
  feePercent?: number;
  feeCents?: number;
  tipCents?: number;
  discountCents?: number;
  netCents?: number;
  rejectionReason?: string;
  createdAt: string;
  cancelledAt?: string;
}

export interface CreateAppointmentInput {
  phone: string;
  customerName: string;
  serviceId: string;
  serviceIds?: string[];
  barberId: string;
  date: string;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  notes?: string;
  origin?: AppointmentOrigin;
  paid?: boolean;
  paymentMethodId?: string;
  paymentMethodName?: string;
  feePercent?: number;
}

export interface AdminUpdateAppointmentInput {
  date?: string;
  startTime?: string;
  durationMinutes?: number;
  serviceIds?: string[];
  status?: AppointmentStatus;
  paid?: boolean;
  paymentMethodId?: string;
  paymentMethodName?: string;
  feePercent?: number;
  tipCents?: number;
  discountCents?: number;
  notes?: string;
  rejectionReason?: string;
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

export async function listAllAppointments(dateFilter?: string): Promise<AppointmentRecord[]> {
  let items: AppointmentRecord[];
  if (dateFilter && /^\d{4}-\d{2}-\d{2}$/.test(dateFilter)) {
    items = await listAppointmentsByDate(dateFilter);
  } else {
    const db = getFirestoreDb();
    if (db) {
      const snap = await getDocs(collection(db, COLLECTION_NAME));
      items = snap.docs.map((d) => d.data() as AppointmentRecord);
    } else {
      items = await readLocalStore();
    }
  }

  return items.sort((a, b) => {
    const keyA = `${a.date}T${a.startTime}`;
    const keyB = `${b.date}T${b.startTime}`;
    return keyA.localeCompare(keyB);
  });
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

  const [settings, catalog] = await Promise.all([
    getScheduleSettings(),
    getCatalog(),
  ]);

  const service =
    catalog.services.find((s) => s.id === input.serviceId) ??
    (catalog.services.length === 0
      ? {
          id: "geral",
          name: "Atendimento",
          durationMinutes: 30,
          priceCents: 0,
        }
      : undefined);

  if (!service) {
    throw new Error("Serviço inválido.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Data inválida.");
  }

  if (!/^\d{2}:\d{2}$/.test(input.startTime)) {
    throw new Error("Horário inválido.");
  }

  const schedule = getScheduleForDate(input.date, settings);
  if (!schedule.open || !schedule.close) {
    throw new Error("A barbearia está fechada nesta data.");
  }

  const activeBarbers = catalog.barbers.filter((b) => b.active);
  const activeBarberIds = activeBarbers.map((b) => b.id);

  const requestedBarberId =
    activeBarbers.length === 0
      ? "geral"
      : activeBarbers.length === 1
        ? activeBarbers[0].id
        : input.barberId || "any";

  if (
    activeBarbers.length > 0 &&
    requestedBarberId !== "any" &&
    !activeBarbers.some((b) => b.id === requestedBarberId)
  ) {
    throw new Error("Profissional selecionado não encontrado.");
  }

  const existingForDate = await listAppointmentsByDate(input.date);
  const slots = generateTimeSlots(
    input.date,
    service.durationMinutes,
    existingForDate,
    requestedBarberId,
    settings,
    activeBarberIds
  );

  const chosenSlot = slots.find((s) => s.time === input.startTime);
  if (!chosenSlot || !chosenSlot.available || chosenSlot.availableBarberIds.length === 0) {
    throw new Error(
      "Este horário não está mais disponível. Por favor, escolha outro horário."
    );
  }

  const assignedBarberId = chosenSlot.availableBarberIds[0];
  const assignedBarber =
    activeBarbers.find((b) => b.id === assignedBarberId) ??
    (activeBarbers.length > 0
      ? activeBarbers[0]
      : { id: "geral", name: BARBERSHOP_INFO.name });

  const startMin = timeToMinutes(input.startTime);
  let durationMinutes = service.durationMinutes;

  if (
    typeof input.endTime === "string" &&
    /^\d{2}:\d{2}$/.test(input.endTime)
  ) {
    const diff = timeToMinutes(input.endTime) - startMin;
    if (diff >= 10 && diff <= 480) {
      durationMinutes = diff;
    }
  } else if (
    typeof input.durationMinutes === "number" &&
    Number.isFinite(input.durationMinutes) &&
    input.durationMinutes >= 10 &&
    input.durationMinutes <= 480
  ) {
    durationMinutes = Math.round(input.durationMinutes);
  }

  const endTime = minutesToTime(startMin + durationMinutes);

  const record: AppointmentRecord = {
    id: crypto.randomUUID(),
    phone,
    customerName: customerName.slice(0, 80),
    serviceId: service.id,
    serviceName: service.name,
    durationMinutes,
    priceCents: service.priceCents,
    barberId: assignedBarber.id,
    barberName: assignedBarber.name,
    date: input.date,
    startTime: input.startTime,
    endTime,
    notes: (input.notes ?? "").trim().slice(0, 240),
    status: "pending",
    paid: false,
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

export async function adminUpdateAppointment(
  id: string,
  updates: AdminUpdateAppointmentInput
): Promise<AppointmentRecord> {
  const db = getFirestoreDb();
  let existing: AppointmentRecord | null = null;

  if (db) {
    const ref = doc(db, COLLECTION_NAME, id);
    const snap = await getDoc(ref);
    if (!snap.exists()) throw new Error("Agendamento não encontrado.");
    existing = snap.data() as AppointmentRecord;
  } else {
    const all = await readLocalStore();
    existing = all.find((a) => a.id === id) ?? null;
    if (!existing) throw new Error("Agendamento não encontrado.");
  }

  const nextDate =
    updates.date && /^\d{4}-\d{2}-\d{2}$/.test(updates.date)
      ? updates.date
      : existing.date;
  const nextStartTime =
    updates.startTime && /^\d{2}:\d{2}$/.test(updates.startTime)
      ? updates.startTime
      : existing.startTime;
  const nextDuration =
    typeof updates.durationMinutes === "number" &&
    Number.isFinite(updates.durationMinutes) &&
    updates.durationMinutes >= 10 &&
    updates.durationMinutes <= 480
      ? Math.round(updates.durationMinutes)
      : existing.durationMinutes;
  const nextEndTime = minutesToTime(
    timeToMinutes(nextStartTime) + nextDuration
  );
  const allowedStatuses: AppointmentStatus[] = [
    "pending",
    "confirmed",
    "rejected",
    "cancelled",
  ];
  const nextStatus: AppointmentStatus =
    updates.status && allowedStatuses.includes(updates.status)
      ? updates.status
      : existing.status;
  const nextNotes =
    typeof updates.notes === "string"
      ? updates.notes.trim().slice(0, 240)
      : existing.notes;
  const nextRejectionReason =
    typeof updates.rejectionReason === "string"
      ? updates.rejectionReason.trim().slice(0, 300)
      : existing.rejectionReason;
  const nextPaid =
    typeof updates.paid === "boolean" ? updates.paid : Boolean(existing.paid);

  const {
    paidAt: existingPaidAt,
    paymentMethodId: existingPmId,
    paymentMethodName: existingPmName,
    feePercent: existingFeePct,
    feeCents: existingFeeCents,
    tipCents: existingTipCents,
    discountCents: existingDiscountCents,
    netCents: existingNetCents,
    serviceIds: existingServiceIds,
    serviceNames: existingServiceNames,
    ...restExisting
  } = existing;

  let nextServiceId = existing.serviceId;
  let nextServiceName = existing.serviceName;
  let nextPriceCents = existing.priceCents || 0;
  let nextServiceIds = existingServiceIds;
  let nextServiceNames = existingServiceNames;
  let serviceChanged = false;

  if (Array.isArray(updates.serviceIds) && updates.serviceIds.length > 0) {
    const catalog = await getCatalog();
    const matched = updates.serviceIds
      .map((sid) => catalog.services.find((s) => s.id === sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    if (matched.length > 0) {
      nextServiceId = matched.map((s) => s.id).join("+");
      nextServiceName = matched.map((s) => s.name).join(" + ");
      nextPriceCents = matched.reduce((sum, s) => sum + (s.priceCents || 0), 0);
      nextServiceIds = matched.length > 1 ? matched.map((s) => s.id) : undefined;
      nextServiceNames =
        matched.length > 1 ? matched.map((s) => s.name) : undefined;
      serviceChanged = true;
    }
  }

  let paidFields: Partial<AppointmentRecord> = {};
  if (nextPaid) {
    const hasIncomingPaymentMeta =
      updates.paid === true ||
      updates.feePercent !== undefined ||
      updates.paymentMethodName !== undefined ||
      updates.tipCents !== undefined ||
      updates.discountCents !== undefined;
    const recalcAmounts = hasIncomingPaymentMeta || serviceChanged;
    const rawTip =
      updates.tipCents !== undefined
        ? Number(updates.tipCents)
        : Number(existingTipCents ?? 0);
    const tipCents =
      Number.isFinite(rawTip) && rawTip > 0
        ? Math.min(100_000_00, Math.round(rawTip))
        : 0;
    const rawDiscount =
      updates.discountCents !== undefined
        ? Number(updates.discountCents)
        : Number(existingDiscountCents ?? 0);
    const discountCents =
      Number.isFinite(rawDiscount) && rawDiscount > 0
        ? Math.min(nextPriceCents, Math.round(rawDiscount))
        : 0;
    const grossCents = Math.max(0, nextPriceCents - discountCents) + tipCents;
    const rawFee = hasIncomingPaymentMeta
      ? Number(updates.feePercent ?? existingFeePct ?? 0)
      : Number(existingFeePct ?? 0);
    const feePercent =
      Number.isFinite(rawFee) && rawFee >= 0 && rawFee <= 100
        ? Math.round(rawFee * 10000) / 10000
        : 0;
    const feeCents = recalcAmounts
      ? Math.round(grossCents * (feePercent / 100))
      : existingFeeCents ?? Math.round(grossCents * (feePercent / 100));
    const netCents = recalcAmounts
      ? Math.max(0, grossCents - feeCents)
      : existingNetCents ?? Math.max(0, grossCents - feeCents);

    const pmId = hasIncomingPaymentMeta
      ? (updates.paymentMethodId ?? "").trim()
      : existingPmId ?? "";
    const pmName = hasIncomingPaymentMeta
      ? (updates.paymentMethodName ?? "").trim()
      : existingPmName ?? "";

    paidFields = {
      paidAt: existingPaidAt ?? new Date().toISOString(),
      ...(pmId ? { paymentMethodId: pmId } : {}),
      ...(pmName ? { paymentMethodName: pmName } : {}),
      ...(tipCents > 0 ? { tipCents } : {}),
      ...(discountCents > 0 ? { discountCents } : {}),
      feePercent,
      feeCents,
      netCents,
    };
  }

  const updated: AppointmentRecord = {
    ...restExisting,
    serviceId: nextServiceId,
    serviceName: nextServiceName,
    priceCents: nextPriceCents,
    ...(nextServiceIds ? { serviceIds: nextServiceIds } : {}),
    ...(nextServiceNames ? { serviceNames: nextServiceNames } : {}),
    date: nextDate,
    startTime: nextStartTime,
    endTime: nextEndTime,
    durationMinutes: nextDuration,
    status: nextStatus,
    paid: nextPaid,
    ...paidFields,
    notes: nextNotes,
    ...(nextRejectionReason ? { rejectionReason: nextRejectionReason } : {}),
    ...(nextStatus === "cancelled" || nextStatus === "rejected"
      ? { cancelledAt: existing.cancelledAt ?? new Date().toISOString() }
      : {}),
  };

  if (db) {
    await setDoc(doc(db, COLLECTION_NAME, id), updated);
  } else {
    const all = await readLocalStore();
    const idx = all.findIndex((a) => a.id === id);
    if (idx !== -1) {
      all[idx] = updated;
      await writeLocalStore(all);
    }
  }

  return updated;
}

export async function adminCreateAppointment(
  input: CreateAppointmentInput
): Promise<AppointmentRecord> {
  const isWalkIn = input.origin === "walkin";
  const rawPhone = normalizePhone(input.phone ?? "");
  let phone = rawPhone;
  if (!isWalkIn) {
    if (!isValidBrazilianPhone(phone)) {
      throw new Error("Informe um número de telefone válido com DDD.");
    }
  } else if (rawPhone && !isValidBrazilianPhone(rawPhone)) {
    phone = "";
  }

  const trimmedName = (input.customerName ?? "").trim();
  const customerName = isWalkIn
    ? trimmedName || "Cliente Avulso"
    : trimmedName;
  if (!isWalkIn && customerName.length < 2) {
    throw new Error("Informe o nome do cliente.");
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error("Data inválida.");
  }

  const startTime = /^\d{2}:\d{2}$/.test(input.startTime)
    ? input.startTime
    : isWalkIn
      ? "12:00"
      : "";
  if (!startTime) {
    throw new Error("Horário inválido.");
  }

  const catalog = await getCatalog();
  const requestedIds =
    Array.isArray(input.serviceIds) && input.serviceIds.length > 0
      ? input.serviceIds
      : input.serviceId
        ? [input.serviceId]
        : [];

  const matchedServices = requestedIds
    .map((id) => catalog.services.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const fallbackService = catalog.services[0] ?? {
    id: "geral",
    name: "Atendimento",
    durationMinutes: 30,
    priceCents: 0,
  };

  const chosenServices =
    matchedServices.length > 0 ? matchedServices : [fallbackService];

  const combinedServiceId = chosenServices.map((s) => s.id).join("+");
  const combinedServiceName = chosenServices.map((s) => s.name).join(" + ");
  const combinedPriceCents = chosenServices.reduce(
    (sum, s) => sum + (s.priceCents || 0),
    0
  );
  const combinedDefaultDuration = chosenServices.reduce(
    (sum, s) => sum + (s.durationMinutes || 30),
    0
  );

  const activeBarbers = catalog.barbers.filter((b) => b.active);
  const barber =
    activeBarbers.find((b) => b.id === input.barberId) ??
    activeBarbers[0] ?? {
      id: "geral",
      name: BARBERSHOP_INFO.name,
    };

  const startMin = timeToMinutes(startTime);
  let durationMinutes = combinedDefaultDuration;

  if (
    typeof input.endTime === "string" &&
    /^\d{2}:\d{2}$/.test(input.endTime)
  ) {
    const diff = timeToMinutes(input.endTime) - startMin;
    if (diff >= 10 && diff <= 480) {
      durationMinutes = diff;
    }
  } else if (
    typeof input.durationMinutes === "number" &&
    Number.isFinite(input.durationMinutes) &&
    input.durationMinutes >= 10 &&
    input.durationMinutes <= 480
  ) {
    durationMinutes = Math.round(input.durationMinutes);
  }

  const endTime = minutesToTime(startMin + durationMinutes);
  const nowIso = new Date().toISOString();
  const paid = isWalkIn ? (input.paid ?? true) : Boolean(input.paid ?? false);
  const feePercent =
    paid && typeof input.feePercent === "number" && Number.isFinite(input.feePercent)
      ? Math.max(0, Math.min(100, input.feePercent))
      : 0;
  const feeCents = paid
    ? Math.round((combinedPriceCents * feePercent) / 100)
    : 0;
  const netCents = paid ? Math.max(0, combinedPriceCents - feeCents) : 0;

  const record: AppointmentRecord = {
    id: crypto.randomUUID(),
    phone,
    customerName: customerName.slice(0, 80),
    serviceId: combinedServiceId,
    serviceName: combinedServiceName,
    ...(chosenServices.length > 1
      ? {
          serviceIds: chosenServices.map((s) => s.id),
          serviceNames: chosenServices.map((s) => s.name),
        }
      : {}),
    durationMinutes,
    priceCents: combinedPriceCents,
    barberId: barber.id,
    barberName: barber.name,
    date: input.date,
    startTime,
    endTime,
    notes: (input.notes ?? "").trim().slice(0, 240),
    status: "confirmed",
    origin: isWalkIn ? "walkin" : "scheduled",
    paid,
    ...(paid
      ? {
          paidAt: nowIso,
          ...(input.paymentMethodId
            ? { paymentMethodId: input.paymentMethodId }
            : {}),
          ...(input.paymentMethodName
            ? { paymentMethodName: input.paymentMethodName }
            : {}),
          feePercent,
          feeCents,
          netCents,
        }
      : {}),
    createdAt: nowIso,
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

export async function adminDeleteAppointment(id: string): Promise<void> {
  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    return;
  }

  const all = await readLocalStore();
  await writeLocalStore(all.filter((a) => a.id !== id));
}
