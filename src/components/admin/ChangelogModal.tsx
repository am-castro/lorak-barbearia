"use client";

import { useState } from "react";
import { CheckCircle2, Sparkles, Wrench, X, Zap } from "lucide-react";
import {
  APP_VERSION,
  CHANGELOG,
  type ChangelogEntry,
  type ChangelogItemType,
} from "@/config/changelog";

interface ChangelogModalProps {
  open: boolean;
  entries?: ChangelogEntry[];
  isAutoWhatsNew?: boolean;
  onClose: () => void;
  onAcknowledge?: () => void;
}

const BADGE_MAP: Record<
  ChangelogItemType,
  { label: string; className: string; icon: typeof Sparkles }
> = {
  feature: {
    label: "Novidade",
    className: "bg-orange-500/15 text-orange-400 border-orange-500/35",
    icon: Sparkles,
  },
  improvement: {
    label: "Melhoria",
    className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/35",
    icon: Zap,
  },
  fix: {
    label: "Correção",
    className: "bg-amber-500/15 text-amber-400 border-amber-500/35",
    icon: Wrench,
  },
};

export function ChangelogModal({
  open,
  entries,
  isAutoWhatsNew = false,
  onClose,
  onAcknowledge,
}: ChangelogModalProps) {
  const [showAll, setShowAll] = useState(!isAutoWhatsNew);

  if (!open) return null;

  const unseenCount = entries?.length ?? 0;
  const list = showAll || !entries || entries.length === 0 ? CHANGELOG : entries;
  const hasMoreHistory =
    isAutoWhatsNew && !showAll && unseenCount < CHANGELOG.length;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 space-y-4 max-h-[88vh] flex flex-col animate-fade-in-up shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/35 text-orange-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-lg uppercase tracking-wide text-white">
                  {isAutoWhatsNew && !showAll
                    ? "Novidades da Atualização!"
                    : "Histórico de Atualizações"}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-500 text-zinc-950">
                  v{APP_VERSION}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                {isAutoWhatsNew && !showAll
                  ? unseenCount > 1
                    ? `${unseenCount} atualizações desde o seu último acesso.`
                    : "Confira as melhorias e correções desde o seu último acesso."
                  : "Todas as melhorias e correções liberadas por versão."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lista de versões */}
        <div className="overflow-y-auto pr-1 space-y-4 flex-1">
          {list.map((entry) => (
            <div
              key={entry.version}
              className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold text-orange-400 font-mono">
                    v{entry.version}
                  </span>
                  <h4 className="text-sm font-bold text-white leading-snug">
                    {entry.title}
                  </h4>
                </div>
                <span className="text-[11px] text-zinc-500 shrink-0">
                  {entry.date}
                </span>
              </div>

              <ul className="space-y-2">
                {entry.items.map((item, i) => {
                  const badge = BADGE_MAP[item.type];
                  const Icon = badge.icon;
                  return (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs text-zinc-300 leading-relaxed"
                    >
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-bold uppercase tracking-wider shrink-0 mt-0.5 ${badge.className}`}
                      >
                        <Icon className="w-2.5 h-2.5" />
                        {badge.label}
                      </span>
                      <span>{item.text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          {hasMoreHistory ? (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="text-xs font-semibold text-zinc-400 hover:text-orange-400 transition cursor-pointer"
            >
              Ver histórico completo ({CHANGELOG.length} versões)
            </button>
          ) : (
            <span className="text-[11px] text-zinc-500">
              Versão atual instalada: v{APP_VERSION}
            </span>
          )}
          <button
            type="button"
            onClick={onAcknowledge ?? onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
