import { NextRequest, NextResponse } from "next/server";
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
    const body = await request.json();
    const settings = await saveScheduleSettings({
      openingHours: body.openingHours,
      slotIntervalMinutes: body.slotIntervalMinutes,
      blockedDates: body.blockedDates,
    });
    return NextResponse.json({ settings });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao salvar configurações de horário.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
