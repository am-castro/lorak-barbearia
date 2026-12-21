"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, Plus, Save, X } from "lucide-react";
import type { BarbershopScheduleSettings } from "@/lib/settings-store";

interface AdminHoursTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

export function AdminHoursTab({ getAuthHeaders }: AdminHoursTabProps) {
  const [settings, setSettings] = useState<BarbershopScheduleSettings | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [specialDate, setSpecialDate] = useState("");
  const [specialOpen, setSpecialOpen] = useState("10:00");
  const [specialClose, setSpecialClose] = useState("14:00");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          openingHours: settings.openingHours,
          slotIntervalMinutes: settings.slotIntervalMinutes,
          blockedDates: settings.blockedDates,
          dateOverrides: settings.dateOverrides ?? {},
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !settings) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {settings.openingHours.map((day, idx) => {
          const isOpen = Boolean(day.open && day.close);
          return (
            <div
              key={day.dayOfWeek}
              className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">
                  {day.label}
                </span>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <span className={isOpen ? "text-emerald-400" : "text-zinc-500"}>
                    {isOpen ? "Aberta" : "Fechada"}
                  </span>
                  <input
                    type="checkbox"
                    checked={isOpen}
                    onChange={(e) => {
                      const next = [...settings.openingHours];
                      next[idx] = {
                        ...day,
                        open: e.target.checked ? "10:00" : null,
                        close: e.target.checked
                          ? day.dayOfWeek === 6
                            ? "16:00"
                            : "18:30"
                          : null,
                      };
                      setSettings({ ...settings, openingHours: next });
                    }}
                  />
                </label>
              </div>

              {isOpen && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <span className="text-[11px] text-zinc-400">Abertura</span>
                    <input
                      type="time"
                      value={day.open ?? "10:00"}
                      onChange={(e) => {
                        const next = [...settings.openingHours];
                        next[idx] = { ...day, open: e.target.value };
                        setSettings({ ...settings, openingHours: next });
                      }}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-zinc-400">Fechamento</span>
                    <input
                      type="time"
                      value={day.close ?? "18:30"}
                      onChange={(e) => {
                        const next = [...settings.openingHours];
                        next[idx] = { ...day, close: e.target.value };
                        setSettings({ ...settings, openingHours: next });
                      }}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Intervalo */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-2.5">
        <p className="text-xs font-semibold text-white">
          Intervalo entre horários
        </p>
        <div className="flex flex-wrap gap-2">
          {[15, 20, 30, 45, 60].map((min) => (
            <button
              key={min}
              type="button"
              onClick={() =>
                setSettings({ ...settings, slotIntervalMinutes: min })
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                settings.slotIntervalMinutes === min
                  ? "bg-orange-500 text-zinc-950 border-orange-500"
                  : "bg-zinc-900 text-zinc-300 border-zinc-800"
              }`}
            >
              {min} min
            </button>
          ))}
        </div>
      </div>

      {/* Datas bloqueadas */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-3">
        <p className="text-xs font-semibold text-white">
          Folgas / Feriados Bloqueados
        </p>
        <div className="flex gap-2">
          <input
            type="date"
            value={newBlockedDate}
            onChange={(e) => setNewBlockedDate(e.target.value)}
            className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => {
              if (
                newBlockedDate &&
                !settings.blockedDates.includes(newBlockedDate)
              ) {
                setSettings({
                  ...settings,
                  blockedDates: [...settings.blockedDates, newBlockedDate].sort(),
                });
                setNewBlockedDate("");
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-orange-500/20 border border-orange-500/40 px-3 py-1.5 text-xs font-bold text-orange-300 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Bloquear
          </button>
        </div>

        {settings.blockedDates.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {settings.blockedDates.map((d) => (
              <span
                key={d}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
              >
                {d.split("-").reverse().join("/")}
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      blockedDates: settings.blockedDates.filter((x) => x !== d),
                    })
                  }
                  className="text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Horário Especial em Data Específica (Ex: Meio Período) */}
      <div className="rounded-xl border border-orange-500/30 bg-zinc-950 p-3.5 space-y-3">
        <div>
          <p className="text-xs font-semibold text-white">
            Horário Especial em Data Específica (Ex: Meio Período)
          </p>
          <p className="text-[11px] text-zinc-400">
            Ajuste o expediente de um dia específico sem alterar o restante da semana. Reflete para clientes e para a agenda.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="date"
            value={specialDate}
            onChange={(e) => setSpecialDate(e.target.value)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="time"
              value={specialOpen}
              onChange={(e) => setSpecialOpen(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-white"
              title="Abre às"
            />
            <input
              type="time"
              value={specialClose}
              onChange={(e) => setSpecialClose(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1.5 text-xs text-white"
              title="Fecha às"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              if (
                specialDate &&
                specialOpen &&
                specialClose &&
                specialOpen < specialClose
              ) {
                setSettings({
                  ...settings,
                  dateOverrides: {
                    ...(settings.dateOverrides ?? {}),
                    [specialDate]: { open: specialOpen, close: specialClose },
                  },
                });
                setSpecialDate("");
              }
            }}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-orange-500/20 border border-orange-500/40 px-3 py-1.5 text-xs font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Definir Horário
          </button>
        </div>

        {Object.keys(settings.dateOverrides ?? {}).length > 0 && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(settings.dateOverrides ?? {})
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([d, ov]) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/10 border border-orange-500/35 text-xs text-orange-200"
                >
                  <strong>{d.split("-").reverse().join("/")}</strong>:{" "}
                  {ov.open}–{ov.close}
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...(settings.dateOverrides ?? {}) };
                      delete next[d];
                      setSettings({ ...settings, dateOverrides: next });
                    }}
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={handleSave}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 cursor-pointer"
      >
        {savedToast ? (
          <>
            <Check className="w-4 h-4 stroke-[3]" />
            Horários salvos no site!
          </>
        ) : (
          <>
            <Save className="w-4 h-4" />
            {saving ? "Salvando..." : "Salvar Horários no Site"}
          </>
        )}
      </button>
    </div>
  );
}
