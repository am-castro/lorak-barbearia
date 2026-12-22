import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  deleteCustomer,
  listCustomers,
  upsertCustomer,
} from "@/lib/customers-store";

export async function GET(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const customers = await listCustomers();
    return NextResponse.json({ customers });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "Erro ao carregar clientes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = await request.json();
    const customer = await upsertCustomer({
      phone: String(body.phone ?? ""),
      name: String(body.name ?? ""),
      notes: body.notes ? String(body.notes) : "",
      birthDate: typeof body.birthDate === "string" ? body.birthDate : undefined,
    });
    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao cadastrar cliente.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    await verifyAdminRequest(request);
    const phone = searchParams.get("phone") ?? "";
    await deleteCustomer(phone);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const message =
      error instanceof Error ? error.message : "Erro ao remover cliente.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
