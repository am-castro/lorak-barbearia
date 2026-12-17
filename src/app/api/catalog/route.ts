import { NextRequest, NextResponse } from "next/server";
import { getCatalog, saveCatalog } from "@/lib/catalog-store";

export async function GET() {
  try {
    const catalog = await getCatalog();
    return NextResponse.json(catalog);
  } catch (error) {
    console.error("Error fetching catalog:", error);
    return NextResponse.json(
      { error: "Erro ao carregar serviços e barbeiros." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const catalog = await saveCatalog({
      services: body.services,
      barbers: body.barbers,
    });
    return NextResponse.json(catalog);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao salvar serviços e barbeiros.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
