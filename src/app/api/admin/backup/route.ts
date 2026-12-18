import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  buildBackupPayload,
  listDailyCloudBackups,
  restoreBackupPayload,
} from "@/lib/backup-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    const user = await verifyAdminRequest(request);
    if (searchParams.get("list") === "snapshots") {
      const snapshots = await listDailyCloudBackups();
      return NextResponse.json({ snapshots });
    }
    const backup = await buildBackupPayload(user.email, true);
    return NextResponse.json({ backup });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Erro ao gerar backup." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = await request.json();
    const payload = body?.backup ?? body;
    const summary = await restoreBackupPayload(payload);
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao importar backup.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
