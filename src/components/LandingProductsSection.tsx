"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
} from "lucide-react";

interface PublicProduct {
  id: string;
  name: string;
  category: string;
  saleCents: number;
  stockQty: number;
  imageBase64?: string;
}

const DEFAULT_WHATSAPP = "85997464664";

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function normalizeWhatsApp(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return `55${DEFAULT_WHATSAPP}`;
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  return `55${digits}`;
}

export function LandingProductsSection() {
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState(DEFAULT_WHATSAPP);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [prodRes, setRes] = await Promise.all([
          fetch("/api/products", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
        ]);
        const prodData = await prodRes.json().catch(() => ({}));
        const setData = await setRes.json().catch(() => ({}));
        if (!cancelled) {
          if (Array.isArray(prodData.products)) {
            setProducts(prodData.products);
          }
          if (setData?.settings?.whatsappPhone) {
            setWhatsappPhone(String(setData.settings.whatsappPhone));
          }
        }
      } catch {
        // silently ignore
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const cartItems = useMemo(() => {
    return products
      .map((product) => ({
        product,
        quantity: cart[product.id] ?? 0,
      }))
      .filter((item) => item.quantity > 0);
  }, [products, cart]);

  const totalItems = useMemo(
    () => cartItems.reduce((acc, item) => acc + item.quantity, 0),
    [cartItems]
  );

  const totalCents = useMemo(
    () =>
      cartItems.reduce(
        (acc, item) => acc + item.product.saleCents * item.quantity,
        0
      ),
    [cartItems]
  );

  function increment(product: PublicProduct) {
    setCart((prev) => {
      const current = prev[product.id] ?? 0;
      if (current >= product.stockQty) return prev;
      return { ...prev, [product.id]: current + 1 };
    });
  }

  function decrement(productId: string) {
    setCart((prev) => {
      const current = prev[productId] ?? 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return { ...prev, [productId]: current - 1 };
    });
  }

  function removeItem(productId: string) {
    setCart((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  }

  function clearCart() {
    setCart({});
  }

  function handleSendWhatsApp() {
    if (cartItems.length === 0) return;

    const lines: string[] = [
      "Olá! Gostaria de comprar os seguintes produtos na *Lorak Barbearia*:",
      "",
    ];

    for (const { product, quantity } of cartItems) {
      const subtotal = formatBRL(product.saleCents * quantity);
      const unit = formatBRL(product.saleCents);
      lines.push(
        quantity > 1
          ? `• ${quantity}x ${product.name} — ${subtotal} (${unit} un.)`
          : `• 1x ${product.name} — ${subtotal}`
      );
    }

    lines.push("");
    lines.push(`*Total:* ${formatBRL(totalCents)}`);

    const trimmedName = customerName.trim();
    if (trimmedName) {
      lines.push(`*Cliente:* ${trimmedName}`);
    }

    const url = `https://wa.me/${normalizeWhatsApp(
      whatsappPhone
    )}?text=${encodeURIComponent(lines.join("\n"))}`;

    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!loaded || products.length === 0) {
    return null;
  }

  return (
    <section id="produtos" className="scroll-mt-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400 flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" />
            Loja da Selva
          </p>
          <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-wide text-white">
            Produtos Exclusivos
          </h2>
          <p className="text-sm text-zinc-400 max-w-xl">
            Monte seu carrinho com pomadas, óleos e cuidados para cabelo e barba e envie seu pedido direto no WhatsApp.
          </p>
        </div>

        {totalItems > 0 && (
          <a
            href="#carrinho-produtos"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 transition shrink-0"
          >
            <ShoppingCart className="w-4 h-4" />
            {totalItems} {totalItems === 1 ? "item" : "itens"} •{" "}
            {formatBRL(totalCents)}
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((product) => {
          const qty = cart[product.id] ?? 0;
          const inCart = qty > 0;
          const reachedMax = qty >= product.stockQty;

          return (
            <div
              key={product.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
                inCart
                  ? "border-orange-500/60 bg-orange-500/[0.06] shadow-lg shadow-orange-950/30"
                  : "border-zinc-800/90 bg-zinc-950/80 hover:border-orange-500/40"
              }`}
            >
              <div className="space-y-3">
                {product.imageBase64 && (
                  <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-zinc-800/90 bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={product.imageBase64}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                    <Package className="w-3 h-3" />
                    {product.category || "Produto"}
                  </span>
                  <span className="text-[11px] text-zinc-500 font-medium">
                    {product.stockQty}{" "}
                    {product.stockQty === 1 ? "disponível" : "disponíveis"}
                  </span>
                </div>

                <h3 className="font-display text-xl uppercase tracking-wide text-white leading-snug">
                  {product.name}
                </h3>
              </div>

              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                    Valor
                  </p>
                  <p className="font-display text-2xl font-bold text-orange-400">
                    {formatBRL(product.saleCents)}
                  </p>
                </div>

                {!inCart ? (
                  <button
                    type="button"
                    onClick={() => increment(product)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2.5 text-xs font-extrabold uppercase tracking-wide text-zinc-950 hover:bg-orange-400 active:scale-[0.98] transition"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-zinc-900 p-1">
                    <button
                      type="button"
                      onClick={() => decrement(product.id)}
                      aria-label={`Remover uma unidade de ${product.name}`}
                      className="w-8 h-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold text-white">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => increment(product)}
                      disabled={reachedMax}
                      aria-label={`Adicionar mais uma unidade de ${product.name}`}
                      className="w-8 h-8 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 flex items-center justify-center transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Resumo do Carrinho -> WhatsApp */}
      {cartItems.length > 0 && (
        <div
          id="carrinho-produtos"
          className="scroll-mt-24 rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-zinc-950 via-zinc-900/95 to-emerald-950/25 p-5 sm:p-6 space-y-5 shadow-xl shadow-black/50"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-xl uppercase tracking-wide text-white">
                  Seu Carrinho ({totalItems}{" "}
                  {totalItems === 1 ? "item" : "itens"})
                </h3>
                <p className="text-xs text-zinc-400">
                  Revise os itens e envie o pedido pelo WhatsApp para reservar ou retirar.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-400 hover:text-red-400 hover:border-red-500/40 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar
            </button>
          </div>

          <div className="divide-y divide-zinc-800/80 rounded-xl border border-zinc-800 bg-zinc-950/70">
            {cartItems.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {product.name}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {quantity}x {formatBRL(product.saleCents)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-orange-400">
                    {formatBRL(product.saleCents * quantity)}
                  </span>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => decrement(product.id)}
                      className="w-7 h-7 rounded-md hover:bg-zinc-800 text-zinc-300 flex items-center justify-center transition"
                      aria-label="Diminuir quantidade"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold text-white">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => increment(product)}
                      disabled={quantity >= product.stockQty}
                      className="w-7 h-7 rounded-md hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 flex items-center justify-center transition"
                      aria-label="Aumentar quantidade"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(product.id)}
                    className="p-1.5 text-zinc-500 hover:text-red-400 transition"
                    aria-label={`Remover ${product.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4">
            <div className="flex-1 max-w-sm space-y-1.5">
              <label
                htmlFor="cart-customer-name"
                className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block"
              >
                Seu nome (opcional)
              </label>
              <input
                id="cart-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ex: Marcos Silva"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-col sm:items-end gap-3">
              <div className="flex items-baseline justify-between sm:justify-end gap-3">
                <span className="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                  Total do pedido
                </span>
                <span className="font-display text-3xl font-bold text-emerald-400">
                  {formatBRL(totalCents)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-extrabold uppercase tracking-wide text-zinc-950 hover:bg-emerald-400 active:scale-[0.98] transition shadow-lg shadow-emerald-950/50"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar Pedido no WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra flutuante do carrinho no Mobile */}
      {totalItems > 0 && (
        <div className="fixed bottom-3 inset-x-3 z-40 sm:hidden">
          <div className="rounded-2xl border border-emerald-500/50 bg-zinc-950/95 backdrop-blur-lg p-3 shadow-2xl shadow-black/80 flex items-center justify-between gap-3">
            <a href="#carrinho-produtos" className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Carrinho • {totalItems} {totalItems === 1 ? "item" : "itens"}
              </p>
              <p className="font-display text-xl font-bold text-white leading-tight">
                {formatBRL(totalCents)}
              </p>
            </a>
            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wide text-zinc-950 hover:bg-emerald-400 active:scale-[0.98] transition shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              Pedir
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
