"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Scissors,
  Sparkles,
  User,
  UserCheck,
} from "lucide-react";
import {
  BARBERSHOP_INFO,
  formatPriceBRL,
  type BarberProfile,
  type ServiceItem,
} from "@/config/barbershop";
import type { AppointmentRecord } from "@/lib/appointments-store";
import {
  formatPhoneDisplay,
  formatPhoneInput,
  isValidBrazilianPhone,
  normalizePhone,
} from "@/lib/phone";
import {
  formatDateBR,
  getUpcomingOpenDates,
  type AvailableDateOption,
  type TimeSlotOption,
} from "@/lib/schedule";
import { CalendarButtons } from "@/components/CalendarButtons";

const PHONE_STORAGE_KEY = "lorak_customer_phone";
const NAME_STORAGE_KEY = "lorak_customer_name";

interface BookingFlowProps {
  initialServiceId?: string;
  onBookingCreated?: (appointment: AppointmentRecord) => void;
  onGoToMyAppointments?: (phone: string) => void;
}

export function BookingFlow({
  initialServiceId,
  onBookingCreated,
  onGoToMyAppointments,
}: BookingFlowProps) {
  const [catalogLoading, setCatalogLoading] = useState<boolean>(true);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [activeBarbers, setActiveBarbers] = useState<BarberProfile[]>([]);
  const [upcomingDates, setUpcomingDates] = useState<AvailableDateOption[]>([]);

  const hasServices = services.length > 0;
  const hasBarbers = activeBarbers.length > 0;
  const hasSingleBarber = activeBarbers.length === 1;

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [selectedBarberId, setSelectedBarberId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [slots, setSlots] = useState<TimeSlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [phoneInput, setPhoneInput] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const [highlightStep, setHighlightStep] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<AppointmentRecord | null>(null);

  const barberRef = useRef<HTMLElement | null>(null);
  const dateRef = useRef<HTMLElement | null>(null);
  const formRef = useRef<HTMLElement | null>(null);
  const slotsRef = useRef<HTMLDivElement | null>(null);
  const confirmationRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function smoothScrollTo(el: HTMLElement | null, key?: string) {
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (key) {
      setHighlightStep(key);
      setTimeout(() => {
        setHighlightStep((curr) => (curr === key ? null : curr));
      }, 900);
    }
  }

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // Scroll automático garantido até a área de "Agendamento Solicitado!"
  useEffect(() => {
    if (!confirmedAppointment) return;
    const t = setTimeout(() => {
      confirmationRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
    return () => clearTimeout(t);
  }, [confirmedAppointment]);

  // Carrega catálogo dinâmico (/api/catalog) e configurações de horário (/api/settings)
  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setCatalogLoading(true);
      try {
        const [catalogRes, settingsRes] = await Promise.all([
          fetch("/api/catalog", { cache: "no-store" }),
          fetch("/api/settings", { cache: "no-store" }),
        ]);

        if (!active) return;

        if (catalogRes.ok) {
          const catData = await catalogRes.json();
          const loadedServices: ServiceItem[] = Array.isArray(catData.services)
            ? catData.services
            : [];
          const loadedBarbers: BarberProfile[] = Array.isArray(catData.barbers)
            ? catData.barbers.filter((b: BarberProfile) => b.active)
            : [];

          setServices(loadedServices);
          setActiveBarbers(loadedBarbers);

          if (loadedBarbers.length === 1) {
            setSelectedBarberId(loadedBarbers[0].id);
          }

          if (initialServiceId && loadedServices.length > 0) {
            const found = loadedServices.find((s) => s.id === initialServiceId);
            if (found) {
              setSelectedService(found);
              setTimeout(() => {
                if (loadedBarbers.length > 0) {
                  smoothScrollTo(barberRef.current, "barber");
                  if (loadedBarbers.length === 1) {
                    scrollTimerRef.current = setTimeout(() => {
                      smoothScrollTo(dateRef.current, "date");
                    }, 700);
                  }
                } else {
                  smoothScrollTo(dateRef.current, "date");
                }
              }, 200);
            }
          }
        }

        if (settingsRes.ok) {
          const setData = await settingsRes.json();
          setUpcomingDates(getUpcomingOpenDates(21, setData?.settings));
        } else {
          setUpcomingDates(getUpcomingOpenDates(21));
        }
      } catch {
        if (active) {
          setUpcomingDates(getUpcomingOpenDates(21));
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    }

    loadInitial();

    try {
      const savedPhone = localStorage.getItem(PHONE_STORAGE_KEY);
      const savedName = localStorage.getItem(NAME_STORAGE_KEY);
      if (savedPhone) setPhoneInput(formatPhoneInput(savedPhone));
      if (savedName) setCustomerName(savedName);
    } catch {
      // ignore storage errors
    }

    return () => {
      active = false;
    };
  }, [initialServiceId]);

  // Busca horários disponíveis quando data (+ serviço se houver + barbeiro se houver) estiverem escolhidos
  useEffect(() => {
    if (!selectedDate) {
      setSlots([]);
      return;
    }
    if (hasServices && !selectedService) {
      setSlots([]);
      return;
    }
    const resolvedBarberId = !hasBarbers
      ? "geral"
      : hasSingleBarber
        ? activeBarbers[0].id
        : selectedBarberId;

    if (hasBarbers && !resolvedBarberId) {
      setSlots([]);
      return;
    }

    let cancelled = false;

    async function fetchSlots() {
      setLoadingSlots(true);
      setSelectedTime("");
      setErrorMsg("");
      try {
        const params = new URLSearchParams({
          date: selectedDate,
          serviceId: selectedService?.id ?? "geral",
          barberId: resolvedBarberId,
        });
        const res = await fetch(`/api/availability?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Não foi possível carregar os horários.");
        }
        if (!cancelled) {
          setSlots(Array.isArray(data.slots) ? data.slots : []);
        }
      } catch (err) {
        if (!cancelled) {
          setSlots([]);
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Erro ao consultar horários disponíveis."
          );
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    }

    fetchSlots();
    return () => {
      cancelled = true;
    };
  }, [
    selectedDate,
    selectedService,
    selectedBarberId,
    hasServices,
    hasBarbers,
    hasSingleBarber,
    activeBarbers,
  ]);

  const availableSlotsCount = useMemo(
    () => slots.filter((s) => s.available).length,
    [slots]
  );

  function handleSelectService(service: ServiceItem) {
    setSelectedService(service);
    setSelectedTime("");
    setErrorMsg("");

    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);

    setTimeout(() => {
      if (hasBarbers) {
        smoothScrollTo(barberRef.current, "barber");
        if (hasSingleBarber) {
          scrollTimerRef.current = setTimeout(() => {
            smoothScrollTo(dateRef.current, "date");
          }, 700);
        }
      } else {
        smoothScrollTo(dateRef.current, "date");
      }
    }, 60);
  }

  function handleSelectBarber(barberId: string) {
    setSelectedBarberId(barberId);
    setSelectedTime("");
    setErrorMsg("");
    setTimeout(() => {
      smoothScrollTo(dateRef.current, "date");
    }, 60);
  }

  function handleSelectDate(dateStr: string) {
    setSelectedDate(dateStr);
    setSelectedTime("");
    setErrorMsg("");
    setTimeout(() => {
      slotsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  }

  function handleSelectTime(time: string) {
    setSelectedTime(time);
    setErrorMsg("");
    setTimeout(() => {
      smoothScrollTo(formRef.current, "form");
    }, 60);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if ((hasServices && !selectedService) || !selectedDate || !selectedTime) {
      setErrorMsg("Preencha as etapas anteriores para continuar.");
      return;
    }

    if (!isValidBrazilianPhone(phoneInput)) {
      setErrorMsg("Informe um número de telefone válido com DDD (ex: (85) 99999-9999).");
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorMsg("Informe seu nome para concluirmos a solicitação.");
      return;
    }

    setSubmitting(true);
    try {
      const normalized = normalizePhone(phoneInput);
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalized,
          customerName: customerName.trim(),
          serviceId: selectedService?.id ?? "geral",
          barberId: !hasBarbers
            ? "geral"
            : hasSingleBarber
              ? activeBarbers[0].id
              : selectedBarberId,
          date: selectedDate,
          startTime: selectedTime,
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível enviar a solicitação.");
      }

      try {
        localStorage.setItem(PHONE_STORAGE_KEY, normalized);
        localStorage.setItem(NAME_STORAGE_KEY, customerName.trim());
      } catch {
        // ignore storage errors
      }

      const created: AppointmentRecord = data.appointment;
      setConfirmedAppointment(created);
      onBookingCreated?.(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao solicitar agendamento."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setConfirmedAppointment(null);
    setSelectedService(null);
    if (!hasSingleBarber) setSelectedBarberId("");
    setSelectedDate("");
    setSelectedTime("");
    setSlots([]);
    setNotes("");
    setErrorMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (catalogLoading) {
    return (
      <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-10 flex items-center justify-center gap-2.5 text-sm text-zinc-400">
        <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        Carregando agenda...
      </div>
    );
  }

  if (confirmedAppointment) {
    return (
      <div
        ref={confirmationRef}
        className="scroll-mt-20 rounded-2xl border border-emerald-500/40 bg-zinc-950/95 p-5 sm:p-8 shadow-2xl shadow-black/50 space-y-5"
      >
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-wide text-white">
              Agendamento Solicitado!
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              Sua solicitação foi enviada para {confirmedAppointment.barberName}. Assim que aprovada, você receberá confirmação — em caso de cancelamento ou ajuste, entraremos em contato pelo WhatsApp.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div>
              <p className="text-[11px] text-zinc-400 uppercase tracking-wider">Serviço</p>
              <p className="text-base font-semibold text-white">
                {confirmedAppointment.serviceName}
              </p>
            </div>
            {confirmedAppointment.priceCents > 0 && (
              <span className="text-base font-bold text-orange-400">
                {formatPriceBRL(confirmedAppointment.priceCents)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Data e Horário</p>
                <p className="text-zinc-100 font-medium">
                  {formatDateBR(confirmedAppointment.date)}
                </p>
                <p className="text-orange-400 font-semibold">
                  {confirmedAppointment.startTime} às {confirmedAppointment.endTime}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <User className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Profissional</p>
                <p className="text-zinc-100 font-medium">
                  {confirmedAppointment.barberName}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Cliente / Telefone</p>
                <p className="text-zinc-100 font-medium">
                  {confirmedAppointment.customerName}
                </p>
                <p className="text-zinc-400 text-xs">
                  {formatPhoneDisplay(confirmedAppointment.phone)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-zinc-400">Local</p>
                <p className="text-zinc-200 text-xs leading-relaxed">
                  {BARBERSHOP_INFO.addressShort}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400 text-center sm:text-left">
            Adicionar à sua agenda
          </p>
          <CalendarButtons appointment={confirmedAppointment} />
        </div>

        <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
          {onGoToMyAppointments && (
            <button
              type="button"
              onClick={() => onGoToMyAppointments(confirmedAppointment.phone)}
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:border-orange-500/60 hover:text-white transition cursor-pointer"
            >
              Ver meus agendamentos
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="flex-1 rounded-xl bg-zinc-800/80 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition cursor-pointer"
          >
            Fazer novo agendamento
          </button>
        </div>
      </div>
    );
  }

  // Numeração dinâmica dos passos conforme as seções realmente existentes
  let stepCounter = 0;
  const serviceStepNum = hasServices ? ++stepCounter : 0;
  const barberStepNum = hasBarbers ? ++stepCounter : 0;
  const dateStepNum = ++stepCounter;
  const formStepNum = ++stepCounter;

  const serviceReady = !hasServices || selectedService !== null;
  const barberReady = !hasBarbers || hasSingleBarber || selectedBarberId !== "";

  const showBarberSection = hasBarbers && serviceReady;
  const showDateSection = serviceReady && barberReady;
  const showFormSection = showDateSection && selectedDate !== "" && selectedTime !== "";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* SERVIÇOS — só aparece se houver serviços cadastrados no admin */}
      {hasServices && (
        <section className="scroll-mt-20 rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-4 sm:p-6 space-y-3.5">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
              {serviceStepNum}
            </span>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Escolha o Serviço
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {services.map((service) => {
              const isSelected = selectedService?.id === service.id;
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => handleSelectService(service)}
                  className={`text-left rounded-xl p-3.5 border transition cursor-pointer ${
                    isSelected
                      ? "border-orange-500 bg-orange-500/10 shadow-md shadow-orange-950/30"
                      : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Scissors
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? "text-orange-400" : "text-zinc-500"
                        }`}
                      />
                      <span className="font-semibold text-sm text-white">
                        {service.name}
                      </span>
                    </div>
                    {service.priceCents > 0 && (
                      <span className="text-sm font-bold text-orange-400 shrink-0">
                        {formatPriceBRL(service.priceCents)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2 text-xs text-zinc-400">
                    <span className="line-clamp-1">{service.description}</span>
                    <span className="inline-flex items-center gap-1 shrink-0 text-zinc-500">
                      <Clock className="w-3 h-3" />
                      {service.durationMinutes}m
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* PROFISSIONAL — só aparece se houver barbeiros ativos cadastrados no admin */}
      {showBarberSection && (
        <section
          ref={barberRef}
          className={`scroll-mt-20 rounded-2xl border bg-zinc-950/80 p-4 sm:p-6 space-y-3.5 transition duration-500 ${
            highlightStep === "barber"
              ? "border-orange-500 ring-2 ring-orange-500/30"
              : "border-zinc-800/90"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
                {barberStepNum}
              </span>
              <h2 className="font-display text-lg uppercase tracking-wide text-white">
                Profissional
              </h2>
            </div>

            {hasSingleBarber && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <UserCheck className="w-3.5 h-3.5" />
                Já selecionado
              </span>
            )}
          </div>

          {hasSingleBarber ? (
            <div className="rounded-xl border border-orange-500/60 bg-orange-500/10 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-500 text-zinc-950 font-display font-bold text-base flex items-center justify-center shrink-0">
                  {activeBarbers[0].name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-white text-sm">
                    {activeBarbers[0].name}
                  </p>
                  <p className="text-xs text-orange-300">{activeBarbers[0].role}</p>
                </div>
              </div>
              <div className="w-6 h-6 rounded-full bg-orange-500 text-zinc-950 flex items-center justify-center shrink-0">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {activeBarbers.map((barber) => {
                const isSelected = selectedBarberId === barber.id;
                return (
                  <button
                    key={barber.id}
                    type="button"
                    onClick={() => handleSelectBarber(barber.id)}
                    className={`text-left rounded-xl p-3 border transition cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? "border-orange-500 bg-orange-500/10"
                        : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-full font-display font-bold text-sm flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-orange-500 text-zinc-950"
                          : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      {barber.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-white truncate">
                        {barber.name}
                      </p>
                      <p className="text-[11px] text-orange-400 truncate">
                        {barber.role}
                      </p>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectBarber("any")}
                className={`text-left rounded-xl p-3 border transition cursor-pointer flex items-center gap-2.5 ${
                  selectedBarberId === "any"
                    ? "border-orange-500 bg-orange-500/10"
                    : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    selectedBarberId === "any"
                      ? "bg-orange-500 text-zinc-950"
                      : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-white">
                    Qualquer disponível
                  </p>
                  <p className="text-[11px] text-zinc-400">Mais horários</p>
                </div>
              </button>
            </div>
          )}
        </section>
      )}

      {/* DATA E HORÁRIO */}
      {showDateSection && (
        <section
          ref={dateRef}
          className={`scroll-mt-20 rounded-2xl border bg-zinc-950/80 p-4 sm:p-6 space-y-4 transition duration-500 ${
            highlightStep === "date"
              ? "border-orange-500 ring-2 ring-orange-500/30"
              : "border-zinc-800/90"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
              {dateStepNum}
            </span>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Data e Horário
            </h2>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {upcomingDates.map((d) => {
              const isSelected = selectedDate === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => handleSelectDate(d.date)}
                  className={`shrink-0 w-[68px] rounded-xl py-2.5 px-2 border text-center transition cursor-pointer ${
                    isSelected
                      ? "border-orange-500 bg-orange-500 text-zinc-950 shadow-md shadow-orange-950/40"
                      : "border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <p
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      isSelected ? "text-zinc-900" : "text-zinc-400"
                    }`}
                  >
                    {d.isToday ? "Hoje" : d.weekdayShort}
                  </p>
                  <p className="text-lg font-display font-bold leading-tight mt-0.5">
                    {d.dayNumber}
                  </p>
                  <p
                    className={`text-[10px] uppercase ${
                      isSelected ? "text-zinc-900/80" : "text-zinc-500"
                    }`}
                  >
                    {d.monthShort}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedDate && (
            <div ref={slotsRef} className="pt-1">
              {loadingSlots ? (
                <div className="flex items-center justify-center gap-2 py-6 text-sm text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  Buscando horários...
                </div>
              ) : slots.length === 0 || availableSlotsCount === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 text-center text-xs text-zinc-400">
                  Sem horários livres nesta data. Escolha outro dia acima.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {slots.map((slot) => {
                    const isSelected = selectedTime === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => handleSelectTime(slot.time)}
                        className={`rounded-xl py-2.5 px-2 text-sm font-semibold border transition ${
                          !slot.available
                            ? "border-zinc-900 bg-zinc-950 text-zinc-700 line-through cursor-not-allowed"
                            : isSelected
                              ? "border-orange-500 bg-orange-500 text-zinc-950 shadow-md shadow-orange-950/30 cursor-pointer"
                              : "border-zinc-800 bg-zinc-900/70 text-zinc-200 hover:border-orange-500/60 hover:text-white cursor-pointer"
                        }`}
                      >
                        {slot.time}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* DADOS DO CLIENTE */}
      {showFormSection && (
        <section
          ref={formRef}
          className={`scroll-mt-20 rounded-2xl border bg-zinc-950/80 p-4 sm:p-6 space-y-4 transition duration-500 ${
            highlightStep === "form"
              ? "border-orange-500 ring-2 ring-orange-500/30"
              : "border-zinc-800/90"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
              {formStepNum}
            </span>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Confirmar com seu Telefone
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="booking-phone"
                className="block text-xs font-medium text-zinc-300"
              >
                WhatsApp / Telefone com DDD *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="booking-phone"
                  type="tel"
                  inputMode="tel"
                  required
                  placeholder="(85) 99999-9999"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(formatPhoneInput(e.target.value))}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none transition"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="booking-name"
                className="block text-xs font-medium text-zinc-300"
              >
                Seu Nome *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="booking-name"
                  type="text"
                  required
                  placeholder="Ex: Marcos Silva"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none transition"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="booking-notes"
              className="block text-xs font-medium text-zinc-300"
            >
              Observação (opcional)
            </label>
            <input
              id="booking-notes"
              type="text"
              placeholder="Ex: Degradê baixo na zero..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={240}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none transition"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2 border-t border-zinc-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="text-xs text-zinc-400">
              {selectedService && (
                <p className="text-zinc-200 font-medium">
                  {selectedService.name}
                  {selectedService.priceCents > 0 && (
                    <>
                      {" "}•{" "}
                      <span className="text-orange-400 font-bold">
                        {formatPriceBRL(selectedService.priceCents)}
                      </span>
                    </>
                  )}
                </p>
              )}
              <p>
                {formatDateBR(selectedDate)} às {selectedTime}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3.5 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 active:scale-[0.99] transition cursor-pointer shadow-lg shadow-orange-950/40"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 stroke-[3]" />
                  Solicitar Agendamento
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </form>
  );
}
