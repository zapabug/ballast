// feat-pt-pt PT-04: amounts, numbers and dates as each language writes them. English keeps the
// forms the app always had (€12.50, 1,234 sats, 2026-12-11); Portuguese writes 12,50 €, 1 234 sats
// and 11/12/2026. Machine forms (the CSV, the invoice description) never come from here.
import { getLang } from "./lang.ts";
import { STABLE_DISPLAY_LABEL } from "../config/numbers.ts";

/** A no-break space, so "12,50 €" and "1 234" never break across lines. */
const NBSP = "\u00a0";

function group(digits: string, sep: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

function pt(): boolean {
  return getLang() === "pt";
}

/** Cents as a plain amount: "12.50" / "12,50" (Portuguese groups thousands: "1 234,50"). */
function amount(cents: number, grouped: boolean): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  const whole = String(Math.floor(abs / 100));
  const frac = String(abs % 100).padStart(2, "0");
  if (!pt()) return `${sign}${whole}.${frac}`;
  return `${sign}${grouped ? group(whole, NBSP) : whole},${frac}`;
}

/** Euros for the screen: "€12.50" / "12,50 €". */
export function eur(cents: number): string {
  return pt() ? `${amount(cents, true)}${NBSP}€` : `€${amount(cents, false)}`;
}

/** Whole euros without the cents when they are zero: "€150" / "150 €". */
export function eurShort(cents: number): string {
  return eur(cents).replace(pt() ? /,00(?=\u00a0€)/ : /\.00$/, "");
}

/** Euros for a field the merchant edits (no grouping, as parseEurCents reads it): "12.50" / "12,50". */
export function eurField(cents: number): string {
  return amount(cents, false);
}

/** The stable balance's dollars: "USD 12.50" / "12,50 USD". */
export function usd(cents: number): string {
  return pt() ? `${amount(cents, true)} ${STABLE_DISPLAY_LABEL}` : `${STABLE_DISPLAY_LABEL} ${amount(cents, false)}`;
}

/** A number, grouped, with up to 2 decimals: "62,638.5" / "62 638,5". */
export function num(n: number): string {
  const sign = n < 0 ? "-" : "";
  const [whole = "0", frac] = String(Math.round(Math.abs(n) * 100) / 100).split(".");
  return pt() ? `${sign}${group(whole, NBSP)}${frac ? `,${frac}` : ""}` : `${sign}${group(whole, ",")}${frac ? `.${frac}` : ""}`;
}

/** Sats with the unit: "1,234 sats" / "1 234 sats". */
export function sats(n: number): string {
  return `${num(Math.round(n))} sats`;
}

/** A ledger day ("2026-12-11", NUM-13): unchanged in English, "11/12/2026" in Portuguese. */
export function day(isoDay: string): string {
  if (!pt()) return isoDay;
  const [y, m, d] = isoDay.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** A ledger time ("2026-12-11T17:04:05+00:00") to the minute: "2026-12-11 17:04" / "11/12/2026 17:04". */
export function dateTime(iso: string): string {
  return `${day(iso.slice(0, 10))} ${iso.slice(11, 16)}`;
}
