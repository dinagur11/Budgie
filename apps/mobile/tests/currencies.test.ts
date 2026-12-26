import { describe, it, expect } from "vitest";
import { CURRENCIES } from "../src/api/types";
import { CURRENCY_NAMES, currencyLabel, searchCurrencies } from "../src/lib/currencies";

describe("currencies", () => {
  it("every currency has a name and appears once", () => {
    expect(new Set(CURRENCIES).size).toBe(CURRENCIES.length);
    for (const c of CURRENCIES) expect(CURRENCY_NAMES[c]).toBeTruthy();
  });
  it("labels", () => {
    expect(currencyLabel("INR")).toBe("INR · Indian rupee");
  });
  it("searches codes and names, A to Z by code", () => {
    expect(searchCurrencies("")).toHaveLength(CURRENCIES.length);
    expect(searchCurrencies("").slice(0, 3)).toEqual(["AED", "AUD", "BRL"]);
    expect(searchCurrencies("cny")).toEqual(["CNY"]);
    expect(searchCurrencies("Yuan")).toEqual(["CNY"]);
    expect(searchCurrencies("rupee")).toEqual(["INR"]);
    expect(searchCurrencies("dollar")).toEqual(["AUD", "CAD", "HKD", "NZD", "SGD", "USD"]);
    expect(searchCurrencies("xyz")).toEqual([]);
  });
});
