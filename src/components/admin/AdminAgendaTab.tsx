"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  Copy,
  DollarSign,
  GitMerge,
  List,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  formatPriceBRL,
  type BarberProfile,
  type ServiceItem,
} from "@/config/barbershop";
import type { AppointmentRecord } from "@/lib/appointments-store";
import type { CustomerRecord } from "@/lib/customers-store";
import {
  DEFAULT_MESSAGE_TEMPLATES,
  renderMessageTemplate,
  type MessageTemplatesConfig,
} from "@/lib/message-templates";
import {
  formatPhoneDisplay,
  formatPhoneInput,
  isValidBrazilianPhone,
  normalizePhone,
} from "@/lib/phone";
import {
  formatDateBR,
  getFortalezaNow,
  getUpcomingOpenDates,
  minutesToTime,
  timeToMinutes,
  type TimeSlotOption,
} from "@/lib/schedule";
import {
  DEFAULT_PAYMENT_METHODS,
  type PaymentMethodConfig,
} from "@/config/barbershop";
import { parseWhatsAppBookingMessage } from "@/lib/whatsapp-booking";
import { AgendaCalendarView } from "@/components/admin/AgendaCalendarView";
import { PaginationBar } from "@/components/admin/PaginationBar";

interface AdminAgendaTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

function normalizeMatch(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function AdminAgendaTab({ getAuthHeaders }: AdminAgendaTabProps) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [templates, setTemplates] = useState<MessageTemplatesConfig>({
    ...DEFAULT_MESSAGE_TEMPLATES,
  });
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodConfig[]>(
    DEFAULT_PAYMENT_METHODS
  );
  const [payModalTarget, setPayModalTarget] = useState<AppointmentRecord | null>(
    null
  );
  const [payTipInput, setPayTipInput] = useState("");
  const [payDiscountInput, setPayDiscountInput] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [barbers, setBarbers] = useState<BarberProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filter, setFilter] = useState<"upcoming" | "today" | "all" | "date">("all");
  const [pickedDate, setPickedDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<string>("all");
  const [paidFilter, setPaidFilter] = useState<"all" | "paid" | "unpaid">("unpaid");
  const [originFilter, setOriginFilter] = useState<"all" | "scheduled" | "walkin">("all");
  const [barberFilter, setBarberFilter] = useState<string>("all");
  const [expandedPastId, setExpandedPastId] = useState<string | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  const filtersHydratedRef = useRef(false);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("calendar");
  const [calendarDate, setCalendarDate] = useState<string>("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [lastCreatedBooking, setLastCreatedBooking] =
    useState<AppointmentRecord | null>(null);

  // Modal / form de cadastro + parser WhatsApp
  const [createOpen, setCreateOpen] = useState(false);
  const [rawWhatsappText, setRawWhatsappText] = useState("");
  const [parseFeedback, setParseFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [saveNewCustomer, setSaveNewCustomer] = useState(true);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [barberId, setBarberId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Remarcar / alterar serviço e duração modal
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentRecord | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleDuration, setRescheduleDuration] = useState<number>(30);
  const [rescheduleServiceIds, setRescheduleServiceIds] = useState<string[]>([]);
  const [mergingId, setMergingId] = useState<string | null>(null);

  // Horários disponíveis dinâmicos para o modal Cadastrar Horário (seleção múltipla)
  const [modalSlots, setModalSlots] = useState<string[]>([]);
  const [selectedModalSlots, setSelectedModalSlots] = useState<string[]>([]);
  const [loadingModalSlots, setLoadingModalSlots] = useState(false);
  const [modalDayClosed, setModalDayClosed] = useState(false);

  const inferredSlotStep = useMemo(() => {
    if (modalSlots.length >= 2) {
      const diff = timeToMinutes(modalSlots[1]) - timeToMinutes(modalSlots[0]);
      if (diff >= 10 && diff <= 120) return diff;
    }
    return 30;
  }, [modalSlots]);

  function handleToggleModalSlot(slot: string) {
    setSelectedModalSlots((prev) => {
      const next = prev.includes(slot)
        ? prev.filter((s) => s !== slot)
        : [...prev, slot].sort((a, b) => a.localeCompare(b));
      if (next.length === 0) {
        setStartTime("");
        setEndTime("");
      } else if (next.length === 1) {
        setStartTime(next[0]);
        setEndTime(computeDefaultEndTime(next[0], selectedServiceIds));
      } else {
        setStartTime(next[0]);
        const lastMin = timeToMinutes(next[next.length - 1]);
        setEndTime(minutesToTime(lastMin + inferredSlotStep));
      }
      return next;
    });
  }

  useEffect(() => {
    if (!createOpen || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    let cancelled = false;
    setLoadingModalSlots(true);
    const serviceId = selectedServiceIds[0] || services[0]?.id || "geral";
    const resolvedBarber = barberId || barbers[0]?.id || "any";
    fetch(
      `/api/availability?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(serviceId)}&barberId=${encodeURIComponent(resolvedBarber)}`,
      { cache: "no-store" }
    )
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.closed) {
          setModalDayClosed(true);
          setModalSlots([]);
          return;
        }
        setModalDayClosed(false);
        const free = Array.isArray(d.slots)
          ? d.slots
              .filter((s: { available?: boolean }) => Boolean(s.available))
              .map((s: { time: string }) => s.time)
          : [];
        setModalSlots(free);
      })
      .catch(() => {
        if (!cancelled) setModalSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingModalSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [createOpen, date, selectedServiceIds, barberId, services, barbers]);

  // Modal de Horários Livres (para copiar e enviar no WhatsApp)
  const [freeSlotsOpen, setFreeSlotsOpen] = useState(false);
  const [freeSlotsDate, setFreeSlotsDate] = useState("");
  const [freeSlotsList, setFreeSlotsList] = useState<string[]>([]);
  const [loadingFreeSlots, setLoadingFreeSlots] = useState(false);
  const [freeSlotsClosed, setFreeSlotsClosed] = useState(false);
  const [copiedFreeSlots, setCopiedFreeSlots] = useState(false);

  // Modal de Corte sem Agendamento (Avulso / Balcão)
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInServiceIds, setWalkInServiceIds] = useState<string[]>([]);
  const [walkInBarberId, setWalkInBarberId] = useState("");
  const [walkInDate, setWalkInDate] = useState("");
  const [walkInPaid, setWalkInPaid] = useState(true);
  const [walkInPaymentMethodId, setWalkInPaymentMethodId] = useState("");
  const [walkInNotes, setWalkInNotes] = useState("");
  const [savingWalkIn, setSavingWalkIn] = useState(false);
  const [walkInError, setWalkInError] = useState("");

  function openWalkInModal() {
    const now = getFortalezaNow();
    setWalkInName("");
    setWalkInPhone("");
    setWalkInServiceIds(services[0] ? [services[0].id] : []);
    setWalkInBarberId(barbers[0]?.id ?? "");
    setWalkInDate(now.dateStr);
    setWalkInPaid(true);
    setWalkInPaymentMethodId(paymentMethods[0]?.id ?? "");
    setWalkInNotes("");
    setWalkInError("");
    setWalkInOpen(true);
  }

  async function handleCreateWalkIn(e: React.FormEvent) {
    e.preventDefault();
    setSavingWalkIn(true);
    setWalkInError("");
    try {
      const now = getFortalezaNow();
      const currentHHMM = now.timeStr;
      const chosenIds =
        walkInServiceIds.length > 0
          ? walkInServiceIds
          : services[0]
            ? [services[0].id]
            : ["geral"];
      const pm = paymentMethods.find((m) => m.id === walkInPaymentMethodId);
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/appointments", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: "walkin",
          customerName: walkInName.trim() || "Cliente Avulso",
          phone: walkInPhone.trim(),
          serviceId: chosenIds[0],
          serviceIds: chosenIds,
          barberId: walkInBarberId || barbers[0]?.id || "geral",
          date: walkInDate || now.dateStr,
          startTime: currentHHMM,
          notes: walkInNotes.trim(),
          paid: walkInPaid,
          ...(walkInPaid && pm
            ? {
                paymentMethodId: pm.id,
                paymentMethodName: pm.name,
                feePercent: pm.feePercent,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao registrar corte sem agendamento.");
      }
      setWalkInOpen(false);
      await loadData();
    } catch (err) {
      setWalkInError(
        err instanceof Error ? err.message : "Erro ao registrar corte."
      );
    } finally {
      setSavingWalkIn(false);
    }
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const [apptsRes, catRes, custRes, setRes] = await Promise.all([
        fetch("/api/admin/appointments", { headers, cache: "no-store" }),
        fetch("/api/catalog", { cache: "no-store" }),
        fetch("/api/admin/customers", { headers, cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      const apptsData = await apptsRes.json();
      if (!apptsRes.ok) {
        throw new Error(apptsData.error || "Erro ao carregar agendamentos.");
      }
      setAppointments(
        Array.isArray(apptsData.appointments) ? apptsData.appointments : []
      );

      if (custRes.ok) {
        const custData = await custRes.json();
        setCustomers(
          Array.isArray(custData.customers) ? custData.customers : []
        );
      }
      if (setRes.ok) {
        const setData = await setRes.json();
        if (setData?.settings?.messageTemplates) {
          setTemplates({
            ...DEFAULT_MESSAGE_TEMPLATES,
            ...setData.settings.messageTemplates,
          });
        }
        if (Array.isArray(setData?.settings?.paymentMethods)) {
          setPaymentMethods(setData.settings.paymentMethods);
        }
      }

      if (catRes.ok) {
        const catData = await catRes.json();
        const sList: ServiceItem[] = Array.isArray(catData.services)
          ? catData.services
          : [];
        const bList: BarberProfile[] = Array.isArray(catData.barbers)
          ? catData.barbers.filter((b: BarberProfile) => b.active)
          : [];
        setServices(sList);
        setBarbers(bList);
        if (sList.length > 0) {
          setSelectedServiceIds((prev) =>
            prev.length > 0 ? prev : [sList[0].id]
          );
        }
        if (bList.length > 0) setBarberId((prev) => prev || bList[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao carregar.");
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const customersMap = useMemo(() => {
    const map = new Map<string, CustomerRecord>();
    for (const c of customers) map.set(c.phone, c);
    return map;
  }, [customers]);

  const cutsCountByPhone = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of appointments) {
      if (a.status === "confirmed") {
        map.set(a.phone, (map.get(a.phone) ?? 0) + 1);
      }
    }
    return map;
  }, [appointments]);

  const normalizedFormPhone = normalizePhone(phoneInput);
  const validFormPhone = isValidBrazilianPhone(normalizedFormPhone);
  const matchedCustomer = validFormPhone
    ? customersMap.get(normalizedFormPhone)
    : undefined;
  const matchedPreviousCuts = validFormPhone
    ? cutsCountByPhone.get(normalizedFormPhone) ?? 0
    : 0;

  async function quickRegisterCustomer(phone: string, name: string) {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/customers", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ phone, name }),
      });
      if (res.ok) loadData();
    } catch {
      // ignore
    }
  }

  function computeDefaultEndTime(startHHMM: string, svcIds: string[]): string {
    if (!/^\d{2}:\d{2}$/.test(startHHMM)) return "";
    const chosen = services.filter((s) => svcIds.includes(s.id));
    const dur =
      chosen.length > 0
        ? chosen.reduce((sum, s) => sum + (s.durationMinutes || 30), 0)
        : 30;
    return minutesToTime(timeToMinutes(startHHMM) + dur);
  }

  function toggleSelectedService(id: string) {
    setSelectedServiceIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      // Só recalcula endTime se ainda não houver um horário customizado vazio
      if (startTime && !endTime && next.length > 0) {
        setEndTime(computeDefaultEndTime(startTime, next));
      }
      return next;
    });
  }

  const selectedServicesSummary = useMemo(() => {
    const chosen = services.filter((s) => selectedServiceIds.includes(s.id));
    return {
      count: chosen.length,
      totalPriceCents: chosen.reduce((sum, s) => sum + (s.priceCents || 0), 0),
      totalDurationMinutes: chosen.reduce(
        (sum, s) => sum + (s.durationMinutes || 30),
        0
      ),
    };
  }, [services, selectedServiceIds]);

  function applyParsedMessage(text: string) {
    if (!text.trim()) {
      setParseFeedback(null);
      return;
    }

    const parsed = parseWhatsAppBookingMessage(text);

    if (parsed.phone) {
      setPhoneInput(formatPhoneInput(parsed.phone));
      const known = customersMap.get(parsed.phone);
      if (known && !parsed.customerName) {
        setCustomerName(known.name);
      }
    }
    if (parsed.customerName) setCustomerName(parsed.customerName);
    if (parsed.date) setDate(parsed.date);
    if (parsed.notes) setNotes(parsed.notes);

    let matchedIds = selectedServiceIds;
    if (parsed.serviceName && services.length > 0) {
      const target = normalizeMatch(parsed.serviceName);
      const found = services.find(
        (s) =>
          normalizeMatch(s.name) === target ||
          normalizeMatch(s.name).includes(target) ||
          target.includes(normalizeMatch(s.name))
      );
      if (found) {
        matchedIds = [found.id];
        setSelectedServiceIds([found.id]);
      }
    }

    if (parsed.startTime) {
      setStartTime(parsed.startTime);
      setEndTime(computeDefaultEndTime(parsed.startTime, matchedIds));
    }

    if (parsed.barberName && barbers.length > 0) {
      const target = normalizeMatch(parsed.barberName);
      const found = barbers.find(
        (b) =>
          normalizeMatch(b.name) === target ||
          normalizeMatch(b.name).includes(target)
      );
      if (found) setBarberId(found.id);
    }

    if (parsed.matched) {
      setParseFeedback({
        type: "success",
        text: "Mensagem reconhecida! Confira os dados preenchidos abaixo e salve para bloquear o horário no site.",
      });
    } else {
      setParseFeedback({
        type: "error",
        text:
          parsed.error ||
          "O padrão da mensagem não bate com o formato do site. Faça o cadastro do horário manualmente abaixo.",
      });
    }
  }

  async function handlePasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      setRawWhatsappText(text);
      applyParsedMessage(text);
    } catch {
      setParseFeedback({
        type: "error",
        text: "Não foi possível ler a área de transferência automaticamente. Cole o texto no campo acima.",
      });
    }
  }

  function openNewBookingModal() {
    setRawWhatsappText("");
    setParseFeedback(null);
    setCustomerName("");
    setPhoneInput("");
    setDate(getFortalezaNow().dateStr);
    setStartTime("");
    setEndTime("");
    setSelectedModalSlots([]);
    setNotes("");
    setFormError("");
    if (services.length > 0) setSelectedServiceIds([services[0].id]);
    else setSelectedServiceIds([]);
    if (barbers.length > 0) setBarberId(barbers[0].id);
    setCreateOpen(true);
  }

  function openBookingAtSlot(
    slotDate: string,
    slotTime: string,
    preferredBarberId?: string
  ) {
    setRawWhatsappText("");
    setParseFeedback(null);
    setCustomerName("");
    setPhoneInput("");
    setDate(slotDate);
    const defaultServiceIds = services.length > 0 ? [services[0].id] : [];
    setSelectedServiceIds(defaultServiceIds);
    setStartTime(slotTime);
    setEndTime(computeDefaultEndTime(slotTime, defaultServiceIds));
    setSelectedModalSlots([slotTime]);
    setNotes("");
    setFormError("");
    if (preferredBarberId) {
      setBarberId(preferredBarberId);
    } else if (barbers.length > 0) {
      setBarberId(barbers[0].id);
    }
    setCreateOpen(true);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/appointments", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          phone: phoneInput,
          serviceId: selectedServiceIds[0] || "geral",
          serviceIds: selectedServiceIds,
          barberId: barberId || "geral",
          date,
          startTime,
          endTime: endTime || undefined,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao cadastrar agendamento.");
      }

      // Se o cliente ainda não estiver na base e a opção de cadastrar estiver marcada, salva automaticamente
      if (!matchedCustomer && saveNewCustomer && validFormPhone && customerName.trim().length >= 2) {
        await fetch("/api/admin/customers", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({
            phone: normalizedFormPhone,
            name: customerName.trim(),
          }),
        }).catch(() => {});
      }

      setCreateOpen(false);
      if (data.appointment) {
        setLastCreatedBooking(data.appointment as AppointmentRecord);
      }
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao salvar agendamento."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(appt: AppointmentRecord) {
    const nextStatus = appt.status === "confirmed" ? "cancelled" : "confirmed";
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/appointments/${appt.id}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) loadData();
    } catch {
      // ignore
    }
  }

  function parseTipInputCents(raw: string): number {
    const cleaned = raw.replace(/[^\d.,]/g, "").replace(",", ".");
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 100);
  }

  function handleTogglePaid(appt: AppointmentRecord) {
    // Abre modal para marcar pago, trocar forma de pagamento, informar gorjeta/desconto ou desmarcar pago
    setPayTipInput(
      appt.tipCents && appt.tipCents > 0
        ? (appt.tipCents / 100).toFixed(2).replace(".", ",")
        : ""
    );
    setPayDiscountInput(
      appt.discountCents && appt.discountCents > 0
        ? (appt.discountCents / 100).toFixed(2).replace(".", ",")
        : ""
    );
    setPayModalTarget(appt);
  }

  async function handleUnmarkPaid(appt: AppointmentRecord) {
    setSavingPayment(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/appointments/${appt.id}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ paid: false }),
      });
      if (res.ok) {
        const data = await res.json();
        setAppointments((prev) =>
          prev.map((a) => (a.id === appt.id ? data.appointment : a))
        );
        setPayModalTarget(null);
      }
    } finally {
      setSavingPayment(false);
    }
  }

  async function confirmMarkAsPaid(
    appt: AppointmentRecord,
    method?: PaymentMethodConfig
  ) {
    setSavingPayment(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/appointments/${appt.id}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          paid: true,
          paymentMethodId: method?.id ?? "",
          paymentMethodName: method?.name ?? "",
          feePercent: method?.feePercent ?? 0,
          tipCents: parseTipInputCents(payTipInput),
          discountCents: parseTipInputCents(payDiscountInput),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAppointments((prev) =>
          prev.map((a) => (a.id === appt.id ? data.appointment : a))
        );
        setPayModalTarget(null);
      }
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleDelete(appt: AppointmentRecord) {
    if (!confirm(`Excluir o agendamento de ${appt.customerName}?`)) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/appointments/${appt.id}`, {
        method: "DELETE",
        headers,
      });
      if (res.ok) loadData();
    } catch {
      // ignore
    }
  }

  function openRescheduleModal(appt: AppointmentRecord) {
    setRescheduleTarget(appt);
    setRescheduleDate(appt.date);
    setRescheduleTime(appt.startTime);
    setRescheduleDuration(appt.durationMinutes || 30);
    setRescheduleServiceIds(
      appt.serviceIds && appt.serviceIds.length > 0
        ? appt.serviceIds
        : appt.serviceId
          ? appt.serviceId.split("+").filter(Boolean)
          : []
    );
  }

  async function handleSaveReschedule(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/appointments/${rescheduleTarget.id}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          date: rescheduleDate,
          startTime: rescheduleTime,
          durationMinutes: rescheduleDuration,
          ...(rescheduleServiceIds.length > 0
            ? { serviceIds: rescheduleServiceIds }
            : {}),
          status: "confirmed",
        }),
      });
      if (res.ok) {
        setRescheduleTarget(null);
        loadData();
      }
    } catch {
      // ignore
    }
  }

  // Detecta se existe um horário seguido do mesmo cliente no mesmo dia (sugestão opcional para unir/estender)
  const consecutiveNextById = useMemo(() => {
    const map = new Map<string, AppointmentRecord>();
    const confirmed = appointments.filter((a) => a.status === "confirmed");

    for (const a of confirmed) {
      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);

      const nextCandidates = confirmed
        .filter((b) => {
          if (b.id === a.id || b.date !== a.date) return false;
          const samePhone = a.phone && b.phone && a.phone === b.phone;
          const sameName =
            normalizeMatch(a.customerName) === normalizeMatch(b.customerName);
          if (!samePhone && !sameName) return false;

          const bStart = timeToMinutes(b.startTime);
          // Horário seguido: começa após a.startTime e até 30 min depois de a.endTime
          return bStart >= aStart && bStart <= aEnd + 30 && (bStart > aStart || b.id > a.id);
        })
        .sort((x, y) => timeToMinutes(x.startTime) - timeToMinutes(y.startTime));

      if (nextCandidates.length > 0) {
        map.set(a.id, nextCandidates[0]);
      }
    }

    return map;
  }, [appointments]);

  async function handleMergeConsecutive(
    first: AppointmentRecord,
    second: AppointmentRecord
  ) {
    const startMin = timeToMinutes(first.startTime);
    const secondEndMin = timeToMinutes(second.endTime);
    const mergedEndMin = Math.max(
      secondEndMin,
      timeToMinutes(first.endTime) + second.durationMinutes
    );
    const newDuration = Math.min(480, Math.max(15, mergedEndMin - startMin));
    const newEndTime = minutesToTime(startMin + newDuration);

    const ok = confirm(
      `Estender o horário de ${first.customerName} (${first.startTime} → ${newEndTime}, ${newDuration} min) e remover o agendamento seguido das ${second.startTime}?`
    );
    if (!ok) return;

    setMergingId(first.id);
    try {
      const headers = await getAuthHeaders();
      const patchRes = await fetch(`/api/admin/appointments/${first.id}`, {
        method: "PATCH",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ durationMinutes: newDuration }),
      });
      if (patchRes.ok) {
        await fetch(`/api/admin/appointments/${second.id}`, {
          method: "DELETE",
          headers,
        });
        await loadData();
      }
    } finally {
      setMergingId(null);
    }
  }

  async function loadFreeSlotsForDate(targetDate: string) {
    setFreeSlotsDate(targetDate);
    setLoadingFreeSlots(true);
    setFreeSlotsClosed(false);
    setCopiedFreeSlots(false);
    try {
      const svcId = services[0]?.id ?? "geral";
      const bId = barbers[0]?.id ?? "geral";
      const params = new URLSearchParams({
        date: targetDate,
        serviceId: svcId,
        barberId: bId,
      });
      const res = await fetch(`/api/availability?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setFreeSlotsClosed(Boolean(data.closed));
        const slotsArr: TimeSlotOption[] = Array.isArray(data.slots)
          ? data.slots
          : [];
        setFreeSlotsList(
          slotsArr.filter((s) => s.available).map((s) => s.time)
        );
      } else {
        setFreeSlotsList([]);
      }
    } catch {
      setFreeSlotsList([]);
    } finally {
      setLoadingFreeSlots(false);
    }
  }

  function openFreeSlotsModal() {
    const initial = getFortalezaNow().dateStr;
    setFreeSlotsOpen(true);
    loadFreeSlotsForDate(initial);
  }

  const freeSlotsMessage = useMemo(() => {
    if (!freeSlotsDate) return "";
    if (freeSlotsClosed) {
      return `Olá! Na data *${formatDateBR(freeSlotsDate)}* a Lorak Barbearia estará fechada. 💈`;
    }
    if (freeSlotsList.length === 0) {
      return `Olá! Para *${formatDateBR(freeSlotsDate)}* já estamos com a agenda lotada na Lorak Barbearia. 💈`;
    }
    return [
      "*Horários disponíveis — Lorak Barbearia* 💈",
      `📅 ${formatDateBR(freeSlotsDate)}`,
      "",
      `⏰ ${freeSlotsList.join(" • ")}`,
      "",
      "Escolha e solicite o seu aqui:",
      "https://lorak-barbearia.vercel.app/agendar",
    ].join("\n");
  }, [freeSlotsDate, freeSlotsClosed, freeSlotsList]);

  async function handleCopyFreeSlots() {
    if (!freeSlotsMessage) return;
    try {
      await navigator.clipboard.writeText(freeSlotsMessage);
      setCopiedFreeSlots(true);
      setTimeout(() => setCopiedFreeSlots(false), 2200);
    } catch {
      // ignore
    }
  }

  const upcomingQuickDates = useMemo(() => getUpcomingOpenDates(7), []);

  const todayStr = getFortalezaNow().dateStr;

  useEffect(() => {
    if (!calendarDate) {
      setCalendarDate(getFortalezaNow().dateStr);
    }
    const updateNow = () => setNowMinutes(getFortalezaNow().minutesNow);
    updateNow();
    const timer = setInterval(updateNow, 60_000);
    return () => clearInterval(timer);
  }, [calendarDate]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    const applySaved = (
      savedViewMode?: unknown,
      savedFilters?: Record<string, unknown> | null
    ) => {
      if (savedViewMode === "calendar" || savedViewMode === "list") {
        setViewMode(savedViewMode);
      }
      if (savedFilters && typeof savedFilters === "object") {
        if (
          savedFilters.filter === "upcoming" ||
          savedFilters.filter === "today" ||
          savedFilters.filter === "all" ||
          savedFilters.filter === "date"
        ) {
          setFilter(savedFilters.filter);
        }
        if (typeof savedFilters.pickedDate === "string") {
          setPickedDate(savedFilters.pickedDate);
        }
        if (
          savedFilters.paidFilter === "all" ||
          savedFilters.paidFilter === "paid" ||
          savedFilters.paidFilter === "unpaid"
        ) {
          setPaidFilter(savedFilters.paidFilter);
        }
        if (
          savedFilters.originFilter === "all" ||
          savedFilters.originFilter === "scheduled" ||
          savedFilters.originFilter === "walkin"
        ) {
          setOriginFilter(savedFilters.originFilter);
        }
        if (typeof savedFilters.paymentMethodFilter === "string") {
          setPaymentMethodFilter(savedFilters.paymentMethodFilter);
        }
        if (typeof savedFilters.barberFilter === "string") {
          setBarberFilter(savedFilters.barberFilter);
        }
      }
    };

    try {
      const raw = localStorage.getItem("lorak_agenda_filters");
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        applySaved(parsed.viewMode, parsed);
      }
    } catch {
      // ignore
    }

    getAuthHeaders()
      .then((headers) =>
        fetch("/api/admin/preferences", { headers, cache: "no-store" })
      )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const prefs = data?.preferences;
        if (prefs && typeof prefs === "object") {
          applySaved(prefs.agendaViewMode, prefs.agendaFilters);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) filtersHydratedRef.current = true;
      });

    return () => {
      cancelled = true;
    };
  }, [getAuthHeaders]);

  useEffect(() => {
    if (!filtersHydratedRef.current || typeof window === "undefined") return;
    const agendaFilters = {
      filter,
      pickedDate,
      paidFilter,
      originFilter,
      paymentMethodFilter,
      barberFilter,
    };
    try {
      localStorage.setItem(
        "lorak_agenda_filters",
        JSON.stringify({ ...agendaFilters, viewMode })
      );
    } catch {
      // ignore
    }
    const timer = setTimeout(() => {
      getAuthHeaders()
        .then((headers) =>
          fetch("/api/admin/preferences", {
            method: "PUT",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({
              agendaViewMode: viewMode,
              agendaFilters,
            }),
          })
        )
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [
    getAuthHeaders,
    viewMode,
    filter,
    pickedDate,
    paidFilter,
    originFilter,
    paymentMethodFilter,
    barberFilter,
  ]);

  function handleResetDefaultFilters() {
    setFilter("all");
    setPickedDate("");
    setSearchQuery("");
    setPaymentMethodFilter("all");
    setPaidFilter("unpaid");
    setOriginFilter("all");
    setBarberFilter("all");
  }

  const isDefaultFilters =
    filter === "all" &&
    pickedDate === "" &&
    searchQuery.trim() === "" &&
    paymentMethodFilter === "all" &&
    paidFilter === "unpaid" &&
    originFilter === "all" &&
    barberFilter === "all";

  const filtered = useMemo(() => {
    let base = appointments;
    if (filter === "today") {
      base = base.filter((a) => a.date === todayStr);
    } else if (filter === "date" && pickedDate) {
      base = base.filter((a) => a.date === pickedDate);
    } else if (filter === "upcoming") {
      base = base.filter(
        (a) => a.status === "confirmed" && a.date >= todayStr
      );
    }

    if (paidFilter === "paid") {
      base = base.filter((a) => Boolean(a.paid));
    } else if (paidFilter === "unpaid") {
      base = base.filter(
        (a) => !a.paid && a.status !== "cancelled" && a.status !== "rejected"
      );
    }

    if (originFilter === "scheduled") {
      base = base.filter((a) => a.origin !== "walkin");
    } else if (originFilter === "walkin") {
      base = base.filter((a) => a.origin === "walkin");
    }

    if (paymentMethodFilter !== "all") {
      if (paymentMethodFilter === "none") {
        base = base.filter(
          (a) => Boolean(a.paid) && !a.paymentMethodName?.trim()
        );
      } else {
        base = base.filter(
          (a) =>
            Boolean(a.paid) &&
            (a.paymentMethodName ?? "").trim().toLowerCase() ===
              paymentMethodFilter.toLowerCase()
        );
      }
    }

    if (barberFilter !== "all") {
      base = base.filter((a) => a.barberId === barberFilter);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const qDigits = q.replace(/\D/g, "");
      base = base.filter(
        (a) =>
          a.customerName.toLowerCase().includes(q) ||
          (qDigits.length > 0 && a.phone.includes(qDigits))
      );
    }

    return base;
  }, [
    appointments,
    filter,
    pickedDate,
    todayStr,
    paidFilter,
    originFilter,
    paymentMethodFilter,
    barberFilter,
    searchQuery,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    filter,
    pickedDate,
    paidFilter,
    originFilter,
    paymentMethodFilter,
    barberFilter,
    searchQuery,
    pageSize,
  ]);

  const paginated = useMemo(() => {
    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  return (
    <div className="space-y-4">
      {/* Topo com botão Novo + Ver Calendário/Lista + Horários Livres */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={openNewBookingModal}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-extrabold text-zinc-950 hover:bg-orange-400 active:scale-[0.99] transition cursor-pointer shadow-lg shadow-orange-950/40"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          Novo
        </button>

        <button
          type="button"
          onClick={() =>
            setViewMode((prev) => (prev === "calendar" ? "list" : "calendar"))
          }
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-extrabold transition cursor-pointer ${
            viewMode === "calendar"
              ? "border-orange-500 bg-orange-500/20 text-orange-300"
              : "border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500 hover:text-zinc-950"
          }`}
        >
          {viewMode === "calendar" ? (
            <>
              <List className="w-3.5 h-3.5" />
              Ver Lista
            </>
          ) : (
            <>
              <Calendar className="w-3.5 h-3.5" />
              Ver Calendário
            </>
          )}
        </button>

        <button
          type="button"
          onClick={openFreeSlotsModal}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          Horários Livres
        </button>

        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-semibold text-zinc-300 hover:border-orange-500/50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Banner de confirmação rápida no WhatsApp após cadastrar horário */}
      {lastCreatedBooking && lastCreatedBooking.phone && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/12 p-3.5 flex flex-wrap items-center justify-between gap-3 animate-fade-in-up">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-emerald-200">
              Horário cadastrado e bloqueado no site!
            </p>
            <p className="text-[11px] text-emerald-300/85 truncate">
              {lastCreatedBooking.customerName} •{" "}
              {formatDateBR(lastCreatedBooking.date)} ({lastCreatedBooking.startTime}–
              {lastCreatedBooking.endTime})
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`https://wa.me/55${lastCreatedBooking.phone}?text=${encodeURIComponent(
                renderMessageTemplate(templates.appointmentConfirm, {
                  clientName: lastCreatedBooking.customerName,
                  clientPhone: formatPhoneDisplay(lastCreatedBooking.phone),
                  appointmentDate: formatDateBR(lastCreatedBooking.date),
                  appointmentTime: lastCreatedBooking.startTime,
                  appointmentService: lastCreatedBooking.serviceName,
                  appointmentBarber: lastCreatedBooking.barberName,
                })
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-3.5 py-2 text-xs font-extrabold text-zinc-950 hover:brightness-110 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Confirmar no WhatsApp
            </a>
            <button
              type="button"
              onClick={() => setLastCreatedBooking(null)}
              className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["upcoming", "Próximos"],
            ["today", "Hoje"],
            ["all", `Todos (${appointments.length})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
              filter === val
                ? "bg-orange-500 text-zinc-950 border-orange-500"
                : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
            }`}
          >
            {label}
          </button>
        ))}

        <input
          type="date"
          value={pickedDate}
          onChange={(e) => {
            setPickedDate(e.target.value);
            if (e.target.value) setFilter("date");
          }}
          className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-zinc-200 focus:border-orange-500 focus:outline-none"
        />
      </div>

      {/* Filtros avançados: Busca, Forma de Pagamento, Status Pagamento, Origem */}
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/70 p-3 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar cliente por nome ou telefone..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
          />
          <select
            value={paymentMethodFilter}
            onChange={(e) => setPaymentMethodFilter(e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200"
          >
            <option value="all">Forma de pagamento: Todas</option>
            {paymentMethods.map((pm) => (
              <option key={pm.id} value={pm.name}>
                Pagamento: {pm.name}
              </option>
            ))}
            <option value="none">Pagamento: Sem forma (0%)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["all", "Todos Pgto"],
              ["paid", "Pagos"],
              ["unpaid", "A pagar"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setPaidFilter(val)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                paidFilter === val
                  ? "bg-orange-500 text-zinc-950 border-orange-500"
                  : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}

          <span className="text-zinc-700 mx-0.5">|</span>

          {(
            [
              ["all", "Todas Origens"],
              ["scheduled", "Agendados"],
              ["walkin", "Sem Agendamento"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setOriginFilter(val)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                originFilter === val
                  ? "bg-orange-500 text-zinc-950 border-orange-500"
                  : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}

          {barbers.length > 1 && (
            <select
              value={barberFilter}
              onChange={(e) => setBarberFilter(e.target.value)}
              className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] text-zinc-300"
            >
              <option value="all">Barbeiro: Todos</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}

          {!isDefaultFilters && (
            <button
              type="button"
              onClick={handleResetDefaultFilters}
              className="ml-auto text-[11px] font-bold text-orange-400 hover:text-orange-300 cursor-pointer"
            >
              Restaurar padrão ({filtered.length})
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-zinc-400">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
          Carregando agenda...
        </div>
      ) : viewMode === "calendar" ? (
        <AgendaCalendarView
          appointments={appointments}
          barbers={barbers}
          selectedDate={calendarDate || todayStr}
          onChangeDate={setCalendarDate}
          selectedBarberId={barberFilter}
          onChangeBarberId={setBarberFilter}
          onClickEmptySlot={openBookingAtSlot}
          onClickAppointment={openRescheduleModal}
          onClickPayment={handleTogglePaid}
        />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400 space-y-2">
          <p className="text-sm text-zinc-200 font-semibold">
            Nenhum horário cadastrado neste filtro
          </p>
          <p>
            Toque em <strong>Cadastrar Horário</strong> acima para colar uma mensagem do WhatsApp ou lançar manualmente.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {paginated.map((appt) => {
            const isConfirmed = appt.status === "confirmed";
            const isPastAppointment =
              appt.date < todayStr ||
              (appt.date === todayStr &&
                nowMinutes !== null &&
                timeToMinutes(appt.endTime || appt.startTime) <= nowMinutes);
            const isPastAndPaid =
              isConfirmed && Boolean(appt.paid) && isPastAppointment;
            const showFullActions =
              !isPastAndPaid || expandedPastId === appt.id;
            const waDigits = appt.phone.replace(/\D/g, "");
            const waUrl = `https://wa.me/55${waDigits}?text=${encodeURIComponent(
              renderMessageTemplate(templates.appointmentConfirm, {
                clientName: customersMap.get(appt.phone)?.name || appt.customerName,
                clientPhone: formatPhoneDisplay(appt.phone),
                clientCuts: cutsCountByPhone.get(appt.phone) ?? 1,
                appointmentService: appt.serviceName,
                appointmentDate: formatDateBR(appt.date),
                appointmentTime: appt.startTime,
                appointmentBarber: appt.barberName,
              })
            )}`;

            return (
              <div
                key={appt.id}
                onClick={
                  isPastAndPaid
                    ? () =>
                        setExpandedPastId((curr) =>
                          curr === appt.id ? null : appt.id
                        )
                    : undefined
                }
                className={`rounded-2xl border bg-zinc-950 p-4 space-y-3 transition ${
                  isPastAndPaid ? "cursor-pointer" : ""
                } ${
                  isConfirmed
                    ? "border-zinc-800/80 hover:border-zinc-700"
                    : "border-zinc-800/60 opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border ${
                          isConfirmed
                            ? "bg-zinc-900 text-zinc-300 border-zinc-800"
                            : "bg-zinc-900 text-rose-400 border-zinc-800"
                        }`}
                      >
                        {isConfirmed ? "Confirmado" : "Cancelado"}
                      </span>
                      {appt.origin === "walkin" && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-zinc-900 text-zinc-400 border border-zinc-800">
                          Avulso
                        </span>
                      )}
                      {isConfirmed && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase border ${
                            appt.paid
                              ? "bg-zinc-900 text-emerald-400 border-zinc-800"
                              : "bg-zinc-900 text-zinc-400 border-zinc-800"
                          }`}
                        >
                          <DollarSign className="w-3 h-3" />
                          {appt.paid
                            ? appt.paymentMethodName
                              ? `Pago • ${appt.paymentMethodName}${
                                  (appt.feePercent ?? 0) > 0
                                    ? ` (-${String(appt.feePercent).replace(".", ",")}%)`
                                    : ""
                                }`
                              : "Pago"
                            : "A pagar"}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">
                      {appt.customerName}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      {appt.serviceName} • {appt.barberName}
                    </p>
                  </div>
                  {appt.priceCents > 0 && (
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold text-orange-400 block">
                        {formatPriceBRL(appt.priceCents)}
                      </span>
                      {appt.paid && (appt.tipCents ?? 0) > 0 && (
                        <span className="text-[10px] font-bold text-emerald-400 block">
                          + {formatPriceBRL(appt.tipCents ?? 0)} gorjeta
                        </span>
                      )}
                      {appt.paid && (appt.discountCents ?? 0) > 0 && (
                        <span className="text-[10px] font-bold text-amber-400 block">
                          - {formatPriceBRL(appt.discountCents ?? 0)} desc.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 px-3 py-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-orange-500" />
                    {formatDateBR(appt.date)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <Clock className="w-3.5 h-3.5 text-orange-500" />
                    {appt.startTime} - {appt.endTime} ({appt.durationMinutes}m)
                  </span>
                  {appt.phone && (
                    <span className="inline-flex items-center gap-1.5 text-zinc-400">
                      <User className="w-3.5 h-3.5 text-orange-500" />
                      {formatPhoneDisplay(appt.phone)}
                    </span>
                  )}
                </div>

                {appt.notes && (
                  <p className="text-xs text-zinc-400 italic">
                    Obs: {appt.notes}
                  </p>
                )}

                {/* Botão opcional quando o mesmo cliente tem 2 horários seguidos no mesmo dia */}
                {(() => {
                  const nextAppt = consecutiveNextById.get(appt.id);
                  if (!nextAppt) return null;
                  const startMin = timeToMinutes(appt.startTime);
                  const mergedEnd = minutesToTime(
                    Math.max(
                      timeToMinutes(nextAppt.endTime),
                      timeToMinutes(appt.endTime) + nextAppt.durationMinutes
                    )
                  );
                  return (
                    <div className="rounded-xl border border-orange-500/35 bg-orange-500/10 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-fade-in-up">
                      <p className="text-[11px] text-orange-200">
                        Horário seguido detectado para{" "}
                        <strong>{appt.customerName}</strong> ({nextAppt.startTime} – {nextAppt.endTime}).
                      </p>
                      <button
                        type="button"
                        disabled={mergingId === appt.id}
                        onClick={() => handleMergeConsecutive(appt, nextAppt)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3 py-1.5 text-[11px] font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        <GitMerge className="w-3.5 h-3.5" />
                        {mergingId === appt.id
                          ? "Unindo..."
                          : `Estender até ${mergedEnd} e remover ${nextAppt.startTime}`}
                      </button>
                    </div>
                  );
                })()}

                {isPastAndPaid && !showFullActions ? (
                  <div className="flex items-center justify-between pt-0.5 text-[11px] text-zinc-500">
                    <span>Atendimento concluído e pago</span>
                    <span className="text-zinc-400 font-medium">
                      Toque para ver ações
                    </span>
                  </div>
                ) : (
                  <div
                    className="flex flex-wrap items-center gap-2 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isConfirmed && (
                      <button
                        type="button"
                        onClick={() => handleTogglePaid(appt)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                          appt.paid
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                            : "border-emerald-500/50 bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                        }`}
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        {appt.paid ? "Editar Pgto ✓" : "Marcar Pago"}
                      </button>
                    )}
                    {appt.phone && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Confirmar no WhatsApp
                      </a>
                    )}
                    {!customersMap.has(appt.phone) && (
                      <button
                        type="button"
                        onClick={() =>
                          quickRegisterCustomer(appt.phone, appt.customerName)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-2.5 py-1.5 text-xs font-semibold text-orange-300 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Salvar cliente
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleTarget(appt);
                        setRescheduleDate(appt.date);
                        setRescheduleTime(appt.startTime);
                        setRescheduleDuration(appt.durationMinutes || 30);
                        const initialIds =
                          Array.isArray(appt.serviceIds) && appt.serviceIds.length > 0
                            ? appt.serviceIds
                            : appt.serviceId
                              ? appt.serviceId.split("+").filter(Boolean)
                              : [];
                        const validIds = initialIds.filter((sid) =>
                          services.some((s) => s.id === sid)
                        );
                        setRescheduleServiceIds(validIds);
                      }}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:border-orange-500/50 cursor-pointer"
                    >
                      Remarcar / Tempo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(appt)}
                      className="rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:border-amber-500/50 cursor-pointer"
                    >
                      {isConfirmed ? "Cancelar" : "Reativar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(appt)}
                      className="ml-auto p-1.5 rounded-lg text-zinc-500 hover:text-red-400 cursor-pointer"
                      aria-label="Excluir"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          </div>

          <PaginationBar
            totalItems={filtered.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {/* MODAL: CADASTRAR HORÁRIO (PARSER WHATSAPP + MANUAL) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xl uppercase tracking-wide text-white">
                  Cadastrar Horário
                </h3>
                <p className="text-xs text-zinc-400">
                  Cole a mensagem do cliente do WhatsApp ou preencha na mão.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-8 h-8 rounded-lg border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Seletor no topo: Com Agendamento vs Sem Agendamento */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
              <button
                type="button"
                className="py-2 rounded-lg text-xs font-extrabold bg-orange-500 text-zinc-950 cursor-pointer"
              >
                Com Agendamento
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateOpen(false);
                  openWalkInModal();
                }}
                className="py-2 rounded-lg text-xs font-bold text-zinc-400 hover:text-violet-300 transition cursor-pointer"
              >
                Sem Agendamento
              </button>
            </div>

            {/* Bloco Parser WhatsApp */}
            <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-orange-400">
                  Leitor de Mensagem do WhatsApp
                </span>
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/20 border border-orange-500/40 px-2.5 py-1 text-[11px] font-bold text-orange-200 hover:bg-orange-500 hover:text-zinc-950 transition cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Colar e Ler
                </button>
              </div>

              <textarea
                rows={4}
                value={rawWhatsappText}
                onChange={(e) => setRawWhatsappText(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData("text");
                  if (pasted) {
                    setTimeout(() => applyParsedMessage(pasted), 30);
                  }
                }}
                placeholder="Cole aqui a mensagem enviada pelo cliente no WhatsApp..."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 p-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
              />

              <button
                type="button"
                onClick={() => applyParsedMessage(rawWhatsappText)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-xs font-semibold text-zinc-200 hover:border-orange-500/60 cursor-pointer"
              >
                Interpretar mensagem colada
              </button>

              {parseFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg p-2.5 text-xs border ${
                    parseFeedback.type === "success"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/10 border-amber-500/40 text-amber-200"
                  }`}
                >
                  {parseFeedback.type === "success" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{parseFeedback.text}</span>
                </div>
              )}
            </div>

            {/* Formulário (preenchido pelo parser ou na mão) */}
            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Cliente *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nome do cliente"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Telefone com DDD *</label>
                  <input
                    type="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => {
                      const formatted = formatPhoneInput(e.target.value);
                      setPhoneInput(formatted);
                      const norm = normalizePhone(formatted);
                      const known = customersMap.get(norm);
                      if (known && !customerName.trim()) {
                        setCustomerName(known.name);
                      }
                    }}
                    placeholder="(85) 99999-9999"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Detecção automática de cliente recorrente ou novo cliente */}
              {validFormPhone && (
                matchedCustomer ? (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 flex items-center justify-between gap-2 animate-fade-in-up">
                    <span className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 shrink-0" />
                      <span>
                        Cliente cadastrado: <strong>{matchedCustomer.name}</strong> ({matchedPreviousCuts} {matchedPreviousCuts === 1 ? "corte" : "cortes"})
                      </span>
                    </span>
                    {customerName.trim() !== matchedCustomer.name && (
                      <button
                        type="button"
                        onClick={() => setCustomerName(matchedCustomer.name)}
                        className="underline font-bold cursor-pointer shrink-0"
                      >
                        Usar nome
                      </button>
                    )}
                  </div>
                ) : (
                  <label className="rounded-xl border border-orange-500/35 bg-orange-500/10 px-3 py-2.5 text-xs text-orange-200 flex items-start gap-2.5 cursor-pointer animate-fade-in-up">
                    <input
                      type="checkbox"
                      checked={saveNewCustomer}
                      onChange={(e) => setSaveNewCustomer(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-orange-300 block">
                        Novo número detectado!
                      </strong>
                      Cadastrar este cliente na base para lembrar o nome e contar no ranking de fidelidade.
                    </span>
                  </label>
                )
              )}

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Data *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setStartTime("");
                      setEndTime("");
                      setSelectedModalSlots([]);
                    }}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-orange-500 focus:outline-none"
                  />
                </div>

                {/* Seleção múltipla de horários disponíveis (bloqueia todos no site) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-zinc-300">
                      Selecione 1 ou mais horários disponíveis *
                    </label>
                    {loadingModalSlots && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
                    )}
                  </div>

                  {modalDayClosed || (!loadingModalSlots && modalSlots.length === 0) ? (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2.5 text-xs">
                      <p className="text-amber-200 font-semibold">
                        {modalDayClosed
                          ? "Dia sem horário fixo na barbearia (fechado/extra)."
                          : "Sem horários livres na grade padrão desta data."}{" "}
                        Você pode cadastrar um horário manual / serviço extra abaixo:
                      </p>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-zinc-300 shrink-0">
                          Horário de início:
                        </label>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSelectedModalSlots([]);
                            setStartTime(val);
                            if (val) {
                              const dur =
                                selectedServicesSummary.totalDurationMinutes > 0
                                  ? selectedServicesSummary.totalDurationMinutes
                                  : 30;
                              setEndTime(minutesToTime(timeToMinutes(val) + dur));
                            }
                          }}
                          className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-bold text-white"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1.5 rounded-xl border border-zinc-800/80 bg-zinc-900/50">
                        {modalSlots.map((slot) => {
                          const active =
                            selectedModalSlots.includes(slot) ||
                            (selectedModalSlots.length === 0 && startTime === slot);
                          return (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => handleToggleModalSlot(slot)}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                active
                                  ? "bg-orange-500 text-zinc-950 border-orange-500"
                                  : "bg-zinc-950 text-zinc-200 border-zinc-800 hover:border-orange-500/50"
                              }`}
                            >
                              {slot}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                        <span>Ou horário manual (encaixe / extra):</span>
                        <input
                          type="time"
                          value={startTime}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSelectedModalSlots([]);
                            setStartTime(val);
                            if (val) {
                              const dur =
                                selectedServicesSummary.totalDurationMinutes > 0
                                  ? selectedServicesSummary.totalDurationMinutes
                                  : 30;
                              setEndTime(minutesToTime(timeToMinutes(val) + dur));
                            }
                          }}
                          className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-white"
                        />
                      </div>
                    </div>
                  )}

                  {startTime && endTime && (
                    <p className="text-[11px] text-emerald-400 font-semibold">
                      Bloqueio no site: {startTime} até {endTime}
                      {selectedModalSlots.length > 1
                        ? ` (${selectedModalSlots.length} horários selecionados)`
                        : ""}
                    </p>
                  )}
                </div>

                {startTime && (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-zinc-400">Tempo:</span>
                      {[
                        { label: "30m", min: 30 },
                        { label: "45m", min: 45 },
                        { label: "1h", min: 60 },
                        { label: "1h30", min: 90 },
                        { label: "2h", min: 120 },
                      ].map((opt) => {
                        const targetEnd = minutesToTime(
                          timeToMinutes(startTime) + opt.min
                        );
                        const active = endTime === targetEnd;
                        return (
                          <button
                            key={opt.min}
                            type="button"
                            onClick={() => setEndTime(targetEnd)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              active
                                ? "bg-orange-500 text-zinc-950 border-orange-500"
                                : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-orange-500/50"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          const base = endTime
                            ? timeToMinutes(endTime)
                            : timeToMinutes(startTime) + 30;
                          setEndTime(minutesToTime(base + 30));
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold border border-orange-500/40 bg-orange-500/15 text-orange-300 cursor-pointer"
                      >
                        +30m
                      </button>
                    </div>
                    {endTime && timeToMinutes(endTime) > timeToMinutes(startTime) && (
                      <p className="text-[11px] text-orange-300">
                        Bloqueia de <strong>{startTime}</strong> até{" "}
                        <strong>{endTime}</strong> (
                        {timeToMinutes(endTime) - timeToMinutes(startTime)} min)
                        {selectedServicesSummary.count > 0 && (
                          <>
                            {" "}• Total:{" "}
                            <strong>
                              {formatPriceBRL(selectedServicesSummary.totalPriceCents)}
                            </strong>
                          </>
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {services.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-zinc-300">
                      Serviços (selecione 1 ou mais)
                    </label>
                    {selectedServicesSummary.count > 0 && (
                      <span className="text-xs font-bold text-orange-400">
                        {selectedServicesSummary.count}{" "}
                        {selectedServicesSummary.count === 1
                          ? "serviço"
                          : "serviços"}{" "}
                        • {formatPriceBRL(selectedServicesSummary.totalPriceCents)}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {services.map((s) => {
                      const checked = selectedServiceIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSelectedService(s.id)}
                          className={`text-left rounded-xl border p-2.5 transition cursor-pointer flex items-center justify-between gap-2 ${
                            checked
                              ? "border-orange-500 bg-orange-500/15"
                              : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {checked ? "✓ " : ""}
                              {s.name}
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {s.durationMinutes}m •{" "}
                              <span className="text-orange-400 font-semibold">
                                {formatPriceBRL(s.priceCents)}
                              </span>
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {barbers.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Profissional</label>
                  <select
                    value={barberId}
                    onChange={(e) => setBarberId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                  >
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Observação</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-orange-500 focus:outline-none"
                />
              </div>

              {formError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Salvando..." : "Salvar e Bloquear Horário no Site"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL HORÁRIOS LIVRES (COPIAR E ENVIAR NO WHATSAPP) */}
      {freeSlotsOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg uppercase text-white">
                  Horários Disponíveis
                </h3>
                <p className="text-xs text-zinc-400">
                  Veja os horários sem agendamento e copie para enviar no WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFreeSlotsOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Atalhos de datas + date picker */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {upcomingQuickDates.map((d) => {
                const active = freeSlotsDate === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => loadFreeSlotsForDate(d.date)}
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                      active
                        ? "bg-orange-500 text-zinc-950 border-orange-500"
                        : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    {d.isToday ? "Hoje" : `${d.weekdayShort} ${d.dayNumber}/${d.date.slice(5, 7)}`}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-zinc-400 shrink-0">Outra data:</label>
              <input
                type="date"
                value={freeSlotsDate}
                onChange={(e) => {
                  if (e.target.value) loadFreeSlotsForDate(e.target.value);
                }}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white"
              />
            </div>

            {/* Grade de horários livres */}
            {loadingFreeSlots ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-zinc-400">
                <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                Verificando horários livres...
              </div>
            ) : freeSlotsClosed ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-center text-xs text-zinc-400">
                Barbearia fechada nesta data.
              </div>
            ) : freeSlotsList.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-center text-xs text-amber-300">
                Nenhum horário livre restante nesta data (agenda lotada).
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {freeSlotsList.map((time) => (
                    <span
                      key={time}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300"
                    >
                      {time}
                    </span>
                  ))}
                </div>

                <pre className="text-[11px] text-zinc-300 whitespace-pre-wrap font-sans bg-zinc-900/80 rounded-xl p-3 border border-zinc-800 leading-relaxed">
                  {freeSlotsMessage}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={loadingFreeSlots || !freeSlotsMessage}
                onClick={handleCopyFreeSlots}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 px-4 text-xs font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-50 transition cursor-pointer"
              >
                {copiedFreeSlots ? (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copiar horários
                  </>
                )}
              </button>

              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(freeSlotsMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] py-3 px-4 text-xs font-bold text-zinc-950 hover:brightness-110 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR / MODIFICAR PAGAMENTO */}
      {payModalTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-lg uppercase text-white">
                  {payModalTarget.paid
                    ? "Modificar Pagamento"
                    : "Confirmar Pagamento"}
                </h3>
                <p className="text-xs text-zinc-400">
                  {payModalTarget.customerName} •{" "}
                  <strong className="text-orange-400">
                    {formatPriceBRL(payModalTarget.priceCents)}
                  </strong>
                  {payModalTarget.paid && (
                    <span className="text-emerald-400">
                      {" "}• Atual:{" "}
                      {payModalTarget.paymentMethodName || "Sem forma (0%)"}
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalTarget(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Gorjeta e Desconto (opcionais) */}
            {(() => {
              const tipCents = parseTipInputCents(payTipInput);
              const discountCents = Math.min(
                payModalTarget.priceCents || 0,
                parseTipInputCents(payDiscountInput)
              );
              const totalFinal =
                Math.max(0, (payModalTarget.priceCents || 0) - discountCents) +
                tipCents;
              return (
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-zinc-200">
                        Desconto (opcional)
                      </label>
                      {discountCents > 0 && (
                        <span className="text-[11px] font-bold text-amber-400">
                          -{formatPriceBRL(discountCents)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">
                          R$
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={payDiscountInput}
                          onChange={(e) => setPayDiscountInput(e.target.value)}
                          placeholder="0,00"
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-8 pr-3 py-1.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                      {[5, 10].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            setPayDiscountInput(v.toFixed(2).replace(".", ","))
                          }
                          className="px-2 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[11px] font-bold text-amber-300 hover:bg-amber-500 hover:text-zinc-950 transition cursor-pointer shrink-0"
                        >
                          -R${v}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          const tenPct = Math.round(
                            (payModalTarget.priceCents || 0) * 0.1
                          );
                          setPayDiscountInput(
                            (tenPct / 100).toFixed(2).replace(".", ",")
                          );
                        }}
                        className="px-2 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 text-[11px] font-bold text-amber-300 hover:bg-amber-500 hover:text-zinc-950 transition cursor-pointer shrink-0"
                      >
                        -10%
                      </button>
                      {payDiscountInput && (
                        <button
                          type="button"
                          onClick={() => setPayDiscountInput("")}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-white cursor-pointer"
                          title="Limpar desconto"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-zinc-200">
                        Gorjeta (opcional — soma no lucro)
                      </label>
                      {(tipCents > 0 || discountCents > 0) && (
                        <span className="text-[11px] font-bold text-emerald-400">
                          Total: {formatPriceBRL(totalFinal)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-500">
                          R$
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={payTipInput}
                          onChange={(e) => setPayTipInput(e.target.value)}
                          placeholder="0,00"
                          className="w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-8 pr-3 py-1.5 text-xs font-bold text-white placeholder:text-zinc-600 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      {[5, 10, 20].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            setPayTipInput(v.toFixed(2).replace(".", ","))
                          }
                          className="px-2 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition cursor-pointer shrink-0"
                        >
                          +R${v}
                        </button>
                      ))}
                      {payTipInput && (
                        <button
                          type="button"
                          onClick={() => setPayTipInput("")}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-white cursor-pointer"
                          title="Limpar gorjeta"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Opção rápida sem escolher forma (0% de taxa) */}
            <button
              type="button"
              disabled={savingPayment}
              onClick={() => confirmMarkAsPaid(payModalTarget)}
              className="w-full rounded-xl bg-emerald-500 py-3 px-4 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 transition cursor-pointer"
            >
              {savingPayment
                ? "Salvando..."
                : payModalTarget.paid
                  ? "Pago sem forma / 0% taxa"
                  : "Apenas Marcar como Pago (0% taxa)"}
            </button>

            {paymentMethods.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {payModalTarget.paid
                    ? "Alterar forma de pagamento"
                    : "Ou escolha a forma de pagamento (opcional)"}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {paymentMethods.map((pm) => {
                    const disc = Math.min(
                      payModalTarget.priceCents || 0,
                      parseTipInputCents(payDiscountInput)
                    );
                    const grossWithTip =
                      Math.max(0, (payModalTarget.priceCents || 0) - disc) +
                      parseTipInputCents(payTipInput);
                    const feeCents = Math.round(
                      grossWithTip * (pm.feePercent / 100)
                    );
                    const netCents = Math.max(0, grossWithTip - feeCents);
                    const isCurrent =
                      payModalTarget.paid &&
                      (payModalTarget.paymentMethodId === pm.id ||
                        payModalTarget.paymentMethodName === pm.name);
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        disabled={savingPayment}
                        onClick={() => confirmMarkAsPaid(payModalTarget, pm)}
                        className={`text-left rounded-xl border p-3 transition cursor-pointer space-y-0.5 ${
                          isCurrent
                            ? "border-emerald-500 bg-emerald-500/15"
                            : "border-zinc-800 bg-zinc-900/80 hover:border-orange-500/60"
                        }`}
                      >
                        <p className="text-xs font-bold text-white truncate">
                          {pm.name} {isCurrent && "✓"}
                        </p>
                        <p className="text-[11px] text-orange-400 font-semibold">
                          Taxa: {pm.feePercent.toString().replace(".", ",")}%
                        </p>
                        {payModalTarget.priceCents > 0 && (
                          <p className="text-[10px] text-emerald-400">
                            Líquido: {formatPriceBRL(netCents)}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {payModalTarget.paid && (
              <button
                type="button"
                disabled={savingPayment}
                onClick={() => handleUnmarkPaid(payModalTarget)}
                className="w-full rounded-xl border border-red-500/40 bg-red-500/10 py-2.5 px-4 text-xs font-bold text-red-300 hover:bg-red-500/20 disabled:opacity-50 transition cursor-pointer"
              >
                Desmarcar como Pago (voltar para A pagar)
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL REMARCAR / ALTERAR SERVIÇO E DURAÇÃO */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveReschedule}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
          >
            <div>
              <h3 className="font-display text-lg uppercase text-white">
                Editar Serviço, Horário &amp; Tempo
              </h3>
              <p className="text-xs text-zinc-400">
                {rescheduleTarget.customerName} • Atual:{" "}
                <strong className="text-zinc-200">
                  {rescheduleTarget.serviceName}
                </strong>
              </p>
            </div>

            {services.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="text-zinc-300 font-medium">
                    Serviço(s) realizado(s)
                  </label>
                  {rescheduleServiceIds.length > 0 && (
                    <span className="text-orange-400 font-bold">
                      Total:{" "}
                      {formatPriceBRL(
                        rescheduleServiceIds.reduce((sum, sid) => {
                          const found = services.find((s) => s.id === sid);
                          return sum + (found?.priceCents || 0);
                        }, 0)
                      )}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {services.map((svc) => {
                    const selected = rescheduleServiceIds.includes(svc.id);
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() =>
                          setRescheduleServiceIds((prev) =>
                            prev.includes(svc.id)
                              ? prev.length > 1
                                ? prev.filter((id) => id !== svc.id)
                                : prev
                              : [...prev, svc.id]
                          )
                        }
                        className={`text-left rounded-xl border px-3 py-2 text-xs transition cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? "border-orange-500 bg-orange-500/15 text-white font-semibold"
                            : "border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700"
                        }`}
                      >
                        <span className="truncate">{svc.name}</span>
                        <span className="text-[11px] text-orange-400 font-bold shrink-0">
                          {formatPriceBRL(svc.priceCents)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {rescheduleTarget.paid && (
                  <p className="text-[11px] text-emerald-400">
                    Já está pago — ao alterar o serviço, o valor bruto, taxa e líquido serão recalculados automaticamente.
                  </p>
                )}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Data</label>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Início</label>
                <input
                  type="time"
                  required
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="text-zinc-300 font-medium">
                  Duração (minutos)
                </label>
                {rescheduleTime && (
                  <span className="text-orange-400 font-bold">
                    Termina às{" "}
                    {minutesToTime(
                      timeToMinutes(rescheduleTime) + rescheduleDuration
                    )}
                  </span>
                )}
              </div>
              <input
                type="number"
                min={10}
                max={480}
                step={5}
                required
                value={rescheduleDuration}
                onChange={(e) =>
                  setRescheduleDuration(
                    Math.min(480, Math.max(10, Number(e.target.value) || 30))
                  )
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-white"
              />
              <div className="flex flex-wrap gap-1.5">
                {[30, 45, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRescheduleDuration(m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      rescheduleDuration === m
                        ? "bg-orange-500 text-zinc-950 border-orange-500"
                        : "bg-zinc-900 text-zinc-300 border-zinc-800"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setRescheduleDuration((d) => Math.min(480, d + 30))
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-orange-500/40 bg-orange-500/15 text-orange-300 cursor-pointer"
                >
                  +30m
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-xl border border-zinc-800 px-4 py-2 text-xs text-zinc-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-zinc-950 cursor-pointer"
              >
                Salvar alterações
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CORTE SEM AGENDAMENTO (AVULSO) */}
      {walkInOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateWalkIn}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-violet-500/35 bg-zinc-950 p-5 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-display text-lg uppercase tracking-wide text-white">
                  Corte sem Agendamento
                </h3>
                <p className="text-[11px] text-violet-300">
                  Contabiliza no financeiro sem bloquear a grade de horários.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Seletor no topo: Com Agendamento vs Sem Agendamento */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setWalkInOpen(false);
                  openNewBookingModal();
                }}
                className="py-2 rounded-lg text-xs font-bold text-zinc-400 hover:text-orange-300 transition cursor-pointer"
              >
                Com Agendamento
              </button>
              <button
                type="button"
                className="py-2 rounded-lg text-xs font-extrabold bg-violet-500 text-white cursor-pointer"
              >
                Sem Agendamento
              </button>
            </div>

            {walkInError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                {walkInError}
              </div>
            )}

            {/* Seleção de 1 ou mais serviços */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Serviço(s) realizado(s) *
              </label>
              <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {services.map((s) => {
                  const selected = walkInServiceIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setWalkInServiceIds((prev) =>
                          prev.includes(s.id)
                            ? prev.filter((id) => id !== s.id)
                            : [...prev, s.id]
                        )
                      }
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                        selected
                          ? "border-violet-500 bg-violet-500/15 text-white"
                          : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      <span>{s.name}</span>
                      <span className="text-orange-400 font-bold">
                        {formatPriceBRL(s.priceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {walkInServiceIds.length > 0 && (
                <p className="text-[11px] text-emerald-400 font-bold text-right">
                  Total:{" "}
                  {formatPriceBRL(
                    services
                      .filter((s) => walkInServiceIds.includes(s.id))
                      .reduce((sum, s) => sum + s.priceCents, 0)
                  )}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Barbeiro</label>
                <select
                  value={walkInBarberId}
                  onChange={(e) => setWalkInBarberId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                >
                  {barbers.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Data</label>
                <input
                  type="date"
                  value={walkInDate}
                  onChange={(e) => setWalkInDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Nome (opcional)
                </label>
                <input
                  type="text"
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Cliente Avulso"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">
                  Telefone (opcional)
                </label>
                <input
                  type="text"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="(85) 99999-9999"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={walkInPaid}
                  onChange={(e) => setWalkInPaid(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4"
                />
                Já foi pago
              </label>

              {walkInPaid && paymentMethods.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">
                    Forma de pagamento
                  </label>
                  <select
                    value={walkInPaymentMethodId}
                    onChange={(e) => setWalkInPaymentMethodId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="">Sem forma (0% taxa)</option>
                    {paymentMethods.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.name} (
                        {pm.feePercent > 0
                          ? `-${String(pm.feePercent).replace(".", ",")}%`
                          : "0%"}
                        )
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <input
              type="text"
              value={walkInNotes}
              onChange={(e) => setWalkInNotes(e.target.value)}
              placeholder="Observação (opcional)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
            />

            <button
              type="submit"
              disabled={savingWalkIn}
              className="w-full rounded-xl bg-violet-500 py-3 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-violet-400 disabled:opacity-50 transition cursor-pointer"
            >
              {savingWalkIn ? "Registrando..." : "Registrar Corte Avulso"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
