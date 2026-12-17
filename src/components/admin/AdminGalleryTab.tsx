"use client";

import { useCallback, useEffect, useState } from "react";
import { ImagePlus, Loader2, Trash2, Upload, X } from "lucide-react";
import { GALLERY_CATEGORIES, type GalleryCategory } from "@/config/barbershop";
import type { GalleryImageRecord } from "@/lib/gallery-store";

interface AdminGalleryTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

async function compressToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Erro ao ler arquivo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Imagem inválida."));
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
        if (!ctx) return reject(new Error("Erro no canvas."));
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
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

export function AdminGalleryTab({ getAuthHeaders }: AdminGalleryTabProps) {
  const [images, setImages] = useState<GalleryImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GalleryCategory>("Fade");
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setImages(Array.isArray(data.images) ? data.images : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    setErrorMsg("");
    try {
      setPreview(await compressToBase64(file));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro na imagem.");
    } finally {
      setCompressing(false);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!preview) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/gallery", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          caption: caption.trim(),
          imageBase64: preview,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao publicar foto.");
      setModalOpen(false);
      setTitle("");
      setCaption("");
      setPreview("");
      load();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao enviar.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(img: GalleryImageRecord) {
    if (!confirm(`Remover "${img.title}" da galeria do site?`)) return;
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/gallery/${img.id}`, {
      method: "DELETE",
      headers,
    });
    if (res.ok) load();
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => {
          setErrorMsg("");
          setModalOpen(true);
        }}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-2.5 text-sm font-bold text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
      >
        <ImagePlus className="w-4 h-4" />
        Publicar Nova Foto no Site
      </button>

      {loading ? (
        <div className="py-10 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        </div>
      ) : images.length === 0 ? (
        <p className="text-center text-xs text-zinc-500 py-8">
          Nenhuma foto publicada na galeria ainda.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {images.map((img) => (
            <div
              key={img.id}
              className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950"
            >
              <div className="aspect-[4/3] relative bg-zinc-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.imageBase64}
                  alt={img.title}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-orange-300">
                  {img.category}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(img)}
                  className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/80 text-red-400 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="p-2 text-xs font-semibold text-white truncate">
                {img.title}
              </p>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4">
          <form
            onSubmit={handleUpload}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                Publicar Foto (Base64)
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="block rounded-xl border border-dashed border-zinc-700 bg-zinc-900/70 p-4 text-center cursor-pointer">
              <input
                type="file"
                accept="image/*"
                onChange={handleFile}
                className="hidden"
              />
              {compressing ? (
                <Loader2 className="w-6 h-6 animate-spin text-orange-500 mx-auto my-4" />
              ) : preview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={preview}
                  alt="Preview"
                  className="max-h-48 mx-auto rounded-lg object-contain"
                />
              ) : (
                <div className="py-4 text-xs text-zinc-400 flex flex-col items-center gap-1.5">
                  <Upload className="w-6 h-6 text-orange-500" />
                  <span>Toque para escolher ou tirar foto</span>
                </div>
              )}
            </label>

            <input
              type="text"
              required
              placeholder="Título da foto *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GalleryCategory)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            >
              {GALLERY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Descrição (opcional)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
            <button
              type="submit"
              disabled={submitting || !preview}
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Publicando..." : "Salvar no Site"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
