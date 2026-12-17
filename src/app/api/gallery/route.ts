import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  createGalleryImage,
  getGalleryStorageInfo,
  listGalleryImages,
} from "@/lib/gallery-store";

export async function GET() {
  try {
    const images = await listGalleryImages();
    return NextResponse.json({
      images,
      ...getGalleryStorageInfo(),
    });
  } catch (error) {
    console.error("Error listing gallery:", error);
    return NextResponse.json(
      { error: "Erro ao carregar galeria de imagens." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = await request.json();
    const image = await createGalleryImage({
      title: String(body.title ?? ""),
      category: String(body.category ?? "Fade"),
      caption: body.caption ? String(body.caption) : "",
      imageBase64: String(body.imageBase64 ?? ""),
    });

    return NextResponse.json(
      { image, ...getGalleryStorageInfo() },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao salvar imagem.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
