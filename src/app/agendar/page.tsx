import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BARBERSHOP_INFO } from "@/config/barbershop";
import { BarbershopInfoSection } from "@/components/BarbershopInfoSection";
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

      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#070709]/85 backdrop-blur-lg">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 hover:text-orange-400 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar à página inicial
          </Link>

          <Link href="/" className="flex items-center gap-2">
            <span className="font-display text-sm uppercase tracking-wider text-white">
              {BARBERSHOP_INFO.name}
            </span>
          </Link>
        </div>
      </header>

      <main className="flex-1 py-6 sm:py-8 px-4">
        <div className="max-w-3xl mx-auto space-y-6">
          <BarbershopInfoSection />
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
