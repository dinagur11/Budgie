import type { Currency, Expense } from "../api/types";
import { parseAmount } from "./money";

// the household screen's expense list filter: everything, or one or more categories, or one or more payers
// (an expense matches when its category, or payer, is any of the picked ones; no ids picked shows everything),
// or a price range in minor units, both ends inclusive and optional (null = open), compared with each expense's
// amount in its own currency (no conversion)
export type ExpenseFilter =
  | { by: "category" | "payer"; ids: number[] }
  | { by: "price"; min: number | null; max: number | null }
  | null;

export function applyFilter(expenses: Expense[], filter: ExpenseFilter): Expense[] {
  if (!filter) return expenses;
  if (filter.by === "price") {
    const { min, max } = filter;
    if (min === null && max === null) return expenses;
    return expenses.filter((e) => (min === null || e.amount >= min) && (max === null || e.amount <= max));
  }
  if (filter.ids.length === 0) return expenses;
  const ids = new Set(filter.ids);
  return expenses.filter((e) => ids.has(filter.by === "category" ? e.categoryId : e.paidById));
}

// one end of the price range as typed ("500", "12.50", "0"): minor units, null when empty (no bound),
// or "invalid" for anything that isn't an amount
export function parsePriceBound(text: string): number | null | "invalid" {
  const v = text.trim();
  if (v === "") return null;
  if (/^0+([.,]0{0,2})?$/.test(v)) return 0;
  return parseAmount(v) ?? "invalid";
}

// the range from the two boxes, or an error message to show instead of filtering
export function priceRange(minText: string, maxText: string): { min: number | null; max: number | null } | { error: string } {
  const min = parsePriceBound(minText);
  const max = parsePriceBound(maxText);
  if (min === "invalid" || max === "invalid") return { error: "Enter amounts like 500 or 12.50" };
  if (min !== null && max !== null && min > max) return { error: "Min can't be more than max" };
  return { min, max };
}

// the categories or payers that appear in these expenses, most expenses first (ties by id), for the filter's choices
export function filterChoices(expenses: Expense[], by: "category" | "payer"): number[] {
  const counts = new Map<number, number>();
  for (const e of expenses) {
    const id = by === "category" ? e.categoryId : e.paidById;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].sort(([a, x], [b, y]) => y - x || a - b).map(([id]) => id);
}

// per-currency sums of the shown expenses, the currency with the most first, for "642.30 ILS and 20.00 EUR"
export function sumByCurrency(expenses: Expense[]): { amount: number; currency: Currency }[] {
  const sums = new Map<Currency, number>();
  for (const e of expenses) sums.set(e.currency, (sums.get(e.currency) ?? 0) + e.amount);
  return [...sums].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([currency, amount]) => ({ amount, currency }));
}
