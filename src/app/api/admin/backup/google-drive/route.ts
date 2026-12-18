import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import { uploadBackupToGoogleDrive } from "@/lib/backup-store";

export async function POST(request: NextRequest) {
  try {
    const user = await verifyAdminRequest(request);
    const body = await request.json();
    const googleAccessToken = String(body.googleAccessToken ?? "").trim();
    if (!googleAccessToken) {
      return NextResponse.json(
        { error: "Token de acesso do Google Drive não fornecido." },
        { status: 400 }
      );
    }

    const result = await uploadBackupToGoogleDrive(
      googleAccessToken,
      user.email
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error
        ? error.message
        : "Erro ao enviar backup para o Google Drive.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
