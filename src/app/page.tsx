import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  Clock,
  Crown,
  ExternalLink,
  Flame,
  MapPin,
  Scissors,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  BARBERSHOP_INFO,
  SERVICES,
  formatPriceBRL,
  getActiveBarbers,
} from "@/config/barbershop";
import { GallerySection } from "@/components/GallerySection";
import {
  LiveStatusPill,
  OpeningHoursGrid,
} from "@/components/LandingHoursStatus";
import { SiteFooter } from "@/components/SiteFooter";

function ClawDivider() {
  return (
    <div className="flex items-center justify-center gap-3 py-2 opacity-60" aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-zinc-800 to-orange-500/40" />
      <svg viewBox="0 0 64 20" className="w-14 h-5 text-orange-500" fill="none">
        <path
          d="M14 18 L24 2 M28 19 L38 1 M42 18 L52 2"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent via-zinc-800 to-orange-500/40" />
    </div>
  );
}

export default function LandingPage() {
  const activeBarbers = getActiveBarbers();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    name: BARBERSHOP_INFO.name,
    description: BARBERSHOP_INFO.mission,
    url: "https://lorak-barbearia.vercel.app",
    image: "https://lorak-barbearia.vercel.app/logo-lorak.jpg",
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Avenida Heráclito Graça, 718",
      addressLocality: "Fortaleza",
      addressRegion: "CE",
      postalCode: "60140-060",
      addressCountry: "BR",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Wednesday", "Thursday", "Friday"],
        opens: "10:00",
        closes: "18:30",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Saturday"],
        opens: "10:00",
        closes: "16:00",
      },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Serviços Lorak Barbearia",
      itemListElement: SERVICES.map((s) => ({
        "@type": "Offer",
        priceCurrency: "BRL",
        price: (s.priceCents / 100).toFixed(2),
        itemOffered: {
          "@type": "Service",
          name: s.name,
          description: s.description,
        },
      })),
    },
  };

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Faixa sutil tricolor Barber Pole no topo */}
      <div className="h-1 w-full bg-gradient-to-r from-red-600 via-white to-blue-600 opacity-80" />

      {/* Navbar fixa */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/85 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-orange-500/40 bg-black shrink-0 group-hover:border-orange-400 transition">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-lorak.jpg"
                alt="Logo Lorak Barbearia"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="leading-none">
              <span className="font-display text-lg font-bold tracking-wider uppercase text-white block">
                {BARBERSHOP_INFO.shortName}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-orange-400">
                Barbearia
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <a href="#servicos" className="hover:text-orange-400 transition">
              Serviços
            </a>
            <a href="#galeria" className="hover:text-orange-400 transition">
              Galeria
            </a>
            <a href="#horarios" className="hover:text-orange-400 transition">
              Horários
            </a>
            <a href="#localizacao" className="hover:text-orange-400 transition">
              Localização
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/agendar?tab=meus-agendamentos"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:border-orange-500/50 hover:text-white transition"
            >
              <CalendarCheck className="w-3.5 h-3.5 text-orange-400" />
              Meus Horários
            </Link>
            <Link
              href="/agendar"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold uppercase tracking-wide text-zinc-950 hover:bg-orange-400 active:scale-[0.98] transition shadow-lg shadow-orange-950/50"
            >
              <CalendarPlus className="w-4 h-4" />
              Agendar
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* HERO TEMATIZADO GORILA */}
        <section className="relative overflow-hidden pt-10 pb-16 sm:pt-16 sm:pb-24">
          {/* Glow de fundo laranja/âmbar */}
          <div
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-orange-500/15 blur-[120px]"
            aria-hidden="true"
          />

          <div className="max-w-6xl mx-auto px-4 sm:px-6 relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Coluna texto */}
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.16em] bg-orange-500/15 border border-orange-500/35 text-orange-300">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    Padrão Alfa • Fortaleza/CE
                  </span>
                  <LiveStatusPill />
                </div>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold uppercase tracking-tight text-white leading-[1.04]">
                  Domine seu estilo.{" "}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-amber-400 to-orange-500">
                    Corte &amp; Barba
                  </span>{" "}
                  de respeito.
                </h1>

                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                  {BARBERSHOP_INFO.mission}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
                  <Link
                    href="/agendar"
                    className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 px-7 py-4 text-sm sm:text-base font-extrabold uppercase tracking-wide text-zinc-950 hover:from-orange-400 hover:to-amber-400 active:scale-[0.99] transition shadow-xl shadow-orange-950/60"
                  >
                    <CalendarPlus className="w-5 h-5" />
                    Agendar Horário Agora
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    href="/agendar?tab=meus-agendamentos"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-zinc-700/90 bg-zinc-900/80 px-6 py-4 text-sm font-semibold text-zinc-200 hover:border-orange-500/60 hover:text-white transition"
                  >
                    <CalendarCheck className="w-4 h-4 text-orange-400" />
                    Ver Meus Agendamentos
                  </Link>
                </div>

                {/* Micro badges de confiança */}
                <div className="pt-4 grid grid-cols-3 gap-3 max-w-lg mx-auto lg:mx-0">
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3 text-center lg:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-orange-400">
                      100%
                    </p>
                    <p className="text-[11px] text-zinc-400 leading-tight">
                      Sem login, só telefone
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3 text-center lg:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-orange-400">
                      Fade &amp; Navalha
                    </p>
                    <p className="text-[11px] text-zinc-400 leading-tight">
                      Clássico ao moderno
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3 text-center lg:text-left">
                    <p className="font-display text-lg sm:text-xl font-bold text-orange-400">
                      Centro
                    </p>
                    <p className="text-[11px] text-zinc-400 leading-tight">
                      Av. Heráclito Graça, 718
                    </p>
                  </div>
                </div>
              </div>

              {/* Coluna Emblema Gorila Lorak */}
              <div className="lg:col-span-5 flex justify-center">
                <div className="relative w-full max-w-[400px]">
                  {/* Halo de brasa */}
                  <div
                    className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-orange-500/30 via-amber-500/10 to-transparent blur-2xl"
                    aria-hidden="true"
                  />

                  <div className="relative rounded-[2rem] border border-orange-500/35 bg-black p-4 shadow-2xl shadow-black/80 overflow-hidden">
                    {/* Detalhe marcas de garra no canto */}
                    <svg
                      viewBox="0 0 80 80"
                      className="w-16 h-16 text-orange-500/20 absolute top-2 right-2 pointer-events-none"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M16 64 L54 12 M30 68 L66 18 M46 66 L74 28"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </svg>

                    <div className="aspect-square rounded-2xl overflow-hidden bg-black flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/logo-lorak.jpg"
                        alt="Lorak Barbearia — O Gorila do Estilo"
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div className="mt-3 pt-3 border-t border-zinc-800/90 flex items-center justify-between gap-2 px-1">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-orange-400 font-bold">
                          Capital Cearense
                        </p>
                        <p className="text-xs text-zinc-300 font-medium">
                          {activeBarbers.length === 1
                            ? `Atendimento com ${activeBarbers[0].name}`
                            : `${activeBarbers.length} profissionais especialistas`}
                        </p>
                      </div>
                      <Link
                        href="/agendar"
                        className="inline-flex items-center gap-1 rounded-xl bg-orange-500/15 border border-orange-500/40 px-3 py-1.5 text-xs font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition"
                      >
                        Reservar
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-20">
          {/* PILARES DA EXPERIÊNCIA LORAK */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-6 space-y-3 hover:border-orange-500/40 transition">
              <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center">
                <Crown className="w-5 h-5" />
              </div>
              <h2 className="font-display text-xl uppercase tracking-wide text-white">
                Força no Acabamento
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Do corte social clássico ao Fade navalhado de alta precisão. Cada detalhe é alinhado sob medida para o seu rosto.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-6 space-y-3 hover:border-orange-500/40 transition">
              <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="font-display text-xl uppercase tracking-wide text-white">
                Território Exclusivo
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Ambiente confortável, climatizado e atendimento focado na sua melhor experiência no coração de Fortaleza.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-6 space-y-3 hover:border-orange-500/40 transition">
              <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h2 className="font-display text-xl uppercase tracking-wide text-white">
                Agendamento Instantâneo
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Reserve seu horário em segundos só com o número de telefone e já salve direto na sua agenda do celular.
              </p>
            </div>
          </section>

          <ClawDivider />

          {/* SERVIÇOS */}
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
              {SERVICES.map((service) => (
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
                      <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                        {service.description}
                      </p>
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

          <ClawDivider />

          {/* GALERIA COM CADASTRO BASE64 NO FIREBASE */}
          <GallerySection />

          <ClawDivider />

          {/* HORÁRIOS & LOCALIZAÇÃO */}
          <section
            id="horarios"
            className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                    Funcionamento
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-wide text-white">
                    Horários de Atendimento
                  </h2>
                </div>
                <Clock className="w-6 h-6 text-orange-500 shrink-0" />
              </div>

              <OpeningHoursGrid />
            </div>

            <div
              id="localizacao"
              className="scroll-mt-24 rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
                      Onde Estamos
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-wide text-white">
                      Localização
                    </h2>
                  </div>
                  <MapPin className="w-6 h-6 text-orange-500 shrink-0" />
                </div>

                <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-2">
                  <p className="font-semibold text-white text-sm">
                    {BARBERSHOP_INFO.name}
                  </p>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    {BARBERSHOP_INFO.address}
                  </p>
                  <p className="text-xs text-orange-400 font-medium">
                    {BARBERSHOP_INFO.tagline}
                  </p>
                </div>

                <div className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-900 h-48">
                  <iframe
                    title="Mapa Lorak Barbearia — Fortaleza CE"
                    src="https://www.google.com/maps?q=Avenida+Her%C3%A1clito+Gra%C3%A7a,+718,+Centro,+Fortaleza+CE,+60140-060&output=embed"
                    className="w-full h-full border-0 grayscale contrast-125 opacity-90"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>

              <a
                href={BARBERSHOP_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-orange-500/40 bg-orange-500/10 px-5 py-3 text-sm font-bold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition"
              >
                <MapPin className="w-4 h-4" />
                Abrir rota no Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>

          {/* CTA FINAL */}
          <section className="relative overflow-hidden rounded-3xl border border-orange-500/40 bg-gradient-to-br from-zinc-950 via-zinc-900 to-orange-950/40 p-8 sm:p-12 text-center space-y-5 shadow-2xl shadow-black/60">
            <div
              className="pointer-events-none absolute -bottom-20 left-1/2 -translate-x-1/2 w-[500px] h-[220px] rounded-full bg-orange-500/20 blur-[90px]"
              aria-hidden="true"
            />
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-400 relative">
              Sem Filas • Sem Login
            </p>
            <h2 className="font-display text-3xl sm:text-5xl uppercase tracking-wide text-white relative">
              Garanta seu horário na Lorak Barbearia
            </h2>
            <p className="text-sm sm:text-base text-zinc-300 max-w-xl mx-auto relative">
              Escolha o serviço, selecione o profissional e o melhor horário usando apenas seu telefone. Em segundos, seu corte está marcado.
            </p>
            <div className="pt-2 relative">
              <Link
                href="/agendar"
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-orange-500 px-8 py-4 text-sm sm:text-base font-extrabold uppercase tracking-wide text-zinc-950 hover:bg-orange-400 active:scale-[0.99] transition shadow-xl shadow-orange-950/60"
              >
                <CalendarPlus className="w-5 h-5" />
                Ir para o Agendamento
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
