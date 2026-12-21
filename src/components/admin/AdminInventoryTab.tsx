"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  Camera,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  DEFAULT_PAYMENT_METHODS,
  formatPriceBRL,
  type BarberProfile,
  type PaymentMethodConfig,
} from "@/config/barbershop";
import type {
  ExpenseCategory,
  ExpenseRecord,
  ProductRecord,
  ProductSaleRecord,
} from "@/lib/inventory-store";
import { getFortalezaNow } from "@/lib/schedule";

interface AdminInventoryTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

async function compressProductImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Erro ao ler a imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo de imagem inválido."));
      img.onload = () => {
        const maxSide = 720;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Erro ao processar a foto."));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

type SubTab = "products" | "sales" | "expenses";

const PRODUCT_CATEGORIES = [
  "Pomada",
  "Óleo",
  "Balm",
  "Shampoo",
  "Gel / Spray",
  "Acessório",
  "Outro",
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Equipamento",
  "Mantimento",
  "Fixo",
  "Manutenção",
  "Outro",
];

function formatDateBRShort(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function parseBRLToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, "").replace(",", ".");
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) : 0;
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function AdminInventoryTab({ getAuthHeaders }: AdminInventoryTabProps) {
  const [subTab, setSubTab] = useState<SubTab>("products");
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [sales, setSales] = useState<ProductSaleRecord[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(
    DEFAULT_PAYMENT_METHODS
  );
  const [barbers, setBarbers] = useState<BarberProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [todayIso, setTodayIso] = useState("");

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [productModal, setProductModal] = useState<{
    id?: string;
    name: string;
    category: string;
    costInput: string;
    saleInput: string;
    stockQty: string;
    minStock: string;
    active: boolean;
    imageBase64: string;
  } | null>(null);

  const [sellModal, setSellModal] = useState<{
    product: ProductRecord;
    quantity: number;
    unitSaleInput: string;
    paymentMethodId: string;
    barberName: string;
    customerName: string;
    date: string;
  } | null>(null);

  const [expenseModal, setExpenseModal] = useState<{
    title: string;
    category: ExpenseCategory;
    amountInput: string;
    date: string;
    notes: string;
  } | null>(null);

  useEffect(() => {
    setTodayIso(getFortalezaNow().dateStr);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const [invRes, setRes, catRes] = await Promise.all([
        fetch("/api/admin/inventory", { headers, cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/catalog", { cache: "no-store" }),
      ]);
      if (invRes.ok) {
        const data = await invRes.json();
        setProducts(Array.isArray(data.products) ? data.products : []);
        setSales(Array.isArray(data.sales) ? data.sales : []);
        setExpenses(Array.isArray(data.expenses) ? data.expenses : []);
      }
      if (setRes.ok) {
        const sData = await setRes.json();
        if (Array.isArray(sData?.settings?.paymentMethods)) {
          setPaymentMethods(sData.settings.paymentMethods);
        }
      }
      if (catRes.ok) {
        const cData = await catRes.json();
        if (Array.isArray(cData?.barbers)) {
          setBarbers(cData.barbers.filter((b: BarberProfile) => b.active));
        }
      }
    } catch {
      setErrorMsg("Não foi possível carregar o estoque e gastos.");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const stockSummary = useMemo(() => {
    let totalUnits = 0;
    let totalCostValueCents = 0;
    let totalPotentialSaleCents = 0;
    let lowStockCount = 0;
    for (const p of products) {
      totalUnits += p.stockQty;
      totalCostValueCents += p.costCents * p.stockQty;
      totalPotentialSaleCents += p.saleCents * p.stockQty;
      if (p.stockQty <= p.minStock) lowStockCount++;
    }
    return {
      totalUnits,
      totalCostValueCents,
      totalPotentialSaleCents,
      lowStockCount,
    };
  }, [products]);

  const salesSummary = useMemo(() => {
    let totalSaleCents = 0;
    let totalCostCents = 0;
    let totalFeeCents = 0;
    let totalNetProfitCents = 0;
    let unitsSold = 0;
    for (const s of sales) {
      totalSaleCents += s.totalSaleCents;
      totalCostCents += s.totalCostCents;
      totalFeeCents += s.feeCents;
      totalNetProfitCents += s.netProfitCents;
      unitsSold += s.quantity;
    }
    return {
      totalSaleCents,
      totalCostCents,
      totalFeeCents,
      totalNetProfitCents,
      unitsSold,
    };
  }, [sales]);

  const totalExpensesCents = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amountCents, 0),
    [expenses]
  );

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!productModal) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_product",
          id: productModal.id,
          name: productModal.name,
          category: productModal.category,
          costCents: parseBRLToCents(productModal.costInput),
          saleCents: parseBRLToCents(productModal.saleInput),
          stockQty: Number(productModal.stockQty) || 0,
          minStock: Number(productModal.minStock) || 3,
          active: productModal.active,
          imageBase64: productModal.imageBase64 || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar produto.");
      setProductModal(null);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStock(productId: string, delta: number) {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "adjust_stock", productId, delta }),
      });
      if (res.ok) await loadAll();
    } catch {
      // ignore
    }
  }

  async function handleToggleActive(p: ProductRecord) {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_active",
          productId: p.id,
          active: !p.active,
        }),
      });
      if (res.ok) await loadAll();
    } catch {
      // ignore
    }
  }

  async function handleRecordSale(e: React.FormEvent) {
    e.preventDefault();
    if (!sellModal) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const pm = paymentMethods.find((p) => p.id === sellModal.paymentMethodId);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "record_sale",
          productId: sellModal.product.id,
          quantity: sellModal.quantity,
          unitSaleCents: parseBRLToCents(sellModal.unitSaleInput),
          feePercent: pm?.feePercent ?? 0,
          paymentMethodName: pm?.name ?? "Sem forma (0%)",
          barberName: sellModal.barberName,
          customerName: sellModal.customerName,
          date: sellModal.date || todayIso,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao registrar venda.");
      setSellModal(null);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao vender.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!expenseModal) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_expense",
          title: expenseModal.title,
          category: expenseModal.category,
          amountCents: parseBRLToCents(expenseModal.amountInput),
          date: expenseModal.date || todayIso,
          notes: expenseModal.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao lançar gasto.");
      setExpenseModal(null);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao lançar gasto.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(
    type: "product" | "sale" | "expense",
    id: string,
    label: string
  ) {
    if (!window.confirm(`Deseja excluir "${label}"?`)) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(
        `/api/admin/inventory?type=${type}&id=${encodeURIComponent(id)}`,
        { method: "DELETE", headers }
      );
      if (res.ok) await loadAll();
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl uppercase tracking-wide text-white">
            Produtos, Estoque &amp; Gastos
          </h2>
          <p className="text-[11px] text-zinc-400">
            Ative/desative na vitrine do site, controle lucros e gastos do mês
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          title="Atualizar"
          className="p-2 rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-orange-400 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border border-zinc-800 bg-zinc-950">
        {(
          [
            ["products", `Estoque (${products.length})`, Package],
            ["sales", `Vendas (${sales.length})`, ShoppingBag],
            ["expenses", `Gastos (${expenses.length})`, Receipt],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 px-1.5 text-[11px] font-bold transition cursor-pointer truncate ${
              subTab === key
                ? "bg-orange-500 text-zinc-950"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        </div>
      ) : subTab === "products" ? (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Em Estoque
              </p>
              <p className="font-display text-2xl text-white mt-0.5">
                {stockSummary.totalUnits}{" "}
                <span className="text-xs font-sans text-zinc-500">un.</span>
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Custo Estoque
              </p>
              <p className="font-display text-xl text-white mt-0.5">
                {formatPriceBRL(stockSummary.totalCostValueCents)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                Potencial Venda
              </p>
              <p className="font-display text-xl text-emerald-400 mt-0.5">
                {formatPriceBRL(stockSummary.totalPotentialSaleCents)}
              </p>
            </div>
            <div
              className={`rounded-2xl border p-3 ${
                stockSummary.lowStockCount > 0
                  ? "border-amber-500/40 bg-amber-500/10"
                  : "border-zinc-800 bg-zinc-950"
              }`}
            >
              <p className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Estoque Baixo
              </p>
              <p className="font-display text-2xl text-amber-400 mt-0.5">
                {stockSummary.lowStockCount}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setProductModal({
                name: "",
                category: "Pomada",
                costInput: "",
                saleInput: "",
                stockQty: "5",
                minStock: "3",
                active: true,
                imageBase64: "",
              })
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-500 py-3 px-4 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Cadastrar Novo Produto
          </button>

          {products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400 space-y-1">
              <p className="text-sm font-semibold text-white">
                Nenhum produto cadastrado
              </p>
              <p>
                Cadastre pomadas, óleos ou balms — produtos ativos aparecem automaticamente na vitrine do site.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((p) => {
                const unitProfit = p.saleCents - p.costCents;
                const marginPct =
                  p.saleCents > 0
                    ? Math.round((unitProfit / p.saleCents) * 100)
                    : 0;
                const isLow = p.stockQty <= p.minStock;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border bg-zinc-950 p-4 space-y-3 transition ${
                      !p.active
                        ? "border-zinc-800/60 opacity-70"
                        : isLow
                          ? "border-amber-500/45"
                          : "border-zinc-800"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      {p.imageBase64 && (
                        <div className="w-16 h-16 rounded-xl overflow-hidden border border-zinc-800 bg-black shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.imageBase64}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
                            {p.category}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              p.active
                                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/35"
                                : "bg-zinc-800 text-zinc-400 border-zinc-700"
                            }`}
                          >
                            {p.active ? "Ativo no Site" : "Inativo (Oculto)"}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              p.stockQty === 0
                                ? "bg-red-500/15 text-red-400 border-red-500/35"
                                : isLow
                                  ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                                  : "bg-zinc-900 text-zinc-300 border-zinc-800"
                            }`}
                          >
                            {p.stockQty === 0
                              ? "Sem estoque"
                              : `${p.stockQty} un.`}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white mt-1.5 truncate">
                          {p.name}
                        </h3>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-base font-extrabold text-orange-400">
                          {formatPriceBRL(p.saleCents)}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          Compra: {formatPriceBRL(p.costCents)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Lucro por unidade</span>
                      <span
                        className={`font-bold ${
                          unitProfit >= 0 ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {formatPriceBRL(unitProfit)} ({marginPct}%)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={p.stockQty <= 0}
                        onClick={() =>
                          setSellModal({
                            product: p,
                            quantity: 1,
                            unitSaleInput: centsToInput(p.saleCents),
                            paymentMethodId: paymentMethods[0]?.id ?? "",
                            barberName: barbers[0]?.name ?? "",
                            customerName: "",
                            date: todayIso,
                          })
                        }
                        className="flex-1 min-w-[105px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2 px-3 text-xs font-extrabold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 transition cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Vender
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition cursor-pointer ${
                          p.active
                            ? "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-amber-500/50 hover:text-amber-300"
                            : "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950"
                        }`}
                        title={
                          p.active
                            ? "Desativar (ocultar da vitrine)"
                            : "Ativar na vitrine do site"
                        }
                      >
                        {p.active ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            Ocultar
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            Ativar
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickStock(p.id, 1)}
                        className="rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs font-bold text-zinc-200 hover:border-orange-500/60 cursor-pointer"
                        title="Adicionar +1 unidade ao estoque"
                      >
                        +1
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setProductModal({
                            id: p.id,
                            name: p.name,
                            category: p.category,
                            costInput: centsToInput(p.costCents),
                            saleInput: centsToInput(p.saleCents),
                            stockQty: String(p.stockQty),
                            minStock: String(p.minStock),
                            active: p.active !== false,
                            imageBase64: p.imageBase64 ?? "",
                          })
                        }
                        className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
                        title="Editar produto"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete("product", p.id, p.name)}
                        className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-red-400 cursor-pointer"
                        title="Excluir produto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : subTab === "sales" ? (
        <div className="space-y-4 animate-fade-in-up">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl border border-emerald-500/35 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                Lucro Líquido
              </p>
              <p className="font-display text-xl text-emerald-400 mt-0.5">
                {formatPriceBRL(salesSummary.totalNetProfitCents)}
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Receita Bruta
              </p>
              <p className="font-display text-xl text-white mt-0.5">
                {formatPriceBRL(salesSummary.totalSaleCents)}
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Custo Produtos
              </p>
              <p className="font-display text-xl text-zinc-300 mt-0.5">
                -{formatPriceBRL(salesSummary.totalCostCents)}
              </p>
            </div>
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
                Itens Vendidos
              </p>
              <p className="font-display text-2xl text-orange-400 mt-0.5">
                {salesSummary.unitsSold}
              </p>
            </div>
          </div>

          {sales.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400">
              Nenhuma venda registrada ainda. Vá em <strong>Estoque</strong> e toque em <strong>Vender</strong>.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sales.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-white">
                        {s.quantity}x {s.productName}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Lucro {formatPriceBRL(s.netProfitCents)}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {formatDateBRShort(s.date)} • Venda{" "}
                      <strong className="text-zinc-200">
                        {formatPriceBRL(s.totalSaleCents)}
                      </strong>{" "}
                      • Custo {formatPriceBRL(s.totalCostCents)}
                      {s.feeCents > 0 ? ` • Taxa -${formatPriceBRL(s.feeCents)}` : ""}
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      {s.paymentMethodName || "Sem forma"}
                      {s.barberName ? ` • Barbeiro: ${s.barberName}` : ""}
                      {s.customerName ? ` • Cliente: ${s.customerName}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleDelete(
                        "sale",
                        s.id,
                        `venda de ${s.quantity}x ${s.productName} (estorna o estoque)`
                      )
                    }
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          <div className="rounded-2xl border border-red-500/30 bg-zinc-950 p-4">
            <p className="text-[11px] uppercase tracking-wider text-red-400 font-bold flex items-center gap-1.5">
              <ArrowDownCircle className="w-3.5 h-3.5" />
              Total em Gastos &amp; Mantimentos
            </p>
            <p className="font-display text-3xl text-red-400 mt-0.5">
              -{formatPriceBRL(totalExpensesCents)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Secadores, pentes, lâminas, aluguel e insumos que não são vendidos
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setExpenseModal({
                title: "",
                category: "Mantimento",
                amountInput: "",
                date: todayIso,
                notes: "",
              })
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-500 py-3 px-4 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Lançar Gasto / Mantimento
          </button>

          {expenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400">
              Nenhum gasto registrado ainda.
            </div>
          ) : (
            <div className="space-y-2.5">
              {expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
                        {ex.category}
                      </span>
                      <span className="text-xs font-bold text-white">
                        {ex.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {formatDateBRShort(ex.date)}
                      {ex.notes ? ` • ${ex.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-extrabold text-red-400">
                      -{formatPriceBRL(ex.amountCents)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete("expense", ex.id, ex.title)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL CRIAR / EDITAR PRODUTO */}
      {productModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveProduct}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3.5 max-h-[90vh] overflow-y-auto animate-fade-in-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                {productModal.id ? "Editar Produto" : "Novo Produto para Venda"}
              </h3>
              <button
                type="button"
                onClick={() => setProductModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Nome do Produto *</label>
              <input
                type="text"
                required
                placeholder="Ex: Pomada Matte 150g"
                value={productModal.name}
                onChange={(e) =>
                  setProductModal({ ...productModal, name: e.target.value })
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Categoria</label>
              <select
                value={productModal.category}
                onChange={(e) =>
                  setProductModal({ ...productModal, category: e.target.value })
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Valor de Compra (R$) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="18,00"
                  value={productModal.costInput}
                  onChange={(e) =>
                    setProductModal({ ...productModal, costInput: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Valor de Venda (R$) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="40,00"
                  value={productModal.saleInput}
                  onChange={(e) =>
                    setProductModal({ ...productModal, saleInput: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            {(() => {
              const cost = parseBRLToCents(productModal.costInput);
              const sale = parseBRLToCents(productModal.saleInput);
              const profit = sale - cost;
              const margin = sale > 0 ? Math.round((profit / sale) * 100) : 0;
              return (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Lucro estimado / un.</span>
                  <span
                    className={`font-bold ${
                      profit >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {formatPriceBRL(profit)} ({margin}%)
                  </span>
                </div>
              );
            })()}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Qtd em Estoque</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={productModal.stockQty}
                  onChange={(e) =>
                    setProductModal({ ...productModal, stockQty: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Aviso Estoque Mín.</label>
                <input
                  type="number"
                  min={0}
                  value={productModal.minStock}
                  onChange={(e) =>
                    setProductModal({ ...productModal, minStock: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            {/* Foto do Produto (Câmera ou Galeria -> Base64) */}
            <div className="space-y-2 pt-1">
              <label className="text-[11px] text-zinc-400 block">
                Foto do Produto (exibida na Loja da Selva)
              </label>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    const b64 = await compressProductImage(file);
                    setProductModal((prev) =>
                      prev ? { ...prev, imageBase64: b64 } : prev
                    );
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error ? err.message : "Erro ao processar foto."
                    );
                  }
                }}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    const b64 = await compressProductImage(file);
                    setProductModal((prev) =>
                      prev ? { ...prev, imageBase64: b64 } : prev
                    );
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error ? err.message : "Erro ao processar imagem."
                    );
                  }
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/10 py-2.5 px-3 text-xs font-bold text-orange-300 hover:bg-orange-500/20 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Tirar Foto
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 px-3 text-xs font-bold text-zinc-200 hover:border-orange-500/50 transition cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-orange-400" />
                  Da Galeria
                </button>
              </div>

              {productModal.imageBase64 && (
                <div className="relative inline-block mt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={productModal.imageBase64}
                    alt="Prévia do produto"
                    className="h-28 w-28 rounded-xl border border-orange-500/40 object-cover bg-black"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setProductModal({ ...productModal, imageBase64: "" })
                    }
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow cursor-pointer"
                    title="Remover foto"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={productModal.active}
                onChange={(e) =>
                  setProductModal({ ...productModal, active: e.target.checked })
                }
                className="accent-orange-500 w-4 h-4"
              />
              Ativo na vitrine da landing page (visível para clientes comprarem)
            </label>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-extrabold text-zinc-950 hover:bg-orange-400 transition cursor-pointer disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar Produto"}
            </button>
          </form>
        </div>
      )}

      {/* MODAL VENDER PRODUTO */}
      {sellModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleRecordSale}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3.5 max-h-[90vh] overflow-y-auto animate-fade-in-up"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg uppercase text-white">
                  Registrar Venda
                </h3>
                <p className="text-xs text-zinc-400">
                  {sellModal.product.name} ({sellModal.product.stockQty} em estoque)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSellModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Quantidade</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSellModal({
                        ...sellModal,
                        quantity: Math.max(1, sellModal.quantity - 1),
                      })
                    }
                    className="w-9 h-10 rounded-xl border border-zinc-700 bg-zinc-900 text-white font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="flex-1 text-center font-bold text-white">
                    {sellModal.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSellModal({
                        ...sellModal,
                        quantity: Math.min(
                          sellModal.product.stockQty,
                          sellModal.quantity + 1
                        ),
                      })
                    }
                    className="w-9 h-10 rounded-xl border border-zinc-700 bg-zinc-900 text-white font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Preço Unit. (R$)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={sellModal.unitSaleInput}
                  onChange={(e) =>
                    setSellModal({ ...sellModal, unitSaleInput: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Pagamento</label>
                <select
                  value={sellModal.paymentMethodId}
                  onChange={(e) =>
                    setSellModal({
                      ...sellModal,
                      paymentMethodId: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                >
                  <option value="">Sem taxa (0%)</option>
                  {paymentMethods.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {pm.name} ({pm.feePercent}%)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Data</label>
                <input
                  type="date"
                  value={sellModal.date}
                  onChange={(e) =>
                    setSellModal({ ...sellModal, date: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {barbers.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">
                    Barbeiro (opcional)
                  </label>
                  <select
                    value={sellModal.barberName}
                    onChange={(e) =>
                      setSellModal({ ...sellModal, barberName: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="">—</option>
                    {barbers.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1 flex-1">
                <label className="text-[11px] text-zinc-400">
                  Cliente (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Nome do cliente"
                  value={sellModal.customerName}
                  onChange={(e) =>
                    setSellModal({ ...sellModal, customerName: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            {(() => {
              const unitSale = parseBRLToCents(sellModal.unitSaleInput);
              const totalSale = unitSale * sellModal.quantity;
              const totalCost = sellModal.product.costCents * sellModal.quantity;
              const pm = paymentMethods.find(
                (p) => p.id === sellModal.paymentMethodId
              );
              const fee = Math.round(totalSale * ((pm?.feePercent ?? 0) / 100));
              const netProfit = totalSale - fee - totalCost;
              return (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-zinc-300">Total da Venda</span>
                    <strong className="text-white">
                      {formatPriceBRL(totalSale)}
                    </strong>
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-400">
                    <span>Custo ({sellModal.quantity}x) + Taxa</span>
                    <span>-{formatPriceBRL(totalCost + fee)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-emerald-500/25">
                    <span className="font-bold text-emerald-300">
                      Lucro Líquido Real
                    </span>
                    <strong className="text-emerald-400">
                      {formatPriceBRL(netProfit)}
                    </strong>
                  </div>
                </div>
              );
            })()}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer disabled:opacity-60"
            >
              {saving ? "Registrando..." : "Confirmar Venda"}
            </button>
          </form>
        </div>
      )}

      {/* MODAL LANÇAR GASTO / MANTIMENTO */}
      {expenseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveExpense}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3.5 animate-fade-in-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                Lançar Gasto / Mantimento
              </h3>
              <button
                type="button"
                onClick={() => setExpenseModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">
                O que foi comprado / gasto? *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Secador Taiff, Pentes de carbono, Lâminas..."
                value={expenseModal.title}
                onChange={(e) =>
                  setExpenseModal({ ...expenseModal, title: e.target.value })
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Categoria</label>
                <select
                  value={expenseModal.category}
                  onChange={(e) =>
                    setExpenseModal({
                      ...expenseModal,
                      category: e.target.value as ExpenseCategory,
                    })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Valor (R$) *</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  placeholder="180,00"
                  value={expenseModal.amountInput}
                  onChange={(e) =>
                    setExpenseModal({
                      ...expenseModal,
                      amountInput: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Data</label>
                <input
                  type="date"
                  required
                  value={expenseModal.date}
                  onChange={(e) =>
                    setExpenseModal({ ...expenseModal, date: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Observação</label>
                <input
                  type="text"
                  placeholder="Opcional"
                  value={expenseModal.notes}
                  onChange={(e) =>
                    setExpenseModal({ ...expenseModal, notes: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-extrabold text-zinc-950 hover:bg-orange-400 transition cursor-pointer disabled:opacity-60"
            >
              {saving ? "Salvando..." : "Salvar Gasto"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
