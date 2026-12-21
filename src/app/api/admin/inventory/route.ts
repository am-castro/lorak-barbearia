import { NextRequest, NextResponse } from "next/server";
import { AdminAuthError, verifyAdminRequest } from "@/lib/admin-auth";
import {
  adjustProductStock,
  createExpense,
  deleteExpense,
  deleteProduct,
  deleteProductSale,
  getInventorySnapshot,
  markRecurringExpensePaid,
  recordProductSale,
  toggleProductActive,
  upsertProduct,
} from "@/lib/inventory-store";

export async function GET(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const snapshot = await getInventorySnapshot();
    return NextResponse.json(snapshot);
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao carregar estoque." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await verifyAdminRequest(request);
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");

    if (action === "upsert_product") {
      const product = await upsertProduct({
        id: typeof body.id === "string" ? body.id : undefined,
        name: String(body.name ?? ""),
        category: typeof body.category === "string" ? body.category : undefined,
        costCents: Number(body.costCents ?? 0),
        saleCents: Number(body.saleCents ?? 0),
        stockQty: Number(body.stockQty ?? 0),
        minStock: body.minStock !== undefined ? Number(body.minStock) : 3,
        active: body.active !== undefined ? Boolean(body.active) : true,
        imageBase64:
          body.imageBase64 === null
            ? null
            : typeof body.imageBase64 === "string"
              ? body.imageBase64
              : undefined,
      });
      return NextResponse.json({ product }, { status: 201 });
    }

    if (action === "adjust_stock") {
      const product = await adjustProductStock(
        String(body.productId ?? ""),
        Number(body.delta ?? 0)
      );
      return NextResponse.json({ product });
    }

    if (action === "toggle_active") {
      const product = await toggleProductActive(
        String(body.productId ?? ""),
        Boolean(body.active)
      );
      return NextResponse.json({ product });
    }

    if (action === "record_sale") {
      const sale = await recordProductSale({
        productId: String(body.productId ?? ""),
        quantity: Number(body.quantity ?? 1),
        unitSaleCents:
          body.unitSaleCents !== undefined
            ? Number(body.unitSaleCents)
            : undefined,
        feePercent:
          body.feePercent !== undefined ? Number(body.feePercent) : 0,
        paymentMethodName:
          typeof body.paymentMethodName === "string"
            ? body.paymentMethodName
            : undefined,
        barberName:
          typeof body.barberName === "string" ? body.barberName : undefined,
        customerName:
          typeof body.customerName === "string" ? body.customerName : undefined,
        date: typeof body.date === "string" ? body.date : undefined,
      });
      return NextResponse.json({ sale }, { status: 201 });
    }

    if (action === "create_expense") {
      const expense = await createExpense({
        id: typeof body.id === "string" ? body.id : undefined,
        title: String(body.title ?? ""),
        category: typeof body.category === "string" ? body.category : undefined,
        amountCents: Number(body.amountCents ?? 0),
        date: typeof body.date === "string" ? body.date : undefined,
        notes: typeof body.notes === "string" ? body.notes : undefined,
        recurrence:
          body.recurrence === "monthly" || body.recurrence === "yearly"
            ? body.recurrence
            : "none",
        recurrenceDay:
          body.recurrenceDay !== undefined
            ? Number(body.recurrenceDay)
            : undefined,
        recurrenceMonth:
          body.recurrenceMonth !== undefined
            ? Number(body.recurrenceMonth)
            : undefined,
      });
      return NextResponse.json({ expense }, { status: 201 });
    }

    if (action === "mark_recurring_paid") {
      const expense = await markRecurringExpensePaid(String(body.id ?? ""));
      return NextResponse.json({ expense });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao processar ação." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  try {
    await verifyAdminRequest(request);
    const type = searchParams.get("type") ?? "";
    const id = searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json({ error: "ID não informado." }, { status: 400 });
    }

    if (type === "product") {
      await deleteProduct(id);
    } else if (type === "sale") {
      await deleteProductSale(id);
    } else if (type === "expense") {
      await deleteExpense(id);
    } else {
      return NextResponse.json({ error: "Tipo inválido." }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao excluir item." },
      { status: 400 }
    );
  }
}
