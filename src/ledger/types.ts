// Ledger records, exactly the fields of docs/06 (LED-04 exports them in this order).

export type SaleStatus = "draft" | "invoiced" | "paid" | "expired" | "cancelled";

export interface Sale {
  sale_id: string;
  created_at: string;
  label: string;
  amount_eur_cents: number;
  sats: number;
  rate_eur_per_btc: string; // decimal(2) as text, e.g. "62638.00"
  rate_time: string;
  rate_source: "breez" | "restored";
  payment_hash: string;
  status: SaleStatus;
  late: boolean;
  paid_at: string;
  cashout_id: string;
}

/** Docs/06 column order for the sales CSV. */
export const SALE_FIELDS = [
  "sale_id", "created_at", "label", "amount_eur_cents", "sats", "rate_eur_per_btc", "rate_time",
  "rate_source", "payment_hash", "status", "late", "paid_at", "cashout_id",
] as const satisfies readonly (keyof Sale)[];

/** Kept beside a sale for expiry checks (LIM-01); not a ledger column. */
export interface SaleRow extends Sale {
  /** Unix seconds when the invoice expires; 0 before it is invoiced. */
  expires_at: number;
}

export type CashoutStatus = "draft" | "sending" | "sent" | "failed";

export interface Cashout {
  cashout_id: string;
  created_at: string;
  target_kind: "bolt11" | "lightning_address" | "lnurl" | "onchain";
  target_label: string;
  amount_sats: number;
  amount_eur_cents: number;
  rate_eur_per_btc: string;
  fee_sats: number;
  stable_converted_usd_cents: number;
  payment_hash: string;
  status: CashoutStatus;
  error: string;
}

export const CASHOUT_FIELDS = [
  "cashout_id", "created_at", "target_kind", "target_label", "amount_sats", "amount_eur_cents",
  "rate_eur_per_btc", "fee_sats", "stable_converted_usd_cents", "payment_hash", "status", "error",
] as const satisfies readonly (keyof Cashout)[];
