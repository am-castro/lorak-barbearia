"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Repeat,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { formatPriceBRL } from "@/config/barbershop";
import type {
  ExpenseCategory,
  ExpenseRecord,
  ExpenseRecurrence,
} from "@/lib/inventory-store";
import { getFortalezaNow } from "@/lib/schedule";

interface AdminFinanceTabProps {
  getAuthHeaders: () => Promise<Record<string, string>>;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Equipamento",
  "Mantimento",
  "Fixo",
  "Manutenção",
  "Outro",
];

function parseBRLToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d,.-]/g, "").replace(",", ".");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function formatDateBR(iso: string): string {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

export function AdminFinanceTab({ getAuthHeaders }: AdminFinanceTabProps) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [todayIso, setTodayIso] = useState("");
  const [filterMonth, setFilterMonth] = useState("");

  const [expenseModal, setExpenseModal] = useState<{
    id?: string;
    title: string;
    category: ExpenseCategory;
    amountInput: string;
    date: string;
    notes: string;
    recurrence: ExpenseRecurrence;
    recurrenceDay: string;
    recurrenceMonth: string;
  } | null>(null);

  useEffect(() => {
    const today = getFortalezaNow().dateStr;
    setTodayIso(today);
    setFilterMonth(today.slice(0, 7));
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        headers,
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Erro ao carregar gastos.");
      const data = await res.json();
      setExpenses(Array.isArray(data.expenses) ? data.expenses : []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao carregar financeiro."
      );
    } finally {
      setLoading(false);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const recurringExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.recurrence === "monthly" || e.recurrence === "yearly"
      ),
    [expenses]
  );

  const monthExpenses = useMemo(() => {
    if (!filterMonth) return expenses;
    return expenses.filter((e) => e.date.startsWith(filterMonth));
  }, [expenses, filterMonth]);

  const monthTotalCents = useMemo(
    () => monthExpenses.reduce((sum, e) => sum + e.amountCents, 0),
    [monthExpenses]
  );

  const recurringMonthlyTotalCents = useMemo(
    () =>
      recurringExpenses
        .filter((e) => e.recurrence === "monthly")
        .reduce((sum, e) => sum + e.amountCents, 0),
    [recurringExpenses]
  );

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!expenseModal) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_expense",
          id: expenseModal.id,
          title: expenseModal.title,
          category: expenseModal.category,
          amountCents: parseBRLToCents(expenseModal.amountInput),
          date: expenseModal.date || todayIso,
          notes: expenseModal.notes,
          recurrence: expenseModal.recurrence,
          recurrenceDay:
            expenseModal.recurrence !== "none"
              ? Number(expenseModal.recurrenceDay) || undefined
              : undefined,
          recurrenceMonth:
            expenseModal.recurrence === "yearly"
              ? Number(expenseModal.recurrenceMonth) || undefined
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar gasto.");
      setExpenseModal(null);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao salvar gasto.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkRecurringPaid(exp: ExpenseRecord) {
    setErrorMsg("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_recurring_paid", id: exp.id }),
      });
      if (!res.ok) throw new Error("Erro ao confirmar pagamento recorrente.");
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao marcar como pago."
      );
    }
  }

  async function handleDeleteExpense(exp: ExpenseRecord) {
    if (!window.confirm(`Excluir o gasto "${exp.title}"?`)) return;
    const headers = await getAuthHeaders();
    const res = await fetch(
      `/api/admin/inventory?type=expense&id=${encodeURIComponent(exp.id)}`,
      { method: "DELETE", headers }
    );
    if (res.ok) await loadAll();
  }

  function openNewExpense() {
    const today = todayIso || getFortalezaNow().dateStr;
    const [, mm, dd] = today.split("-");
    setExpenseModal({
      title: "",
      category: "Mantimento",
      amountInput: "",
      date: today,
      notes: "",
      recurrence: "none",
      recurrenceDay: String(Number(dd) || 1),
      recurrenceMonth: String(Number(mm) || 1),
    });
  }

  function openEditExpense(exp: ExpenseRecord) {
    const [, mm, dd] = exp.date.split("-");
    setExpenseModal({
      id: exp.id,
      title: exp.title,
      category: exp.category,
      amountInput: centsToInput(exp.amountCents),
      date: exp.date,
      notes: exp.notes ?? "",
      recurrence: exp.recurrence ?? "none",
      recurrenceDay: String(exp.recurrenceDay ?? (Number(dd) || 1)),
      recurrenceMonth: String(exp.recurrenceMonth ?? (Number(mm) || 1)),
    });
  }

  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl uppercase tracking-wide text-white flex items-center gap-2">
            <Wallet className="w-5 h-5 text-orange-400" />
            Financeiro &amp; Gastos
          </h2>
          <p className="text-xs text-zinc-400">
            Controle de mantimentos, equipamentos e gastos recorrentes (mensais e anuais).
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
            <ArrowDownCircle className="w-3.5 h-3.5 text-rose-400" />
            Gastos no Mês
          </p>
          <p className="font-display text-2xl sm:text-3xl text-white mt-1">
            {formatPriceBRL(monthTotalCents)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {monthExpenses.length} lançamento(s)
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
            <Repeat className="w-3.5 h-3.5 text-orange-400" />
            Fixos Mensais
          </p>
          <p className="font-display text-2xl sm:text-3xl text-white mt-1">
            {formatPriceBRL(recurringMonthlyTotalCents)}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {recurringExpenses.length} recorrente(s) ativo(s)
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={openNewExpense}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-orange-500 py-3 px-4 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-orange-400 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Gasto
        </button>
        <input
          type="month"
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="rounded-2xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs text-white"
        />
      </div>

      {/* Gastos Recorrentes cadastrados */}
      {recurringExpenses.length > 0 && (
        <section className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-4 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
            <Repeat className="w-3.5 h-3.5 text-orange-400" />
            Gastos Recorrentes (Lembrete Automático)
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {recurringExpenses.map((exp) => (
              <div
                key={exp.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-white">
                      {exp.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {exp.recurrence === "yearly"
                        ? `Anual • dia ${exp.recurrenceDay}/${exp.recurrenceMonth}`
                        : `Mensal • dia ${exp.recurrenceDay}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    {formatPriceBRL(exp.amountCents)} • Último pagamento:{" "}
                    {formatDateBR(exp.lastPaidDate || exp.date)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMarkRecurringPaid(exp)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-zinc-950 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Pagar Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditExpense(exp)}
                    className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
                    title="Editar gasto"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Lista de Gastos do Mês */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-orange-500" />
        </div>
      ) : monthExpenses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400 space-y-1">
          <Receipt className="w-6 h-6 text-zinc-600 mx-auto" />
          <p className="text-sm font-semibold text-white">
            Nenhum gasto lançado neste mês
          </p>
          <p>
            Cadastre secadores, lâminas, aluguel, energia ou qualquer mantimento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {monthExpenses.map((exp) => (
            <div
              key={exp.id}
              className="rounded-2xl border border-zinc-800/80 bg-zinc-950 p-3.5 flex items-start justify-between gap-3 hover:border-zinc-700 transition"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400">
                    {exp.category}
                  </span>
                  {exp.recurrence && exp.recurrence !== "none" && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {exp.recurrence === "yearly" ? "Anual" : "Mensal"}
                    </span>
                  )}
                  <span className="text-[11px] text-zinc-500">
                    {formatDateBR(exp.date)}
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{exp.title}</p>
                {exp.notes && (
                  <p className="text-xs text-zinc-400 italic">{exp.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-sm font-bold text-red-400 mr-1">
                  -{formatPriceBRL(exp.amountCents)}
                </span>
                <button
                  type="button"
                  onClick={() => openEditExpense(exp)}
                  className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white cursor-pointer"
                  title="Editar gasto"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteExpense(exp)}
                  className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-500 hover:text-red-400 cursor-pointer"
                  title="Excluir gasto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Criar / Editar Gasto */}
      {expenseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleSaveExpense}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-3.5 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="font-display text-lg uppercase text-white">
                {expenseModal.id ? "Editar Gasto" : "Lançar Gasto / Mantimento"}
              </h3>
              <button
                type="button"
                onClick={() => setExpenseModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400">Descrição *</label>
              <input
                type="text"
                required
                value={expenseModal.title}
                onChange={(e) =>
                  setExpenseModal({ ...expenseModal, title: e.target.value })
                }
                placeholder="Ex: Aluguel, Energia, Secador novo, Lâminas"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Categoria</label>
                <select
                  value={expenseModal.category}
                  onChange={(e) =>
                    setExpenseModal({
                      ...expenseModal,
                      category: e.target.value as ExpenseCategory,
                    })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Valor (R$) *</label>
                <input
                  type="text"
                  required
                  value={expenseModal.amountInput}
                  onChange={(e) =>
                    setExpenseModal({
                      ...expenseModal,
                      amountInput: e.target.value,
                    })
                  }
                  placeholder="150,00"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Data</label>
                <input
                  type="date"
                  value={expenseModal.date}
                  onChange={(e) =>
                    setExpenseModal({ ...expenseModal, date: e.target.value })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Recorrência</label>
                <select
                  value={expenseModal.recurrence}
                  onChange={(e) =>
                    setExpenseModal({
                      ...expenseModal,
                      recurrence: e.target.value as ExpenseRecurrence,
                    })
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs text-white"
                >
                  <option value="none">Gasto único</option>
                  <option value="monthly">Recorrente Mensal</option>
                  <option value="yearly">Recorrente Anual</option>
                </select>
              </div>
            </div>

            {expenseModal.recurrence !== "none" && (
              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-amber-200">
                    Dia do vencimento
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={expenseModal.recurrenceDay}
                    onChange={(e) =>
                      setExpenseModal({
                        ...expenseModal,
                        recurrenceDay: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                {expenseModal.recurrence === "yearly" && (
                  <div className="space-y-1">
                    <label className="text-[11px] text-amber-200">
                      Mês (1–12)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={expenseModal.recurrenceMonth}
                      onChange={(e) =>
                        setExpenseModal({
                          ...expenseModal,
                          recurrenceMonth: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                )}
              </div>
            )}

            <input
              type="text"
              value={expenseModal.notes}
              onChange={(e) =>
                setExpenseModal({ ...expenseModal, notes: e.target.value })
              }
              placeholder="Observações (opcional)"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white"
            />

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-orange-500 py-3 text-xs font-extrabold uppercase tracking-wider text-zinc-950 hover:bg-orange-400 disabled:opacity-50 cursor-pointer"
            >
              {saving
                ? "Salvando..."
                : expenseModal.id
                  ? "Salvar Alterações"
                  : "Salvar Gasto"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
