import { NextRequest, NextResponse } from "next/server";
import {
  AdminAuthError,
  OWNER_ADMIN_EMAILS,
  getAllowedAdminEmails,
  saveAllowedAdminEmails,
  verifyAdminRequest,
} from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  try {
    const user = await verifyAdminRequest(request);
    const emails = await getAllowedAdminEmails();
    return NextResponse.json({
      user,
      emails,
      ownerEmails: OWNER_ADMIN_EMAILS,
    });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Erro ao verificar permissão." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = await request.json();
    if (!Array.isArray(body.emails)) {
      return NextResponse.json(
        { error: "Lista de e-mails inválida." },
        { status: 400 }
      );
    }
    const emails = await saveAllowedAdminEmails(
      body.emails.map((e: unknown) => String(e ?? ""))
    );
    return NextResponse.json({
      emails,
      ownerEmails: OWNER_ADMIN_EMAILS,
    });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Erro ao salvar e-mails autorizados." },
      { status: 500 }
    );
  }
}
