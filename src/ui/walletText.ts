// Small text rules for the Wallet and Settings screens (feat-design-pass).
import { satsToEurCents } from "../pos/convert.ts";
import { t } from "../i18n/index.ts";
import { eur, num, sats } from "../i18n/format.ts";
import { isoInZone } from "../ledger/time.ts";

/**
 * DES-16: "Stack: 11,489 sats ≈ €5.06" ("Bitcoin acumulado: 11 489 sats ≈ 5,06 €"); without a rate,
 * just the sats. Balances shows ⚡ for sats: "Bitcoin acumulado: 11 489 ⚡ ≈ 5,06 €" (zapa 2026-12-11).
 */
export function stackLine(stackSats: number, eurPerBtc: number | undefined, unit: "sats" | "bolt" = "sats"): string {
  const amount = unit === "bolt" ? `${num(stackSats)}\u00a0⚡` : sats(stackSats);
  return t().home.stack(amount, eurPerBtc ? eur(satsToEurCents(stackSats, eurPerBtc)) : null);
}

/** DES-20: the 24-hour time in Madeira (NUM-13), for example "17:04". */
export function timeOfDay(ms: number): string {
  return isoInZone(ms).slice(11, 16);
}
