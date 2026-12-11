// feat-auto-withdraw: the pure rules (no React, no SDK), so the tests can read them.
import { satsToEurCents } from "../pos/convert.ts";
import { AUTO_WITHDRAW_MAX_FEE_PERCENT } from "../config/numbers.ts";

/** AW-01: the saved setting. Off until the merchant turns it on. */
export interface AutoWithdrawSetting {
  on: boolean;
  thresholdEurCents: number;
  /** A main-network bitcoin address, as Breez's parser read it. */
  address: string;
}

/** AW-02: on, sats held, and the sats worth at least the threshold at this (fresh) rate. */
export function autoWithdrawDue(o: { setting: AutoWithdrawSetting | null; satsBalance: number; eurPerBtc: number }): boolean {
  const s = o.setting;
  if (!s?.on || s.thresholdEurCents <= 0 || o.satsBalance <= 0) return false;
  return satsToEurCents(o.satsBalance, o.eurPerBtc) >= s.thresholdEurCents;
}

/** AW-04: the fee as a percent of the sats sent, one decimal. */
export function feePercent(feeSats: number, amountSats: number): number {
  return amountSats > 0 ? Math.round((feeSats * 1000) / amountSats) / 10 : Infinity;
}

/** AW-04: above NUM-25, it waits. */
export function feeTooHigh(feeSats: number, amountSats: number): boolean {
  return amountSats <= 0 || feeSats * 100 > amountSats * AUTO_WITHDRAW_MAX_FEE_PERCENT;
}

/** AW-01/AW-09: "bc1q…7xq7". */
export function shortAddress(address: string): string {
  return address.length <= 12 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/** AW-01: the address in groups of four, to check against the merchant's own wallet. */
export function groupAddress(address: string): string {
  return address.match(/.{1,4}/g)?.join(" ") ?? address;
}

/** AW-06: the History label. */
export function autoWithdrawLabel(address: string): string {
  return `On-chain ${shortAddress(address)} (auto)`;
}

/** AW-01: what a scan or a paste gives, as a bare address: "bitcoin:BC1Q…?amount=…" → "BC1Q…". */
export function bareBitcoinAddress(text: string): string {
  return text.trim().replace(/^bitcoin:/i, "").split("?")[0] ?? "";
}
