"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Scissors } from "lucide-react";
import {
  SERVICES,
  formatPriceBRL,
  type ServiceItem,
} from "@/config/barbershop";

export function LandingServicesSection() {
  const [services, setServices] = useState<ServiceItem[]>(SERVICES);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/catalog", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.services)) {
          setServices(data.services);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Se não houver serviços cadastrados pelo admin, oculta a seção
  if (loaded && services.length === 0) {
    return null;
  }

  return (
    <section id="servicos" className="scroll-mt-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
            Cardápio de Estilo
          </p>
          <h2 className="font-display text-3xl sm:text-4xl uppercase tracking-wide text-white">
            Nossos Serviços
          </h2>
          <p className="text-sm text-zinc-400">
            Escolha o serviço ideal e já vá direto para o horário disponível.
          </p>
        </div>
        <Link
          href="/agendar"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400 hover:text-orange-300 transition"
        >
          Ver horários disponíveis
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {services.map((service) => (
          <div
            key={service.id}
            className="group rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-5 flex flex-col justify-between gap-4 hover:border-orange-500/50 transition shadow-lg shadow-black/30"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/25 text-orange-400 flex items-center justify-center shrink-0">
                  <Scissors className="w-4 h-4" />
                </div>
                {service.popular && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-orange-500/15 text-orange-300 border border-orange-500/35">
                    Mais Pedido
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-display text-xl uppercase tracking-wide text-white">
                  {service.name}
                </h3>
                {service.description && (
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    {service.description}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
              <div>
                <p className="text-lg font-extrabold text-orange-400 leading-none">
                  {formatPriceBRL(service.priceCents)}
                </p>
                <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-1">
                  <Clock className="w-3 h-3" />
                  {service.durationMinutes} min
                </p>
              </div>

              <Link
                href={`/agendar?service=${encodeURIComponent(service.id)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-bold text-zinc-200 group-hover:bg-orange-500 group-hover:border-orange-500 group-hover:text-zinc-950 transition"
              >
                Agendar
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
