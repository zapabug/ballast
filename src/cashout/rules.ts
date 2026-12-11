// Cash-out records (docs/05, docs/06) and the sale batching rule (BEH-08). Pure functions.
import type { Cashout, SaleRow } from "../ledger/types.ts";
import { isoInZone } from "../ledger/time.ts";

export type CashoutKind = Cashout["target_kind"];

/** docs/06 `target_label`: the saved name, the address, or the invoice's first 12 + last 6 characters. */
export function targetLabel(target: { kind: "bolt11"; bolt11: string } | { kind: "lnurl"; display: string }, savedName?: string): string {
  if (savedName?.trim()) return savedName.trim();
  if (target.kind === "lnurl") return target.display;
  const inv = target.bolt11;
  return inv.length <= 18 ? inv : `${inv.slice(0, 12)}…${inv.slice(-6)}`;
}

export interface SendingInput {
  cashoutId: string;
  nowMs: number;
  kind: CashoutKind;
  label: string;
  amountSats: number;
  amountEurCents: number;
  eurPerBtc: number;
  feeSats: number;
  stableConvertedUsdCents: number;
  paymentHash: string;
}

/** CSH-05: the record is written at `sending`, before the payment goes out. */
export function sendingCashout(i: SendingInput): Cashout {
  return {
    cashout_id: i.cashoutId,
    created_at: isoInZone(i.nowMs),
    target_kind: i.kind,
    target_label: i.label,
    amount_sats: i.amountSats,
    amount_eur_cents: i.amountEurCents,
    rate_eur_per_btc: i.eurPerBtc.toFixed(2),
    fee_sats: i.feeSats,
    stable_converted_usd_cents: i.stableConvertedUsdCents,
    payment_hash: i.paymentHash,
    status: "sending",
    error: "",
  };
}

export function sentCashout(c: Cashout, feeSats: number): Cashout {
  return { ...c, status: "sent", fee_sats: feeSats };
}

/** BEH-09: a failed cash-out keeps its error and batches no sales. */
export function failedCashout(c: Cashout, error: string): Cashout {
  return { ...c, status: "failed", error };
}

/** BEH-08: every paid sale with no cash-out yet joins the cash-out that just reached `sent`. */
export function batchSales(sales: SaleRow[], cashout: Cashout): SaleRow[] {
  // feat-auto-withdraw AW-06: an auto-withdraw moves the stack, not the takings.
  if (cashout.status !== "sent" || cashout.target_kind === "onchain") return [];
  return sales.filter((s) => s.status === "paid" && !s.cashout_id).map((s) => ({ ...s, cashout_id: cashout.cashout_id }));
}

/**
 * CA-03 "All": the sats balance plus the stable balance's sats value at the USD rate, less the
 * NUM-16 reserve that pays the fee and the conversion (CA-04), rounded down. Capped at `maxSats`
 * (a Lightning address's limit) when given. With no USD rate the stable part can't be valued, so
 * only the sats count.
 */
export function allAmountSats(satsBalance: number, stableUsdCents: number, usdPerBtc: number | undefined, reservePercent: number, maxSats?: number): number {
  const stableSats = stableUsdCents > 0 && usdPerBtc ? (stableUsdCents / 100 / usdPerBtc) * 1e8 : 0;
  const all = Math.max(0, Math.floor((satsBalance + stableSats) * (1 - reservePercent / 100)));
  return maxSats === undefined ? all : Math.min(all, maxSats);
}

/** CA-01: the cash-out amount's unit. */
export type AmountUnit = "eur" | "sats";

/** CA-01 EUR entry: "12", "12.3", "12,34" → cents; anything else → null. */
export function parseEurCents(text: string): number | null {
  const m = /^\s*(\d+)(?:[.,](\d{1,2}))?\s*$/.exec(text);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0")) : null;
}

/** CA-01 sats entry: whole sats only → number; anything else → null. */
export function parseSats(text: string): number | null {
  const m = /^\s*(\d+)\s*$/.exec(text);
  return m ? Number(m[1]) : null;
}
