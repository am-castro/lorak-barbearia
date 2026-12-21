import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { getFirestoreDb } from "@/lib/firebase";
import { getFortalezaNow } from "@/lib/schedule";

export interface ProductRecord {
  id: string;
  name: string;
  category: string;
  costCents: number;
  saleCents: number;
  stockQty: number;
  minStock: number;
  active: boolean;
  imageBase64?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProductItem {
  id: string;
  name: string;
  category: string;
  saleCents: number;
  stockQty: number;
  imageBase64?: string;
}

export interface ProductSaleRecord {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitCostCents: number;
  unitSaleCents: number;
  totalCostCents: number;
  totalSaleCents: number;
  feePercent: number;
  feeCents: number;
  netSaleCents: number;
  netProfitCents: number;
  paymentMethodName?: string;
  barberName?: string;
  customerName?: string;
  date: string; // "YYYY-MM-DD"
  createdAt: string;
}

export type ExpenseCategory =
  | "Equipamento"
  | "Mantimento"
  | "Fixo"
  | "Manutenção"
  | "Outro";

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amountCents: number;
  date: string; // "YYYY-MM-DD"
  notes?: string;
  createdAt: string;
}

export interface InventorySnapshot {
  products: ProductRecord[];
  sales: ProductSaleRecord[];
  expenses: ExpenseRecord[];
}

function localPath(kind: "products" | "sales" | "expenses") {
  return path.join(process.cwd(), `.local-${kind}.json`);
}

async function readLocal<T>(kind: "products" | "sales" | "expenses"): Promise<T[]> {
  try {
    const raw = await fs.readFile(localPath(kind), "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

async function writeLocal<T>(
  kind: "products" | "sales" | "expenses",
  items: T[]
): Promise<void> {
  await fs.writeFile(localPath(kind), JSON.stringify(items, null, 2), "utf-8");
}

export async function listProducts(): Promise<ProductRecord[]> {
  const db = getFirestoreDb();
  let items: ProductRecord[];
  if (db) {
    const snap = await getDocs(collection(db, "products"));
    items = snap.docs.map((d) => d.data() as ProductRecord);
  } else {
    items = await readLocal<ProductRecord>("products");
  }
  return items.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export async function listPublicActiveProducts(): Promise<PublicProductItem[]> {
  const all = await listProducts();
  return all
    .filter((p) => p.active !== false && p.stockQty > 0)
    .map((p) => {
      const item: PublicProductItem = {
        id: p.id,
        name: p.name,
        category: p.category,
        saleCents: p.saleCents,
        stockQty: p.stockQty,
      };
      if (p.imageBase64) item.imageBase64 = p.imageBase64;
      return item;
    });
}

export async function listProductSales(): Promise<ProductSaleRecord[]> {
  const db = getFirestoreDb();
  let items: ProductSaleRecord[];
  if (db) {
    const snap = await getDocs(collection(db, "product_sales"));
    items = snap.docs.map((d) => d.data() as ProductSaleRecord);
  } else {
    items = await readLocal<ProductSaleRecord>("sales");
  }
  return items.sort((a, b) =>
    `${b.date}T${b.createdAt}`.localeCompare(`${a.date}T${a.createdAt}`)
  );
}

export async function listExpenses(): Promise<ExpenseRecord[]> {
  const db = getFirestoreDb();
  let items: ExpenseRecord[];
  if (db) {
    const snap = await getDocs(collection(db, "expenses"));
    items = snap.docs.map((d) => d.data() as ExpenseRecord);
  } else {
    items = await readLocal<ExpenseRecord>("expenses");
  }
  return items.sort((a, b) =>
    `${b.date}T${b.createdAt}`.localeCompare(`${a.date}T${a.createdAt}`)
  );
}

export async function getInventorySnapshot(): Promise<InventorySnapshot> {
  const [products, sales, expenses] = await Promise.all([
    listProducts(),
    listProductSales(),
    listExpenses(),
  ]);
  return { products, sales, expenses };
}

export async function upsertProduct(input: {
  id?: string;
  name: string;
  category?: string;
  costCents: number;
  saleCents: number;
  stockQty: number;
  minStock?: number;
  active?: boolean;
  imageBase64?: string | null;
}): Promise<ProductRecord> {
  const name = input.name.trim().slice(0, 80);
  if (name.length < 2) throw new Error("Informe o nome do produto.");

  const costCents = Math.max(0, Math.round(Number(input.costCents) || 0));
  const saleCents = Math.max(0, Math.round(Number(input.saleCents) || 0));
  const stockQty = Math.max(0, Math.round(Number(input.stockQty) || 0));
  const minStock = Math.max(0, Math.round(Number(input.minStock ?? 3) || 0));
  const category = (input.category || "Pomada").trim().slice(0, 40);

  const now = new Date().toISOString();
  const id = input.id?.trim() || crypto.randomUUID();
  const db = getFirestoreDb();

  let existing: ProductRecord | null = null;
  if (db) {
    const snap = await getDoc(doc(db, "products", id));
    if (snap.exists()) existing = snap.data() as ProductRecord;
  } else {
    const all = await readLocal<ProductRecord>("products");
    existing = all.find((p) => p.id === id) ?? null;
  }

  let resolvedImage: string | undefined;
  if (input.imageBase64 === null || input.imageBase64 === "") {
    resolvedImage = undefined;
  } else if (typeof input.imageBase64 === "string") {
    const trimmed = input.imageBase64.trim();
    if (trimmed.startsWith("data:image/")) {
      if (trimmed.length > 500_000) {
        throw new Error("A foto do produto está muito grande. Tente novamente.");
      }
      resolvedImage = trimmed;
    }
  } else if (existing?.imageBase64) {
    resolvedImage = existing.imageBase64;
  }

  const record: ProductRecord = {
    id,
    name,
    category,
    costCents,
    saleCents,
    stockQty,
    minStock,
    active:
      input.active !== undefined
        ? Boolean(input.active)
        : existing?.active ?? true,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  if (resolvedImage) {
    record.imageBase64 = resolvedImage;
  }

  if (db) {
    await setDoc(doc(db, "products", id), record);
  } else {
    const all = await readLocal<ProductRecord>("products");
    const idx = all.findIndex((p) => p.id === id);
    if (idx >= 0) all[idx] = record;
    else all.push(record);
    await writeLocal("products", all);
  }

  return record;
}

export async function adjustProductStock(
  productId: string,
  delta: number
): Promise<ProductRecord> {
  const products = await listProducts();
  const existing = products.find((p) => p.id === productId);
  if (!existing) throw new Error("Produto não encontrado.");
  const nextQty = Math.max(0, existing.stockQty + Math.round(delta));
  return upsertProduct({ ...existing, stockQty: nextQty });
}

export async function toggleProductActive(
  productId: string,
  active: boolean
): Promise<ProductRecord> {
  const products = await listProducts();
  const existing = products.find((p) => p.id === productId);
  if (!existing) throw new Error("Produto não encontrado.");
  return upsertProduct({ ...existing, active });
}

export async function deleteProduct(id: string): Promise<void> {
  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, "products", id));
    return;
  }
  const all = await readLocal<ProductRecord>("products");
  await writeLocal(
    "products",
    all.filter((p) => p.id !== id)
  );
}

export async function recordProductSale(input: {
  productId: string;
  quantity: number;
  unitSaleCents?: number;
  feePercent?: number;
  paymentMethodName?: string;
  barberName?: string;
  customerName?: string;
  date?: string;
}): Promise<ProductSaleRecord> {
  const products = await listProducts();
  const product = products.find((p) => p.id === input.productId);
  if (!product) throw new Error("Produto não encontrado no estoque.");

  const quantity = Math.max(1, Math.round(Number(input.quantity) || 1));
  if (product.stockQty < quantity) {
    throw new Error(
      `Estoque insuficiente (${product.stockQty} disponível para "${product.name}").`
    );
  }

  const unitCostCents = product.costCents;
  const unitSaleCents =
    input.unitSaleCents !== undefined && Number(input.unitSaleCents) >= 0
      ? Math.round(Number(input.unitSaleCents))
      : product.saleCents;

  const totalCostCents = unitCostCents * quantity;
  const totalSaleCents = unitSaleCents * quantity;

  const rawFee = Number(input.feePercent ?? 0);
  const feePercent =
    Number.isFinite(rawFee) && rawFee >= 0 && rawFee <= 100
      ? Math.round(rawFee * 10000) / 10000
      : 0;
  const feeCents = Math.round(totalSaleCents * (feePercent / 100));
  const netSaleCents = Math.max(0, totalSaleCents - feeCents);
  const netProfitCents = netSaleCents - totalCostCents;

  const date =
    input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date)
      ? input.date
      : getFortalezaNow().dateStr;

  const record: ProductSaleRecord = {
    id: crypto.randomUUID(),
    productId: product.id,
    productName: product.name,
    quantity,
    unitCostCents,
    unitSaleCents,
    totalCostCents,
    totalSaleCents,
    feePercent,
    feeCents,
    netSaleCents,
    netProfitCents,
    ...(input.paymentMethodName?.trim()
      ? { paymentMethodName: input.paymentMethodName.trim().slice(0, 50) }
      : {}),
    ...(input.barberName?.trim()
      ? { barberName: input.barberName.trim().slice(0, 60) }
      : {}),
    ...(input.customerName?.trim()
      ? { customerName: input.customerName.trim().slice(0, 80) }
      : {}),
    date,
    createdAt: new Date().toISOString(),
  };

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, "product_sales", record.id), record);
  } else {
    const all = await readLocal<ProductSaleRecord>("sales");
    all.unshift(record);
    await writeLocal("sales", all);
  }

  await upsertProduct({
    ...product,
    stockQty: Math.max(0, product.stockQty - quantity),
  });

  return record;
}

export async function deleteProductSale(saleId: string): Promise<void> {
  const sales = await listProductSales();
  const target = sales.find((s) => s.id === saleId);

  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, "product_sales", saleId));
  } else {
    await writeLocal(
      "sales",
      sales.filter((s) => s.id !== saleId)
    );
  }

  if (target) {
    await adjustProductStock(target.productId, target.quantity).catch(() => {});
  }
}

const VALID_EXPENSE_CATS: ExpenseCategory[] = [
  "Equipamento",
  "Mantimento",
  "Fixo",
  "Manutenção",
  "Outro",
];

export async function createExpense(input: {
  title: string;
  category?: string;
  amountCents: number;
  date?: string;
  notes?: string;
}): Promise<ExpenseRecord> {
  const title = input.title.trim().slice(0, 100);
  if (title.length < 2) throw new Error("Informe a descrição do gasto.");

  const amountCents = Math.max(0, Math.round(Number(input.amountCents) || 0));
  if (amountCents <= 0) throw new Error("Informe um valor maior que zero.");

  const category = VALID_EXPENSE_CATS.includes(input.category as ExpenseCategory)
    ? (input.category as ExpenseCategory)
    : "Mantimento";

  const date =
    input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date)
      ? input.date
      : getFortalezaNow().dateStr;

  const record: ExpenseRecord = {
    id: crypto.randomUUID(),
    title,
    category,
    amountCents,
    date,
    ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 240) } : {}),
    createdAt: new Date().toISOString(),
  };

  const db = getFirestoreDb();
  if (db) {
    await setDoc(doc(db, "expenses", record.id), record);
  } else {
    const all = await readLocal<ExpenseRecord>("expenses");
    all.unshift(record);
    await writeLocal("expenses", all);
  }

  return record;
}

export async function deleteExpense(id: string): Promise<void> {
  const db = getFirestoreDb();
  if (db) {
    await deleteDoc(doc(db, "expenses", id));
    return;
  }
  const all = await readLocal<ExpenseRecord>("expenses");
  await writeLocal(
    "expenses",
    all.filter((e) => e.id !== id)
  );
}
