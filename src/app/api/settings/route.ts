import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  getScheduleSettings,
  saveScheduleSettings,
} from "@/lib/settings-store";

export async function GET() {
  try {
    const settings = await getScheduleSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Error fetching settings:", error);
    return NextResponse.json(
      { error: "Erro ao buscar configurações de horário." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = await request.json();
    const settings = await saveScheduleSettings({
      openingHours: body.openingHours,
      slotIntervalMinutes: body.slotIntervalMinutes,
      blockedDates: body.blockedDates,
      dateOverrides:
        body.dateOverrides && typeof body.dateOverrides === "object"
          ? body.dateOverrides
          : undefined,
      whatsappPhone:
        typeof body.whatsappPhone === "string" ? body.whatsappPhone : undefined,
      inactiveAlertMonths:
        body.inactiveAlertMonths !== undefined
          ? Number(body.inactiveAlertMonths)
          : undefined,
      messageTemplates:
        body.messageTemplates && typeof body.messageTemplates === "object"
          ? body.messageTemplates
          : undefined,
      paymentMethods: Array.isArray(body.paymentMethods)
        ? body.paymentMethods
        : undefined,
    });
    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao salvar configurações de horário.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
