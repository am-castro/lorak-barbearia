"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, CalendarPlus } from "lucide-react";
import { BookingFlow } from "@/components/BookingFlow";
import { MyAppointments } from "@/components/MyAppointments";

type ActiveTab = "book" | "lookup";

export function AppShell() {
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab");
  const initialServiceId = searchParams.get("service") ?? undefined;

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialTabParam === "meus-agendamentos" ? "lookup" : "book"
  );
  const [lookupPhone, setLookupPhone] = useState<string>("");

  useEffect(() => {
    if (initialTabParam === "meus-agendamentos") {
      setActiveTab("lookup");
    }
  }, [initialTabParam]);

  function handleGoToMyAppointments(phone: string) {
    setLookupPhone(phone);
    setActiveTab("lookup");
  }

  return (
    <div className="space-y-6">
      {/* Navegação por abas */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border border-zinc-800/90 bg-zinc-950/90">
        <button
          type="button"
          onClick={() => setActiveTab("book")}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-bold transition cursor-pointer ${
            activeTab === "book"
              ? "bg-orange-500 text-zinc-950 shadow-md shadow-orange-950/40"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900/70"
          }`}
        >
          <CalendarPlus className="w-4 h-4" />
          Agendar Horário
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lookup")}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 px-4 text-sm font-bold transition cursor-pointer ${
            activeTab === "lookup"
              ? "bg-orange-500 text-zinc-950 shadow-md shadow-orange-950/40"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900/70"
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          Meus Agendamentos
        </button>
      </div>

      {activeTab === "book" ? (
        <BookingFlow
          initialServiceId={initialServiceId}
          onGoToMyAppointments={handleGoToMyAppointments}
        />
      ) : (
        <MyAppointments initialPhone={lookupPhone} />
      )}
    </div>
  );
}
