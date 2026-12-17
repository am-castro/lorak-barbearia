import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BARBERSHOP_INFO } from "@/config/barbershop";
import { AppShell } from "@/components/AppShell";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata = {
  title: `Agendar Horário | ${BARBERSHOP_INFO.name}`,
  description:
    "Reserve seu horário na Lorak Barbearia sem login, apenas com seu número de telefone, e salve na sua agenda.",
};

export default function AgendarPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <div className="h-1 w-full bg-gradient-to-r from-red-600 via-white to-blue-600 opacity-80" />

      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/90 backdrop-blur-lg">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 hover:text-orange-400 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Início
          </Link>

          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg overflow-hidden border border-orange-500/40 bg-black shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-lorak.jpg"
                alt="Lorak Barbearia"
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-display text-sm uppercase tracking-wider text-white">
              {BARBERSHOP_INFO.name}
            </span>
          </Link>
        </div>
      </header>

      <main className="flex-1 py-4 sm:py-6 px-4">
        <div className="max-w-2xl mx-auto">
          <Suspense
            fallback={
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/80 p-8 text-center text-sm text-zinc-400">
                Carregando agendamento...
              </div>
            }
          >
            <AppShell />
          </Suspense>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
