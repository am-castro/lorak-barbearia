import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  adminDeleteAppointment,
  adminUpdateAppointment,
} from "@/lib/appointments-store";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifyAdminRequest(request);
    const { id } = await context.params;
    const body = await request.json();
    const validStatuses = ["pending", "confirmed", "rejected", "cancelled"];
    const appointment = await adminUpdateAppointment(id, {
      date: body.date ? String(body.date) : undefined,
      startTime: body.startTime ? String(body.startTime) : undefined,
      durationMinutes:
        body.durationMinutes !== undefined
          ? Number(body.durationMinutes)
          : undefined,
      serviceIds: Array.isArray(body.serviceIds)
        ? body.serviceIds.map((s: unknown) => String(s))
        : undefined,
      status: validStatuses.includes(body.status) ? body.status : undefined,
      paid: typeof body.paid === "boolean" ? body.paid : undefined,
      paymentMethodId:
        typeof body.paymentMethodId === "string"
          ? body.paymentMethodId
          : undefined,
      paymentMethodName:
        typeof body.paymentMethodName === "string"
          ? body.paymentMethodName
          : undefined,
      feePercent:
        body.feePercent !== undefined ? Number(body.feePercent) : undefined,
      tipCents:
        body.tipCents !== undefined ? Number(body.tipCents) : undefined,
      discountCents:
        body.discountCents !== undefined
          ? Number(body.discountCents)
          : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      rejectionReason:
        typeof body.rejectionReason === "string"
          ? body.rejectionReason
          : undefined,
    });
    return NextResponse.json({ appointment });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao atualizar agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifyAdminRequest(request);
    const { id } = await context.params;
    await adminDeleteAppointment(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao excluir agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
