import { NextRequest, NextResponse } from "next/server";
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
    const body = await request.json();
    const image = await createGalleryImage({
      title: String(body.title ?? ""),
      category: String(body.category ?? "Fade"),
      caption: body.caption ? String(body.caption) : "",
      imageBase64: String(body.imageBase64 ?? ""),
      adminPin: body.adminPin ? String(body.adminPin) : undefined,
    });

    return NextResponse.json(
      { image, ...getGalleryStorageInfo() },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro ao salvar imagem.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
