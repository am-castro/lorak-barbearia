import { NextRequest, NextResponse } from "next/server";
import { deleteGalleryImage } from "@/lib/gallery-store";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    let adminPin: string | undefined;
    try {
      const body = await request.json();
      if (body?.adminPin) adminPin = String(body.adminPin);
    } catch {
      // body optional
    }

    await deleteGalleryImage(id, adminPin);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao remover imagem.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
