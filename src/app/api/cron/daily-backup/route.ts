import { NextRequest, NextResponse } from "next/server";
import { saveDailyCloudBackup } from "@/lib/backup-store";

export async function GET(request: NextRequest) {
  // Optional CRON_SECRET verification when configured in Vercel
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const auth = request.headers.get("authorization") ?? "";
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const summary = await saveDailyCloudBackup("vercel-cron-diario");
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    console.error("Daily backup cron error:", error);
    return NextResponse.json(
      { error: "Erro ao executar backup diário." },
      { status: 500 }
    );
  }
}
