import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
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
    await verifyAdminRequest(request);
    const body = await request.json();
    const catalog = await saveCatalog({
      services: body.services,
      barbers: body.barbers,
    });
    return NextResponse.json(catalog);
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao salvar serviços e barbeiros.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
