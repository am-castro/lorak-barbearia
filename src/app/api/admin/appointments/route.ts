import { NextRequest, NextResponse } from "next/server";
import { getStorageMode, listAllAppointments } from "@/lib/appointments-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    const date = searchParams.get("date") ?? undefined;
    const appointments = await listAllAppointments(date);
    return NextResponse.json({
      appointments,
      storageMode: getStorageMode(),
    });
  } catch (error) {
    console.error("Error listing admin appointments:", error);
    return NextResponse.json(
      { error: "Erro ao carregar agendamentos." },
      { status: 500 }
    );
  }
}
