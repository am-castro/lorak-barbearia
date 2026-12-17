"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import { GALLERY_CATEGORIES, type GalleryCategory } from "@/config/barbershop";
import type { GalleryImageRecord } from "@/lib/gallery-store";

async function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo não é uma imagem válida."));
      img.onload = () => {
        const maxSide = 1080;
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
        if (!ctx) {
          reject(new Error("Erro ao processar imagem no navegador."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        // Try WebP first, fallback to JPEG; adjust quality to keep safely under 700 KB
        let quality = 0.82;
        let dataUrl = canvas.toDataURL("image/webp", quality);
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        while (dataUrl.length > 680_000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function GallerySection() {
  const [images, setImages] = useState<GalleryImageRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [pinRequired, setPinRequired] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("Todos");

  const [uploadOpen, setUploadOpen] = useState<boolean>(false);
  const [manageMode, setManageMode] = useState<boolean>(false);
  const [lightboxImage, setLightboxImage] = useState<GalleryImageRecord | null>(null);

  // Upload form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GalleryCategory>("Fade");
  const [caption, setCaption] = useState("");
  const [adminPin, setAdminPin] = useState("");
  const [previewBase64, setPreviewBase64] = useState<string>("");
  const [compressing, setCompressing] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setImages(Array.isArray(data.images) ? data.images : []);
        setPinRequired(Boolean(data.pinRequired));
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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    setCompressing(true);
    try {
      const base64 = await compressImageToBase64(file);
      setPreviewBase64(base64);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao processar a imagem."
      );
      setPreviewBase64("");
    } finally {
      setCompressing(false);
    }
  }

  async function handleUploadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (!previewBase64) {
      setErrorMsg("Selecione uma imagem para enviar.");
      return;
    }
    if (title.trim().length < 2) {
      setErrorMsg("Informe um título para a foto.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          caption: caption.trim(),
          imageBase64: previewBase64,
          adminPin: adminPin.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível salvar a imagem.");
      }

      setImages((prev) => [data.image, ...prev]);
      setTitle("");
      setCaption("");
      setPreviewBase64("");
      setUploadOpen(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao cadastrar imagem.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/gallery/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminPin: adminPin.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao remover foto.");
      }
      setImages((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao excluir foto.");
    } finally {
      setDeletingId(null);
    }
  }

  const approxKb = previewBase64 ? Math.round((previewBase64.length * 3) / 4 / 1024) : 0;

  return (
    <section id="galeria" className="scroll-mt-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
            Portfólio Oficial
          </p>
          <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-wide text-white">
            Galeria da Selva
          </h2>
          <p className="text-sm text-zinc-400 max-w-xl">
            Cortes, degrades (Fade), barbas na navalha e o ambiente exclusivo da Lorak Barbearia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {images.length > 0 && (
            <button
              type="button"
              onClick={() => setManageMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                manageMode
                  ? "border-red-500/50 bg-red-500/15 text-red-300"
                  : "border-zinc-800 bg-zinc-900/80 text-zinc-300 hover:border-zinc-700"
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {manageMode ? "Sair da edição" : "Gerenciar"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setErrorMsg("");
              setUploadOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500/15 border border-orange-500/40 px-4 py-2 text-xs font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            Cadastrar Foto
          </button>
        </div>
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

      {manageMode && pinRequired && (
        <div className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-orange-200">
            <Lock className="w-4 h-4" />
            <span>Informe o PIN de administrador para excluir fotos:</span>
          </div>
          <input
            type="password"
            placeholder="PIN"
            value={adminPin}
            onChange={(e) => setAdminPin(e.target.value)}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:border-orange-500 focus:outline-none"
          />
        </div>
      )}

      {errorMsg && !uploadOpen && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Grid da galeria */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400 rounded-2xl border border-zinc-800/80 bg-zinc-950/60">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
          Carregando galeria...
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-orange-400 flex items-center justify-center mx-auto">
            <Camera className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-white">
              {images.length === 0
                ? "Nenhuma foto cadastrada ainda"
                : `Nenhuma foto na categoria "${selectedCategory}"`}
            </p>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Cadastre fotos dos seus cortes, barbas e do espaço da barbearia — elas ficam salvas em Base64 direto no Firebase Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Adicionar primeira foto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredImages.map((img) => (
            <article
              key={img.id}
              className="group relative rounded-2xl overflow-hidden border border-zinc-800/90 bg-zinc-950 shadow-lg shadow-black/40 hover:border-orange-500/50 transition"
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

                <button
                  type="button"
                  onClick={() => setLightboxImage(img)}
                  aria-label={`Ampliar ${img.title}`}
                  className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/70 border border-zinc-700 text-zinc-200 hover:text-orange-400 hover:border-orange-500/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>

                {manageMode && (
                  <button
                    type="button"
                    disabled={deletingId === img.id}
                    onClick={() => handleDelete(img.id)}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-red-500 transition cursor-pointer shadow-lg"
                  >
                    {deletingId === img.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    Excluir
                  </button>
                )}

                <div className="absolute bottom-3 left-3 right-16">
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

      {/* Modal de Cadastro de Foto (Base64 -> Firebase) */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xl uppercase tracking-wide text-white">
                  Cadastrar Foto na Galeria
                </h3>
                <p className="text-xs text-zinc-400">
                  A imagem é otimizada automaticamente e salva em Base64 no Firebase.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="w-8 h-8 rounded-lg border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              {/* Upload area */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                  id="gallery-file-input"
                />
                <label
                  htmlFor="gallery-file-input"
                  className="block rounded-xl border border-dashed border-zinc-700 hover:border-orange-500/70 bg-zinc-900/60 p-4 text-center cursor-pointer transition"
                >
                  {compressing ? (
                    <div className="py-6 flex flex-col items-center gap-2 text-xs text-zinc-400">
                      <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
                      Convertendo e otimizando para Base64...
                    </div>
                  ) : previewBase64 ? (
                    <div className="space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewBase64}
                        alt="Pré-visualização"
                        className="max-h-52 mx-auto rounded-lg object-contain"
                      />
                      <p className="text-[11px] text-emerald-400">
                        Pronta para envio (~{approxKb} KB em Base64) • Clique para trocar
                      </p>
                    </div>
                  ) : (
                    <div className="py-6 flex flex-col items-center gap-2 text-zinc-400">
                      <Upload className="w-7 h-7 text-orange-500" />
                      <p className="text-sm font-medium text-zinc-200">
                        Clique para selecionar uma foto
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        JPG, PNG ou WebP • Compressão automática para o Firestore
                      </p>
                    </div>
                  )}
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-300">
                    Título *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Mid Fade Navalhado"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-300">
                    Categoria
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GalleryCategory)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  >
                    {GALLERY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Descrição curta (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: Acabamento impecável com finalização matte."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
                />
              </div>

              {pinRequired && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-orange-300">
                    PIN de Administrador *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Digite o PIN configurado"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              )}

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || compressing || !previewBase64}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-4 h-4" />
                      Salvar no Firebase
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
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
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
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
        </div>
      )}
    </section>
  );
}
