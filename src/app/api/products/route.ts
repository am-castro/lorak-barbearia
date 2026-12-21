import { NextResponse } from "next/server";
import { listPublicActiveProducts } from "@/lib/inventory-store";

export async function GET() {
  try {
    const products = await listPublicActiveProducts();
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json(
      { error: "Erro ao carregar produtos." },
      { status: 500 }
    );
  }
}
