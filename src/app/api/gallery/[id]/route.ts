import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import { deleteGalleryImage } from "@/lib/gallery-store";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await verifyAdminRequest(request);
    const { id } = await context.params;
    await deleteGalleryImage(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao remover imagem.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
