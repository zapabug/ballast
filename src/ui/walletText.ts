// Small text rules for the Wallet and Settings screens (feat-design-pass).
import { formatEur, satsToEurCents } from "../pos/convert.ts";
import { isoInZone } from "../ledger/time.ts";

/** DES-16: "Stack: 11,489 sats ≈ €5.06"; without a rate, just the sats. */
export function stackLine(stackSats: number, eurPerBtc: number | undefined): string {
  const sats = `${stackSats.toLocaleString("en")} sats`;
  return eurPerBtc ? `Stack: ${sats} ≈ €${formatEur(satsToEurCents(stackSats, eurPerBtc))}` : `Stack: ${sats}`;
}

/** DES-20: the 24-hour time in Madeira (NUM-13), for example "17:04". */
export function timeOfDay(ms: number): string {
  return isoInZone(ms).slice(11, 16);
}
