import { NextRequest, NextResponse } from "next/server";
import {
  adminDeleteAppointment,
  adminUpdateAppointment,
} from "@/lib/appointments-store";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const validStatuses = ["pending", "confirmed", "rejected", "cancelled"];
    const appointment = await adminUpdateAppointment(id, {
      date: body.date ? String(body.date) : undefined,
      startTime: body.startTime ? String(body.startTime) : undefined,
      status: validStatuses.includes(body.status) ? body.status : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      rejectionReason:
        typeof body.rejectionReason === "string"
          ? body.rejectionReason
          : undefined,
    });
    return NextResponse.json({ appointment });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao atualizar agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await adminDeleteAppointment(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao excluir agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
