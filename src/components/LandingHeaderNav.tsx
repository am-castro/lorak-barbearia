"use client";

import { useEffect, useState } from "react";

export function LandingHeaderNav({ variant }: { variant: "desktop" | "mobile" }) {
  const [hasProducts, setHasProducts] = useState(false);
  const [hasGallery, setHasGallery] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function checkSections() {
      try {
        const [prodRes, galRes] = await Promise.all([
          fetch("/api/products", { cache: "no-store" }),
          fetch("/api/gallery", { cache: "no-store" }),
        ]);
        const prodData = await prodRes.json().catch(() => ({}));
        const galData = await galRes.json().catch(() => ({}));
        if (!cancelled) {
          setHasProducts(
            Array.isArray(prodData.products) && prodData.products.length > 0
          );
          setHasGallery(
            Array.isArray(galData.images) && galData.images.length > 0
          );
        }
      } catch {
        // keep hidden on error
      }
    }
    checkSections();
    return () => {
      cancelled = true;
    };
  }, []);

  if (variant === "desktop") {
    return (
      <nav className="hidden md:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-zinc-400">
        <a href="#servicos" className="hover:text-orange-400 transition">
          Serviços
        </a>
        {hasProducts && (
          <a href="#produtos" className="hover:text-orange-400 transition">
            Loja da Selva
          </a>
        )}
        {hasGallery && (
          <a href="#galeria" className="hover:text-orange-400 transition">
            Galeria
          </a>
        )}
        <a href="#horarios" className="hover:text-orange-400 transition">
          Horários
        </a>
        <a href="#localizacao" className="hover:text-orange-400 transition">
          Localização
        </a>
      </nav>
    );
  }

  return (
    <nav className="md:hidden border-t border-zinc-800/70 bg-[#070709]/90 px-4 py-2 overflow-x-auto">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400 whitespace-nowrap">
        <a
          href="#servicos"
          className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 transition"
        >
          Serviços
        </a>
        {hasProducts && (
          <a
            href="#produtos"
            className="px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/30 text-orange-300 hover:bg-orange-500/20 transition"
          >
            Loja da Selva
          </a>
        )}
        {hasGallery && (
          <a
            href="#galeria"
            className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 transition"
          >
            Galeria
          </a>
        )}
        <a
          href="#horarios"
          className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 transition"
        >
          Horários
        </a>
        <a
          href="#localizacao"
          className="px-2.5 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-orange-500/40 hover:text-orange-400 transition"
        >
          Mapa
        </a>
      </div>
    </nav>
  );
}
