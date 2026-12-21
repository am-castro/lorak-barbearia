import { NextRequest, NextResponse } from "next/server";
import {
  getStorageMode,
  listAppointmentsByDate,
} from "@/lib/appointments-store";
import { getCatalog } from "@/lib/catalog-store";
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

    const [settings, catalog] = await Promise.all([
      getScheduleSettings(),
      getCatalog(),
    ]);

    const service =
      catalog.services.find((s) => s.id === serviceId) ??
      (catalog.services.length === 0
        ? {
            id: "geral",
            name: "Atendimento",
            durationMinutes: 30,
            priceCents: 0,
          }
        : undefined);

    if (!service) {
      return NextResponse.json(
        { error: "Serviço não encontrado." },
        { status: 400 }
      );
    }

    const schedule = getScheduleForDate(date, settings);
    if (!schedule.open || !schedule.close) {
      return NextResponse.json({
        date,
        closed: true,
        slots: [],
        storageMode: getStorageMode(),
      });
    }

    const activeBarbers = catalog.barbers.filter((b) => b.active);
    const activeBarberIds = activeBarbers.map((b) => b.id);
    const resolvedBarberId =
      activeBarbers.length === 0
        ? "geral"
        : activeBarbers.length === 1
          ? activeBarbers[0].id
          : barberId || "any";

    const existing = (await listAppointmentsByDate(date)).filter(
      (a) => a.origin !== "walkin"
    );
    const slots = generateTimeSlots(
      date,
      service.durationMinutes,
      existing,
      resolvedBarberId,
      settings,
      activeBarberIds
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
