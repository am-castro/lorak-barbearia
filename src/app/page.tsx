import { BARBERSHOP_INFO } from "@/config/barbershop";
import { BarbershopInfoSection } from "@/components/BarbershopInfoSection";
import { AppShell } from "@/components/AppShell";

export default function HomePage() {
  return (
    <main className="min-h-screen py-6 sm:py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <BarbershopInfoSection />
        <AppShell />

        <footer className="pt-4 pb-8 text-center text-xs text-zinc-500 space-y-1">
          <p className="font-medium text-zinc-400">{BARBERSHOP_INFO.name}</p>
          <p>{BARBERSHOP_INFO.address}</p>
          <p className="text-[11px] text-zinc-600">
            Agendamento online sem login • Apenas com seu número de telefone
          </p>
        </footer>
      </div>
    </main>
  );
}
