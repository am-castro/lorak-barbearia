import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  adminCreateAppointment,
  getStorageMode,
  listAllAppointments,
} from "@/lib/appointments-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    await verifyAdminRequest(request);
    const date = searchParams.get("date") ?? undefined;
    const appointments = await listAllAppointments(date);
    return NextResponse.json({
      appointments,
      storageMode: getStorageMode(),
    });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Error listing admin appointments:", error);
    return NextResponse.json(
      { error: "Erro ao carregar agendamentos." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = await request.json();
    const appointment = await adminCreateAppointment({
      phone: String(body.phone ?? ""),
      customerName: String(body.customerName ?? ""),
      serviceId: String(body.serviceId ?? "geral"),
      serviceIds: Array.isArray(body.serviceIds)
        ? body.serviceIds.map((x: unknown) => String(x))
        : undefined,
      barberId: String(body.barberId ?? "geral"),
      date: String(body.date ?? ""),
      startTime: String(body.startTime ?? ""),
      endTime: body.endTime ? String(body.endTime) : undefined,
      durationMinutes:
        body.durationMinutes !== undefined
          ? Number(body.durationMinutes)
          : undefined,
      notes: body.notes ? String(body.notes) : "",
      origin: body.origin === "walkin" ? "walkin" : "scheduled",
      paid: body.paid !== undefined ? Boolean(body.paid) : undefined,
      paymentMethodId: body.paymentMethodId
        ? String(body.paymentMethodId)
        : undefined,
      paymentMethodName: body.paymentMethodName
        ? String(body.paymentMethodName)
        : undefined,
      feePercent:
        body.feePercent !== undefined ? Number(body.feePercent) : undefined,
    });
    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao cadastrar agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
