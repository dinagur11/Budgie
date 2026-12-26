import { CURRENCIES, type Currency } from "../api/types";

// English names for the currency picker (names live in code, not in the database)
export const CURRENCY_NAMES: Record<Currency, string> = {
  ILS: "Israeli new shekel",
  USD: "US dollar",
  EUR: "Euro",
  GBP: "British pound",
  RUB: "Russian ruble",
  CAD: "Canadian dollar",
  AUD: "Australian dollar",
  NZD: "New Zealand dollar",
  CHF: "Swiss franc",
  SEK: "Swedish krona",
  NOK: "Norwegian krone",
  DKK: "Danish krone",
  PLN: "Polish złoty",
  CZK: "Czech koruna",
  HUF: "Hungarian forint",
  TRY: "Turkish lira",
  UAH: "Ukrainian hryvnia",
  CNY: "Chinese yuan",
  INR: "Indian rupee",
  BRL: "Brazilian real",
  MXN: "Mexican peso",
  ZAR: "South African rand",
  SGD: "Singapore dollar",
  HKD: "Hong Kong dollar",
  THB: "Thai baht",
  PHP: "Philippine peso",
  AED: "UAE dirham",
  SAR: "Saudi riyal",
  EGP: "Egyptian pound",
};

// "ILS · Israeli new shekel", for the closed picker
export function currencyLabel(c: Currency): string {
  return `${c} · ${CURRENCY_NAMES[c]}`;
}

// the currencies whose code or name contains the query (case-insensitive), A to Z by code
export function searchCurrencies(query: string): Currency[] {
  const q = query.trim().toLowerCase();
  return [...CURRENCIES]
    .sort((a, b) => a.localeCompare(b))
    .filter((c) => q === "" || c.toLowerCase().includes(q) || CURRENCY_NAMES[c].toLowerCase().includes(q));
}
