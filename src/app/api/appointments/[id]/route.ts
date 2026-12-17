import { NextRequest, NextResponse } from "next/server";
import { cancelAppointment } from "@/lib/appointments-store";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const phone = String(body.phone ?? "");

    const appointment = await cancelAppointment(id, phone);
    return NextResponse.json({ appointment });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao cancelar agendamento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
