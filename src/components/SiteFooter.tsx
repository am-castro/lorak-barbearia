import Link from "next/link";
import { Code2, ExternalLink, MapPin, MessageCircle } from "lucide-react";
import { BARBERSHOP_INFO, DEVELOPER_INFO } from "@/config/barbershop";

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-800/80 bg-zinc-950/90 mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Linha principal da barbearia */}
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
            <div className="w-14 h-14 rounded-xl overflow-hidden border border-orange-500/30 bg-black shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-lorak.jpg"
                alt="Lorak Barbearia"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="space-y-1">
              <p className="font-display text-lg uppercase tracking-wider text-white">
                {BARBERSHOP_INFO.name}
              </p>
              <p className="text-xs text-zinc-400 max-w-sm">
                {BARBERSHOP_INFO.tagline}
              </p>
              <a
                href={BARBERSHOP_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-orange-400 transition pt-0.5"
              >
                <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span>{BARBERSHOP_INFO.addressShort}</span>
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
            <Link
              href="/#inicio"
              className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition"
            >
              Início
            </Link>
            <Link
              href="/agendar"
              className="px-3.5 py-1.5 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-300 font-semibold hover:bg-orange-500 hover:text-zinc-950 transition"
            >
              Agendar Horário
            </Link>
            <Link
              href="/agendar?tab=meus-agendamentos"
              className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition"
            >
              Meus Agendamentos
            </Link>
          </div>
        </div>

        {/* Bloco do desenvolvedor com GitHub e LinkedIn */}
        <div className="pt-6 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-xs text-zinc-400 text-center sm:text-left">
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 border border-orange-500/25 flex items-center justify-center text-orange-400 shrink-0">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <p className="text-zinc-300 font-medium">
                Desenvolvido por{" "}
                <span className="text-white font-semibold">
                  {DEVELOPER_INFO.name}
                </span>
              </p>
              <p className="text-[11px] text-zinc-500">
                Quer um sistema ou site assim para o seu negócio? Entre em contato:
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <a
              href={`https://wa.me/5585991462334?text=${encodeURIComponent(
                `Olá! Vi no site da ${BARBERSHOP_INFO.name} e gostaria de saber mais sobre o sistema para barbearias.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>

            <a
              href={DEVELOPER_INFO.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-orange-500/50 hover:text-white transition"
            >
              <GitHubIcon className="w-4 h-4" />
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3 opacity-50" />
            </a>

            <a
              href={DEVELOPER_INFO.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#0A66C2]/70 hover:text-[#38bdf8] transition"
            >
              <LinkedInIcon className="w-4 h-4 text-[#0A66C2]" />
              <span>LinkedIn</span>
              <ExternalLink className="w-3 h-3 opacity-50" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
