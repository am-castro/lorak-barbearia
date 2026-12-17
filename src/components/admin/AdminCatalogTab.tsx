"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  formatPriceBRL,
  type BarberProfile,
  type ServiceItem,
} from "@/config/barbershop";

interface AdminCatalogTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

export function AdminCatalogTab({ getAuthHeaders }: AdminCatalogTabProps) {
  const [section, setSection] = useState<"services" | "barbers">("services");
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [barbers, setBarbers] = useState<BarberProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Service modal
  const [serviceModal, setServiceModal] = useState<{
    index: number | null;
    id: string;
    name: string;
    price: string;
    duration: string;
    description: string;
    popular: boolean;
  } | null>(null);

  // Barber modal
  const [barberModal, setBarberModal] = useState<{
    index: number | null;
    id: string;
    name: string;
    role: string;
    bio: string;
    active: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setServices(Array.isArray(data.services) ? data.services : []);
        setBarbers(Array.isArray(data.barbers) ? data.barbers : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function persist(payload: {
    services?: ServiceItem[];
    barbers?: BarberProfile[];
  }) {
    setSaving(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/catalog", {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        setServices(data.services ?? []);
        setBarbers(data.barbers ?? []);
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    if (!serviceModal) return;
    const priceClean = serviceModal.price
      .replace("R$", "")
      .replace(/\s/g, "")
      .replace(",", ".");
    const priceCents = Math.max(0, Math.round((Number(priceClean) || 0) * 100));
    const durationMinutes = Math.min(
      360,
      Math.max(5, Math.round(Number(serviceModal.duration) || 30))
    );

    const item: ServiceItem = {
      id: serviceModal.id,
      name: serviceModal.name.trim(),
      description: serviceModal.description.trim(),
      durationMinutes,
      priceCents,
      popular: serviceModal.popular,
    };

    const next = [...services];
    if (serviceModal.index !== null) next[serviceModal.index] = item;
    else next.push(item);

    setServiceModal(null);
    await persist({ services: next });
  }

  async function saveBarber(e: React.FormEvent) {
    e.preventDefault();
    if (!barberModal) return;
    const item: BarberProfile = {
      id: barberModal.id,
      name: barberModal.name.trim(),
      role: barberModal.role.trim() || "Barbeiro(a)",
      bio: barberModal.bio.trim(),
      active: barberModal.active,
    };

    const next = [...barbers];
    if (barberModal.index !== null) next[barberModal.index] = item;
    else next.push(item);

    setBarberModal(null);
    await persist({ barbers: next });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSection("services")}
          className={`rounded-xl py-2.5 text-xs font-bold border transition cursor-pointer ${
            section === "services"
              ? "bg-orange-500 text-zinc-950 border-orange-500"
              : "bg-zinc-900 text-zinc-400 border-zinc-800"
          }`}
        >
          Serviços ({services.length})
        </button>
        <button
          type="button"
          onClick={() => setSection("barbers")}
          className={`rounded-xl py-2.5 text-xs font-bold border transition cursor-pointer ${
            section === "barbers"
              ? "bg-orange-500 text-zinc-950 border-orange-500"
              : "bg-zinc-900 text-zinc-400 border-zinc-800"
          }`}
        >
          Barbeiros ({barbers.length})
        </button>
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={() => {
          if (section === "services") {
            setServiceModal({
              index: null,
              id: "",
              name: "",
              price: "",
              duration: "30",
              description: "",
              popular: false,
            });
          } else {
            setBarberModal({
              index: null,
              id: "",
              name: "",
              role: "Master Barber",
              bio: "",
              active: true,
            });
          }
        }}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500/15 border border-orange-500/40 py-2.5 text-xs font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        {section === "services" ? "Adicionar Serviço" : "Adicionar Profissional"}
      </button>

      {loading ? (
        <div className="py-10 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        </div>
      ) : section === "services" ? (
        services.length === 0 ? (
          <p className="text-center text-xs text-zinc-500 py-8">
            Nenhum serviço cadastrado (a seção fica oculta no agendamento).
          </p>
        ) : (
          <div className="space-y-2.5">
            {services.map((s, idx) => (
              <div
                key={s.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">{s.name}</p>
                  <p className="text-xs text-orange-400 font-semibold">
                    {formatPriceBRL(s.priceCents)} • {s.durationMinutes} min
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setServiceModal({
                        index: idx,
                        id: s.id,
                        name: s.name,
                        price: (s.priceCents / 100).toFixed(2).replace(".", ","),
                        duration: String(s.durationMinutes),
                        description: s.description,
                        popular: Boolean(s.popular),
                      })
                    }
                    className="p-2 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Remover "${s.name}"?`)) return;
                      await persist({
                        services: services.filter((_, i) => i !== idx),
                      });
                    }}
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : barbers.length === 0 ? (
        <p className="text-center text-xs text-zinc-500 py-8">
          Nenhum barbeiro cadastrado (a seção fica oculta no agendamento).
        </p>
      ) : (
        <div className="space-y-2.5">
          {barbers.map((b, idx) => (
            <div
              key={b.id}
              className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {b.name} {!b.active && <span className="text-zinc-500">(Inativo)</span>}
                </p>
                <p className="text-xs text-orange-400">{b.role}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setBarberModal({
                      index: idx,
                      id: b.id,
                      name: b.name,
                      role: b.role,
                      bio: b.bio,
                      active: b.active,
                    })
                  }
                  className="p-2 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm(`Remover "${b.name}"?`)) return;
                    await persist({
                      barbers: barbers.filter((_, i) => i !== idx),
                    });
                  }}
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Serviço */}
      {serviceModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4">
          <form
            onSubmit={saveService}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                {serviceModal.index === null ? "Novo Serviço" : "Editar Serviço"}
              </h3>
              <button
                type="button"
                onClick={() => setServiceModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="Nome do serviço *"
              value={serviceModal.name}
              onChange={(e) =>
                setServiceModal({ ...serviceModal, name: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Preço (ex: 45,00)"
                value={serviceModal.price}
                onChange={(e) =>
                  setServiceModal({ ...serviceModal, price: e.target.value })
                }
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
              />
              <input
                type="number"
                required
                min={5}
                max={360}
                placeholder="Duração (min)"
                value={serviceModal.duration}
                onChange={(e) =>
                  setServiceModal({ ...serviceModal, duration: e.target.value })
                }
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
              />
            </div>
            <input
              type="text"
              placeholder="Descrição curta (opcional)"
              value={serviceModal.description}
              onChange={(e) =>
                setServiceModal({ ...serviceModal, description: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={serviceModal.popular}
                onChange={(e) =>
                  setServiceModal({ ...serviceModal, popular: e.target.checked })
                }
              />
              Destacar como Popular
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 cursor-pointer"
            >
              Salvar Serviço
            </button>
          </form>
        </div>
      )}

      {/* Modal Barbeiro */}
      {barberModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4">
          <form
            onSubmit={saveBarber}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg uppercase text-white">
                {barberModal.index === null ? "Novo Profissional" : "Editar Profissional"}
              </h3>
              <button
                type="button"
                onClick={() => setBarberModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="Nome *"
              value={barberModal.name}
              onChange={(e) =>
                setBarberModal({ ...barberModal, name: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              placeholder="Cargo / Especialidade"
              value={barberModal.role}
              onChange={(e) =>
                setBarberModal({ ...barberModal, role: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <input
              type="text"
              placeholder="Descrição (opcional)"
              value={barberModal.bio}
              onChange={(e) =>
                setBarberModal({ ...barberModal, bio: e.target.value })
              }
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
            />
            <label className="flex items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={barberModal.active}
                onChange={(e) =>
                  setBarberModal({ ...barberModal, active: e.target.checked })
                }
              />
              Ativo no site
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 cursor-pointer"
            >
              Salvar Profissional
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
