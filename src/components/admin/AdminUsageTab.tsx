"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Loader2, RefreshCw, Trash2 } from "lucide-react";
import type { ScreenUsageStat } from "@/lib/usage-analytics-store";

interface AdminUsageTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

function formatDateTimeBR(iso: string): string {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function AdminUsageTab({ getAuthHeaders }: AdminUsageTabProps) {
  const [screens, setScreens] = useState<ScreenUsageStat[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/analytics", {
        headers,
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setScreens(Array.isArray(data.screens) ? data.screens : []);
      }
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleReset() {
    if (!window.confirm("Zerar todos os contadores de uso de telas?")) return;
    const headers = await getAuthHeaders();
    const res = await fetch("/api/admin/analytics", {
      method: "DELETE",
      headers,
    });
    if (res.ok) setScreens([]);
  }

  const totalViews = screens.reduce((sum, s) => sum + s.views, 0);
  const maxViews = screens[0]?.views || 1;

  return (
    <div className="space-y-4 animate-fade-in-up">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-orange-400" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Telas Mais Usadas no Painel
              </h3>
              <p className="text-[11px] text-zinc-400">
                Salvo na nuvem para acompanhar onde você mais clica e evoluir a interface.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={load}
              className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
              title="Atualizar"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            {screens.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-red-400 cursor-pointer"
                title="Zerar estatísticas"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
          </div>
        ) : screens.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-6">
            Nenhum acesso registrado ainda. Conforme você navega pelas abas, o ranking aparece aqui automaticamente.
          </p>
        ) : (
          <div className="space-y-2.5 pt-1">
            <p className="text-[11px] text-zinc-400">
              Total de acessos registrados:{" "}
              <strong className="text-white">{totalViews}</strong>
            </p>
            {screens.map((s, idx) => {
              const pct = totalViews > 0 ? Math.round((s.views / totalViews) * 100) : 0;
              const barPct = Math.max(6, Math.round((s.views / maxViews) * 100));
              return (
                <div
                  key={s.key}
                  className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-white truncate">
                      #{idx + 1} {s.label}
                    </span>
                    <span className="text-orange-400 font-bold shrink-0">
                      {s.views}x ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-950 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-full transition-all duration-500"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    Último acesso: {formatDateTimeBR(s.lastUsedAt)}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
