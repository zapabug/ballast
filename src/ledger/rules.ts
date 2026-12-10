// Sale state rules (docs/02 "Sale", BEH-03..07). Pure functions: the store saves what they return.
import type { SaleRow } from "./types.ts";
import { dayOf, isoInZone } from "./time.ts";
import { RATE_SOURCE } from "../config/numbers.ts";

export interface NewSaleInput {
  saleId: string;
  nowMs: number;
  label: string;
  amountEurCents: number;
  sats: number;
  eurPerBtc: number;
  rateFetchedAtMs: number;
}

export function draftSale(i: NewSaleInput): SaleRow {
  return {
    sale_id: i.saleId,
    created_at: isoInZone(i.nowMs),
    label: i.label.trim(),
    amount_eur_cents: i.amountEurCents,
    sats: i.sats,
    rate_eur_per_btc: i.eurPerBtc.toFixed(2),
    rate_time: isoInZone(i.rateFetchedAtMs),
    rate_source: RATE_SOURCE, // NUM-01
    payment_hash: "",
    status: "draft",
    late: false,
    paid_at: "",
    cashout_id: "",
    expires_at: 0,
  };
}

/** BEH-03 */
export function invoiced(sale: SaleRow, paymentHash: string, expiresAt: number): SaleRow {
  if (sale.status !== "draft") throw new Error(`can't invoice a ${sale.status} sale`);
  return { ...sale, status: "invoiced", payment_hash: paymentHash, expires_at: expiresAt };
}

/** BEH-04 / BEH-07: only a confirmed payment makes a sale paid; after expiry or cancel it's "late". */
export function paid(sale: SaleRow, paidAtMs: number): SaleRow {
  if (sale.status === "paid") return sale;
  if (sale.status === "draft") throw new Error("a draft sale has no invoice to pay");
  return { ...sale, status: "paid", late: sale.status !== "invoiced", paid_at: isoInZone(paidAtMs) };
}

/** BEH-05 */
export function expireIfDue(sale: SaleRow, nowSec: number): SaleRow {
  if (sale.status === "invoiced" && sale.expires_at > 0 && nowSec >= sale.expires_at) return { ...sale, status: "expired" };
  return sale;
}

/** BEH-06 */
export function cancelled(sale: SaleRow): SaleRow {
  if (sale.status !== "invoiced" && sale.status !== "draft") return sale;
  return { ...sale, status: "cancelled" };
}

/** LED-03 / BEH-05: paid sales of one Madeira day; expired and cancelled ones don't count. */
export function dayTotal(sales: SaleRow[], day: string): { count: number; eurCents: number; sats: number } {
  const paidToday = sales.filter((s) => s.status === "paid" && dayOf(s.paid_at || s.created_at) === day);
  return {
    count: paidToday.length,
    eurCents: paidToday.reduce((a, s) => a + s.amount_eur_cents, 0),
    sats: paidToday.reduce((a, s) => a + s.sats, 0),
  };
}
