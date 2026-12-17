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
  SERVICES,
  formatPriceBRL,
  getActiveBarbers,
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
  const activeBarbers = useMemo(() => getActiveBarbers(), []);
  const hasSingleBarber = activeBarbers.length === 1;
  const [upcomingDates, setUpcomingDates] = useState<AvailableDateOption[]>([]);

  // Nenhum item pré-selecionado por padrão (exceto se vier ?service= da landing page)
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(
    () => (initialServiceId ? SERVICES.find((s) => s.id === initialServiceId) ?? null : null)
  );
  // Se houver apenas 1 barbeiro (Karol), já fica selecionada; se houver vários, começa sem seleção
  const [selectedBarberId, setSelectedBarberId] = useState<string>(
    hasSingleBarber ? activeBarbers[0].id : ""
  );
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [slots, setSlots] = useState<TimeSlotOption[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [selectedTime, setSelectedTime] = useState<string>("");

  const [phoneInput, setPhoneInput] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const [highlightStep, setHighlightStep] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<AppointmentRecord | null>(null);

  const step2Ref = useRef<HTMLElement | null>(null);
  const step3Ref = useRef<HTMLElement | null>(null);
  const step4Ref = useRef<HTMLElement | null>(null);
  const slotsRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function smoothScrollTo(el: HTMLElement | null, stepNum?: number) {
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (stepNum) {
      setHighlightStep(stepNum);
      setTimeout(() => {
        setHighlightStep((curr) => (curr === stepNum ? null : curr));
      }, 900);
    }
  }

  // Cleanup pending scroll timer on unmount
  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  // Load upcoming open dates (using live Firestore settings) & restore last phone/name
  useEffect(() => {
    let active = true;
    setUpcomingDates(getUpcomingOpenDates(21));
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.settings) {
          setUpcomingDates(getUpcomingOpenDates(21, data.settings));
        }
      })
      .catch(() => {});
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
  }, []);

  // If user arrived with ?service=<id>, scroll smoothly into the next step after mount
  useEffect(() => {
    if (!initialServiceId || !selectedService) return;
    const t = setTimeout(() => {
      smoothScrollTo(step2Ref.current, 2);
      if (hasSingleBarber) {
        scrollTimerRef.current = setTimeout(() => {
          smoothScrollTo(step3Ref.current, 3);
        }, 700);
      }
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialServiceId]);

  // Load available slots whenever date, service, and barber are all chosen
  useEffect(() => {
    if (!selectedDate || !selectedService) {
      setSlots([]);
      return;
    }
    const resolvedBarberId = hasSingleBarber ? activeBarbers[0].id : selectedBarberId;
    if (!resolvedBarberId) {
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
          serviceId: selectedService!.id,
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
  }, [selectedDate, selectedService, selectedBarberId, hasSingleBarber, activeBarbers]);

  const availableSlotsCount = useMemo(
    () => slots.filter((s) => s.available).length,
    [slots]
  );

  function handleSelectService(service: ServiceItem) {
    setSelectedService(service);
    setSelectedTime("");
    setErrorMsg("");

    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);

    // Passo 1 -> anima o scroll para o Passo 2 (Karol já selecionada) e em seguida para o Passo 3
    requestAnimationFrame(() => {
      smoothScrollTo(step2Ref.current, 2);
      if (hasSingleBarber) {
        scrollTimerRef.current = setTimeout(() => {
          smoothScrollTo(step3Ref.current, 3);
        }, 750);
      }
    });
  }

  function handleSelectBarber(barberId: string) {
    setSelectedBarberId(barberId);
    setSelectedTime("");
    setErrorMsg("");
    requestAnimationFrame(() => {
      smoothScrollTo(step3Ref.current, 3);
    });
  }

  function handleSelectDate(dateStr: string) {
    setSelectedDate(dateStr);
    setSelectedTime("");
    setErrorMsg("");
    requestAnimationFrame(() => {
      slotsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  function handleSelectTime(time: string) {
    setSelectedTime(time);
    setErrorMsg("");
    requestAnimationFrame(() => {
      smoothScrollTo(step4Ref.current, 4);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (!selectedService) {
      setErrorMsg("Escolha um serviço no passo 1 para continuar.");
      return;
    }

    if (!selectedDate || !selectedTime) {
      setErrorMsg("Escolha uma data e um horário disponível para continuar.");
      return;
    }

    if (!isValidBrazilianPhone(phoneInput)) {
      setErrorMsg("Informe um número de telefone válido com DDD (ex: (85) 99999-9999).");
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorMsg("Informe seu nome para concluirmos o agendamento.");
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
          serviceId: selectedService.id,
          barberId: hasSingleBarber ? activeBarbers[0].id : selectedBarberId,
          date: selectedDate,
          startTime: selectedTime,
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível concluir o agendamento.");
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
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao criar agendamento."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setConfirmedAppointment(null);
    setSelectedService(null);
    setSelectedDate("");
    setSelectedTime("");
    setSlots([]);
    setNotes("");
    setErrorMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (confirmedAppointment) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-zinc-950/90 p-6 sm:p-8 shadow-2xl shadow-black/50 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-wide text-white">
              Agendamento Confirmado!
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Seu horário está reservado na {BARBERSHOP_INFO.name}. Salve na sua agenda para não esquecer.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5 space-y-3 text-sm">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-800">
            <div>
              <p className="text-xs text-zinc-400 uppercase tracking-wider">Serviço</p>
              <p className="text-base font-semibold text-white">
                {confirmedAppointment.serviceName}
              </p>
            </div>
            <span className="text-base font-bold text-orange-400">
              {formatPriceBRL(confirmedAppointment.priceCents)}
            </span>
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

        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* STEP 1: SERVIÇO */}
      <section className="scroll-mt-20 rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
            1
          </span>
          <div>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Escolha o Serviço
            </h2>
            <p className="text-xs text-zinc-400">
              Toque no corte ou barba desejado para avançar automaticamente
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SERVICES.map((service) => {
            const isSelected = selectedService?.id === service.id;
            return (
              <button
                key={service.id}
                type="button"
                onClick={() => handleSelectService(service)}
                className={`text-left rounded-xl p-4 border transition cursor-pointer relative ${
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
                  {service.popular && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30">
                      Popular
                    </span>
                  )}
                </div>

                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  {service.description}
                </p>

                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-zinc-800/80">
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                    <Clock className="w-3.5 h-3.5" />
                    {service.durationMinutes} min
                  </span>
                  <span className="text-sm font-bold text-orange-400">
                    {formatPriceBRL(service.priceCents)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 2: PROFISSIONAL */}
      <section
        ref={step2Ref}
        className={`scroll-mt-20 rounded-2xl border bg-zinc-950/80 p-5 sm:p-6 space-y-4 transition duration-500 ${
          highlightStep === 2
            ? "border-orange-500 ring-2 ring-orange-500/30"
            : "border-zinc-800/90"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
              2
            </span>
            <div>
              <h2 className="font-display text-lg uppercase tracking-wide text-white">
                Profissional
              </h2>
              <p className="text-xs text-zinc-400">
                {hasSingleBarber
                  ? "Profissional já selecionada automaticamente"
                  : "Escolha seu barbeiro de preferência ou qualquer disponível"}
              </p>
            </div>
          </div>

          {hasSingleBarber && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <UserCheck className="w-3.5 h-3.5" />
              Já selecionada
            </span>
          )}
        </div>

        {hasSingleBarber ? (
          <div className="rounded-xl border border-orange-500/60 bg-orange-500/10 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-orange-500 text-zinc-950 font-display font-bold text-lg flex items-center justify-center shrink-0">
                {activeBarbers[0].name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-white text-sm">
                  {activeBarbers[0].name}
                </p>
                <p className="text-xs text-orange-300">{activeBarbers[0].role}</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {activeBarbers[0].bio}
                </p>
              </div>
            </div>
            <div className="w-6 h-6 rounded-full bg-orange-500 text-zinc-950 flex items-center justify-center shrink-0">
              <Check className="w-4 h-4 stroke-[3]" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {activeBarbers.map((barber) => {
              const isSelected = selectedBarberId === barber.id;
              return (
                <button
                  key={barber.id}
                  type="button"
                  onClick={() => handleSelectBarber(barber.id)}
                  className={`text-left rounded-xl p-3.5 border transition cursor-pointer ${
                    isSelected
                      ? "border-orange-500 bg-orange-500/10"
                      : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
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
                  </div>
                  <p className="text-xs text-zinc-400 mt-2 line-clamp-2">
                    {barber.bio}
                  </p>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleSelectBarber("any")}
              className={`text-left rounded-xl p-3.5 border transition cursor-pointer ${
                selectedBarberId === "any"
                  ? "border-orange-500 bg-orange-500/10"
                  : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center gap-2.5">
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
                  <p className="text-[11px] text-zinc-400">Mais horários livres</p>
                </div>
              </div>
              <p className="text-xs text-zinc-400 mt-2">
                Atendimento com o primeiro barbeiro livre no horário escolhido.
              </p>
            </button>
          </div>
        )}
      </section>

      {/* STEP 3: DATA E HORÁRIO */}
      <section
        ref={step3Ref}
        className={`scroll-mt-20 rounded-2xl border bg-zinc-950/80 p-5 sm:p-6 space-y-4 transition duration-500 ${
          highlightStep === 3
            ? "border-orange-500 ring-2 ring-orange-500/30"
            : "border-zinc-800/90"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
            3
          </span>
          <div>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Data e Horário
            </h2>
            <p className="text-xs text-zinc-400">
              Fechada às terças e domingos • Fuso de Fortaleza (CE)
            </p>
          </div>
        </div>

        {!selectedService ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 p-5 text-center text-xs text-zinc-400">
            Selecione um serviço no <strong className="text-zinc-200">passo 1</strong> para escolher a data e ver os horários disponíveis.
          </div>
        ) : (
          <>
            {/* Seletor horizontal de datas abertas */}
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {upcomingDates.map((d) => {
                const isSelected = selectedDate === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => handleSelectDate(d.date)}
                    className={`shrink-0 w-[72px] rounded-xl py-2.5 px-2 border text-center transition cursor-pointer ${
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

            {/* Grade de horários */}
            <div ref={slotsRef} className="pt-1">
              {!selectedDate ? (
                <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 p-5 text-center text-xs text-zinc-400">
                  Escolha uma data acima para carregar os horários livres com{" "}
                  <strong className="text-orange-300">
                    {hasSingleBarber ? activeBarbers[0].name : "o profissional"}
                  </strong>
                  .
                </div>
              ) : loadingSlots ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  Buscando horários livres...
                </div>
              ) : slots.length === 0 || availableSlotsCount === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5 text-center text-sm text-zinc-400">
                  Não há horários disponíveis para esta data com os filtros atuais.
                  Tente escolher outro dia.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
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
          </>
        )}
      </section>

      {/* STEP 4: DADOS DO CLIENTE (SEM LOGIN) */}
      <section
        ref={step4Ref}
        className={`scroll-mt-20 rounded-2xl border bg-zinc-950/80 p-5 sm:p-6 space-y-4 transition duration-500 ${
          highlightStep === 4
            ? "border-orange-500 ring-2 ring-orange-500/30"
            : "border-zinc-800/90"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center text-xs font-bold">
            4
          </span>
          <div>
            <h2 className="font-display text-lg uppercase tracking-wide text-white">
              Seus Dados (Sem Login)
            </h2>
            <p className="text-xs text-zinc-400">
              Usamos apenas seu telefone para confirmar e consultar seus agendamentos
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
            placeholder="Ex: Degradê baixo na zero, barba desenhada..."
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

        {/* Resumo e botão confirmar */}
        <div className="pt-2 border-t border-zinc-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
          <div className="text-xs text-zinc-400 space-y-0.5">
            {selectedService ? (
              <p className="text-zinc-200 font-medium">
                {selectedService.name} •{" "}
                <span className="text-orange-400 font-bold">
                  {formatPriceBRL(selectedService.priceCents)}
                </span>
              </p>
            ) : (
              <p className="text-zinc-400">Nenhum serviço selecionado ainda</p>
            )}
            <p>
              {selectedDate && selectedTime
                ? `${formatDateBR(selectedDate)} às ${selectedTime}`
                : "Selecione um serviço, data e horário acima"}
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedService || !selectedDate || !selectedTime}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] transition cursor-pointer shadow-lg shadow-orange-950/40"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Confirmando...
              </>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[3]" />
                Confirmar Agendamento
              </>
            )}
          </button>
        </div>
      </section>
    </form>
  );
}
