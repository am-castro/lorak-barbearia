import { NextRequest, NextResponse } from "next/server";
import {
  createAppointment,
  getStorageMode,
  listAppointmentsByPhone,
} from "@/lib/appointments-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    const phone = searchParams.get("phone") ?? "";

    const appointments = await listAppointmentsByPhone(phone);
    return NextResponse.json({
      appointments,
      storageMode: getStorageMode(),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao buscar agendamentos.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const appointment = await createAppointment({
      phone: String(body.phone ?? ""),
      customerName: String(body.customerName ?? ""),
      serviceId: String(body.serviceId ?? ""),
      barberId: String(body.barberId ?? "any"),
      date: String(body.date ?? ""),
      startTime: String(body.startTime ?? ""),
      notes: body.notes ? String(body.notes) : "",
    });

    return NextResponse.json(
      { appointment, storageMode: getStorageMode() },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao criar agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
