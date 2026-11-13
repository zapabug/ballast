// EUR → sats for a sale (POS-04, NUM-05) and the invoice description (POS-05).
// Integer maths: EUR cents × 1e8 ÷ (EUR per BTC in cents), rounded up to a whole sat.

/** EUR per BTC as integer cents (NUM-14: the rate is kept to 2 decimals). */
export function rateToCents(eurPerBtc: number): bigint {
  if (!(eurPerBtc > 0) || !Number.isFinite(eurPerBtc)) throw new Error("rate must be a positive number");
  return BigInt(Math.round(eurPerBtc * 100));
}

/** NUM-05: sats = EUR × sats-per-EUR, rounded up. */
export function eurCentsToSats(amountEurCents: number, eurPerBtc: number): number {
  if (!Number.isInteger(amountEurCents) || amountEurCents <= 0) throw new Error("amount must be whole positive cents");
  const num = BigInt(amountEurCents) * 100_000_000n;
  const den = rateToCents(eurPerBtc);
  const sats = (num + den - 1n) / den;
  return Number(sats);
}

/** EUR value of sats at a rate, in cents, rounded to the nearest cent. */
export function satsToEurCents(sats: number, eurPerBtc: number): number {
  const num = BigInt(sats) * rateToCents(eurPerBtc);
  return Number((num + 50_000_000n) / 100_000_000n);
}

/** "12.34" from 1234 cents. */
export function formatEur(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** POS-05: `<label> · €<amount>`, or `€<amount>` with no label. */
export function invoiceDescription(label: string, amountEurCents: number): string {
  const eur = `€${formatEur(amountEurCents)}`;
  const l = label.trim();
  return l ? `${l} · ${eur}` : eur;
}

/** Reads POS-05 back (LED-09 restore). Returns null when the text isn't one of ours. */
export function parseInvoiceDescription(description: string): { label: string; amountEurCents: number } | null {
  const m = /^(?:(.*) · )?€(\d+)\.(\d{2})$/.exec(description);
  if (!m) return null;
  return { label: m[1] ?? "", amountEurCents: Number(m[2]) * 100 + Number(m[3]) };
}

/** Keypad state → cents. The keypad types digits that fill from the right ("5" → 0.05). */
export function keypadToCents(digits: string): number {
  const d = digits.replace(/\D/g, "").replace(/^0+/, "");
  return d ? Number(d) : 0;
}
