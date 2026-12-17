import { NextRequest, NextResponse } from "next/server";
import { getActiveBarbers, getServiceById } from "@/config/barbershop";
import {
  getStorageMode,
  listAppointmentsByDate,
} from "@/lib/appointments-store";
import { generateTimeSlots, getScheduleForDate } from "@/lib/schedule";
import { getScheduleSettings } from "@/lib/settings-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    const date = searchParams.get("date") ?? "";
    const serviceId = searchParams.get("serviceId") ?? "";
    const barberId = searchParams.get("barberId") ?? "any";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "Parâmetro 'date' inválido. Use YYYY-MM-DD." },
        { status: 400 }
      );
    }

    const service = getServiceById(serviceId);
    if (!service) {
      return NextResponse.json(
        { error: "Serviço não encontrado." },
        { status: 400 }
      );
    }

    const settings = await getScheduleSettings();
    const schedule = getScheduleForDate(date, settings);
    if (!schedule.open || !schedule.close) {
      return NextResponse.json({
        date,
        closed: true,
        slots: [],
        storageMode: getStorageMode(),
      });
    }

    const activeBarbers = getActiveBarbers();
    const resolvedBarberId =
      activeBarbers.length === 1 ? activeBarbers[0].id : barberId || "any";

    const existing = await listAppointmentsByDate(date);
    const slots = generateTimeSlots(
      date,
      service.durationMinutes,
      existing,
      resolvedBarberId,
      settings
    );

    return NextResponse.json({
      date,
      closed: false,
      open: schedule.open,
      close: schedule.close,
      slots,
      storageMode: getStorageMode(),
    });
  } catch (error) {
    console.error("Error fetching availability:", error);
    return NextResponse.json(
      { error: "Erro ao consultar horários disponíveis." },
      { status: 500 }
    );
  }
}
