import { describe, it, expect } from "vitest";
import { applyFilter, filterChoices, parsePriceBound, priceRange, sumByCurrency } from "../src/lib/expenseFilter";
import type { Expense } from "../src/api/types";

const expense = (id: number, amount: number, categoryId: number, paidById: number, currency: Expense["currency"] = "ILS"): Expense => ({
  id, name: "x", amount, currency, date: "2026-10-01", categoryId, paidById, createdById: paidById, description: null, isRecurring: false,
});
const list = [expense(1, 100, 1, 10), expense(2, 200, 2, 11), expense(3, 300, 1, 11), expense(4, 50, 3, 10, "EUR")];

describe("expense filter", () => {
  it("no filter keeps everything", () => {
    expect(applyFilter(list, null)).toBe(list);
  });
  it("by category or payer", () => {
    expect(applyFilter(list, { by: "category", ids: [1] }).map((e) => e.id)).toEqual([1, 3]);
    expect(applyFilter(list, { by: "payer", ids: [11] }).map((e) => e.id)).toEqual([2, 3]);
    expect(applyFilter(list, { by: "payer", ids: [99] })).toEqual([]);
  });

  it("matches any of several picked categories or payers, in the list's order", () => {
    expect(applyFilter(list, { by: "category", ids: [3, 2] }).map((e) => e.id)).toEqual([2, 4]);
    expect(applyFilter(list, { by: "payer", ids: [10, 11] }).map((e) => e.id)).toEqual([1, 2, 3, 4]);
    expect(applyFilter(list, { by: "category", ids: [2, 99] }).map((e) => e.id)).toEqual([2]);
  });

  it("shows everything when no id is picked", () => {
    expect(applyFilter(list, { by: "category", ids: [] })).toBe(list);
  });
  it("by price range, both ends inclusive and optional, each expense in its own currency", () => {
    expect(applyFilter(list, { by: "price", min: 100, max: 200 }).map((e) => e.id)).toEqual([1, 2]);
    expect(applyFilter(list, { by: "price", min: 200, max: null }).map((e) => e.id)).toEqual([2, 3]);
    expect(applyFilter(list, { by: "price", min: null, max: 100 }).map((e) => e.id)).toEqual([1, 4]);
    expect(applyFilter(list, { by: "price", min: null, max: null })).toBe(list);
  });
  it("parses the price boxes", () => {
    expect(parsePriceBound("")).toBeNull();
    expect(parsePriceBound(" 0 ")).toBe(0);
    expect(parsePriceBound("500")).toBe(50000);
    expect(parsePriceBound("12.5")).toBe(1250);
    expect(parsePriceBound("abc")).toBe("invalid");
    expect(parsePriceBound("-5")).toBe("invalid");
    expect(priceRange("500", "1000")).toEqual({ min: 50000, max: 100000 });
    expect(priceRange("", "")).toEqual({ min: null, max: null });
    expect(priceRange("1000", "500")).toEqual({ error: "Min can't be more than max" });
    expect(priceRange("x", "")).toEqual({ error: "Enter amounts like 500 or 12.50" });
  });
  it("choices: most expenses first, ties by id", () => {
    expect(filterChoices(list, "category")).toEqual([1, 2, 3]);
    expect(filterChoices(list, "payer")).toEqual([10, 11]);
  });
  it("sums per currency, never across currencies", () => {
    expect(sumByCurrency(list)).toEqual([{ amount: 600, currency: "ILS" }, { amount: 50, currency: "EUR" }]);
  });
});
