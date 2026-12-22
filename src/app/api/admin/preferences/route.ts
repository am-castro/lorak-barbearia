import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  getUserAdminPreferences,
  saveUserAdminPreferences,
  type UserAdminPreferences,
} from "@/lib/user-preferences-store";

export async function GET(request: NextRequest) {
  new URL(request.url);
  try {
    const user = await verifyAdminRequest(request);
    const preferences = await getUserAdminPreferences(user.email);
    return NextResponse.json({ preferences });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Erro ao carregar preferências." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await verifyAdminRequest(request);
    const body = (await request.json()) as Partial<UserAdminPreferences>;
    const preferences = await saveUserAdminPreferences(user.email, body);
    return NextResponse.json({ preferences });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Erro ao salvar preferências." },
      { status: 400 }
    );
  }
}
