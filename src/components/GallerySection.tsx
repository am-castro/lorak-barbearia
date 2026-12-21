"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Camera, Loader2, X, ZoomIn } from "lucide-react";
import { GALLERY_CATEGORIES } from "@/config/barbershop";
import type { GalleryImageRecord } from "@/lib/gallery-store";

export function GallerySection() {
  const [images, setImages] = useState<GalleryImageRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");
  const [lightboxImage, setLightboxImage] = useState<GalleryImageRecord | null>(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setImages(Array.isArray(data.images) ? data.images : []);
      }
    } catch {
      // keep empty
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGallery();
  }, [loadGallery]);

  const filteredImages = useMemo(() => {
    if (selectedCategory === "Todos") return images;
    return images.filter((img) => img.category === selectedCategory);
  }, [images, selectedCategory]);

  if (loading || images.length === 0) {
    return null;
  }

  return (
    <section id="galeria" className="scroll-mt-24 space-y-6">
      <div className="space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
          Portfólio Oficial
        </p>
        <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-wide text-white">
          Galeria da Selva
        </h2>
        <p className="text-sm text-zinc-400 max-w-xl">
          Cortes, degradês (Fade), barbas na navalha e o ambiente exclusivo da Lorak Barbearia.
        </p>
      </div>

      {/* Filtro por categoria */}
      <div className="flex flex-wrap gap-2">
        {["Todos", ...GALLERY_CATEGORIES].map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                active
                  ? "bg-orange-500 text-zinc-950 border-orange-500"
                  : "bg-zinc-900/70 text-zinc-400 border-zinc-800 hover:border-zinc-700 hover:text-zinc-200"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Grid da galeria (somente leitura no site público) */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400 rounded-2xl border border-zinc-800/80 bg-zinc-950/60">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
          Carregando galeria...
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-orange-400 flex items-center justify-center mx-auto">
            <Camera className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-white">
            {images.length === 0
              ? "Novas fotos em breve"
              : `Nenhuma foto na categoria "${selectedCategory}"`}
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Em breve novos cortes, barbas e registros do nosso espaço aparecerão por aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredImages.map((img) => (
            <article
              key={img.id}
              onClick={() => setLightboxImage(img)}
              className="group relative rounded-2xl overflow-hidden border border-zinc-800/90 bg-zinc-950 shadow-lg shadow-black/40 hover:border-orange-500/50 transition cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-900 relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.imageBase64}
                  alt={img.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent opacity-80 group-hover:opacity-90 transition" />

                <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/75 border border-orange-500/40 text-orange-300 backdrop-blur-sm">
                  {img.category}
                </span>

                <span className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/70 border border-zinc-700 text-zinc-200 group-hover:text-orange-400 group-hover:border-orange-500/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                  <ZoomIn className="w-4 h-4" />
                </span>

                <div className="absolute bottom-3 left-3 right-3">
                  <h3 className="text-sm font-bold text-white leading-snug">
                    {img.title}
                  </h3>
                  {img.caption && (
                    <p className="text-xs text-zinc-300 line-clamp-1 mt-0.5">
                      {img.caption}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-w-3xl w-full rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightboxImage.imageBase64}
                alt={lightboxImage.title}
                className="w-full max-h-[72vh] object-contain mx-auto"
              />
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/80 border border-zinc-700 text-white hover:text-orange-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
                {lightboxImage.category}
              </span>
              <h4 className="text-base font-bold text-white">
                {lightboxImage.title}
              </h4>
              {lightboxImage.caption && (
                <p className="text-xs text-zinc-400 mt-0.5">
                  {lightboxImage.caption}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
