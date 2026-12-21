"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [10, 20, 25, 30, 50, 100] as const;

interface PaginationBarProps {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function PaginationBar({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
      <div className="flex items-center gap-2 text-zinc-400">
        <span>
          Mostrando{" "}
          <strong className="text-white">
            {startIdx}–{endIdx}
          </strong>{" "}
          de <strong className="text-white">{totalItems}</strong>
        </span>
        <span className="text-zinc-700">•</span>
        <label className="inline-flex items-center gap-1.5">
          <span className="text-[11px] text-zinc-500">Por pág.:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs font-bold text-white cursor-pointer"
          >
            {PAGE_SIZE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-orange-500/50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Ant.
          </button>
          <span className="px-2 text-[11px] font-bold text-zinc-300">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-orange-500/50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition"
          >
            Próx.
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
