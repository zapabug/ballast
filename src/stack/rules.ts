// feat-stack: Ballast runs Stable itself. Pure rules, no SDK calls (the runner does those).
// STK-04 sorts each incoming Lightning payment into the stack or stable; STK-05 keeps the
// stack within the sats balance; STK-06 converts only what is above the stack.
import { satsToEurCents } from "../pos/convert.ts";
import { isoInZone } from "../ledger/time.ts";
import { CONVERSION_QUIET_FAILURES, CONVERSION_RETRY_FIRST_SECS, CONVERSION_RETRY_MAX_SECS } from "../config/numbers.ts";

export interface StackState {
  /** STK-02: Ballast's Stable switch. */
  stableOn: boolean;
  /** STK-03 / NUM-17: euro value of payments kept as sats each month, in cents. */
  targetEurCents: number;
  /** STK-05: sats kept as sats (the tip jar). */
  stackSats: number;
  /** "YYYY-MM" (Atlantic/Madeira, NUM-13) that monthEurCents belongs to. */
  month: string;
  /** Euro value stacked in `month`, in cents. */
  monthEurCents: number;
  /** STK-05: only payments at or after this time (unix seconds) are sorted. */
  sortFrom: number;
  /** Payments already sorted at or after sortFrom, so a payment is never sorted twice. */
  sorted: { id: string; ts: number }[];
}

/** The payment fields sorting needs (a subset of the adapter's WalletPayment). */
export interface SortablePayment {
  id: string;
  direction: "send" | "receive";
  status: "completed" | "pending" | "failed";
  method: "lightning" | "spark" | "token" | "other";
  amountSats: number;
  /** Unix seconds. */
  timestamp: number;
  conversion?: unknown;
}

/** "2026-12" for a time in unix seconds, in the ledger time zone. */
export function monthOf(unixSecs: number): string {
  return isoInZone(unixSecs * 1000).slice(0, 7);
}

/** STK-05: a new wallet's state; the sats it already holds become the stack. */
export function initialStack(o: { stableOn: boolean; targetEurCents: number; satsBalance: number; nowSecs: number }): StackState {
  return {
    stableOn: o.stableOn,
    targetEurCents: o.targetEurCents,
    stackSats: Math.max(0, o.satsBalance),
    month: monthOf(o.nowSecs),
    monthEurCents: 0,
    sortFrom: o.nowSecs,
    sorted: [],
  };
}

/** STK-04: an incoming bitcoin payment Ballast sorts (POS, Receive, Lightning address), not a conversion. */
export function isSortable(p: SortablePayment): boolean {
  return p.direction === "receive" && p.method === "lightning" && p.conversion === undefined;
}

export interface SortResult {
  state: StackState;
  /** Payments sorted in this pass, oldest first. */
  sorted: { id: string; to: "stack" | "stable"; amountSats: number }[];
  /** A sortable payment is still pending: it may already count in the balance, so don't convert yet. */
  pending: boolean;
}

/**
 * STK-04: sorts new completed Lightning receives, oldest first. While Stable is off, or while
 * the month's stacked total is below the target, the whole payment stacks (the crossing one
 * too); otherwise it is stable. The euro value is the sats at `eurPerBtc`.
 */
export function sortIncoming(state: StackState, payments: SortablePayment[], eurPerBtc: number): SortResult {
  const done = new Set(state.sorted.map((s) => s.id));
  const candidates = payments.filter((p) => isSortable(p) && p.timestamp >= state.sortFrom && !done.has(p.id));
  const fresh = candidates.filter((p) => p.status === "completed").sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
  const pendingTs = candidates.filter((p) => p.status === "pending").map((p) => p.timestamp);

  let st: StackState = { ...state, sorted: [...state.sorted] };
  const out: SortResult["sorted"] = [];
  for (const p of fresh) {
    // A payment from an earlier month that completes late counts in the current month.
    const m = monthOf(p.timestamp);
    if (m > st.month) st = { ...st, month: m, monthEurCents: 0 };
    const toStack = !st.stableOn || st.monthEurCents < st.targetEurCents;
    if (toStack) {
      st = { ...st, stackSats: st.stackSats + p.amountSats, monthEurCents: st.monthEurCents + satsToEurCents(p.amountSats, eurPerBtc) };
    }
    st.sorted.push({ id: p.id, ts: p.timestamp });
    out.push({ id: p.id, to: toStack ? "stack" : "stable", amountSats: p.amountSats });
  }

  // Move sortFrom up to the newest sorted payment, but never past one still pending.
  const newest = st.sorted.reduce((m, s) => Math.max(m, s.ts), st.sortFrom);
  const sortFrom = pendingTs.length ? Math.min(newest, ...pendingTs) : newest;
  st = { ...st, sortFrom, sorted: st.sorted.filter((s) => s.ts >= sortFrom) };
  return { state: st, sorted: out, pending: pendingTs.length > 0 };
}

/** A new month resets the month's total even when no payment arrived yet (for the Settings line). */
export function rollMonth(state: StackState, nowSecs: number): StackState {
  const m = monthOf(nowSecs);
  return m > state.month ? { ...state, month: m, monthEurCents: 0 } : state;
}

/**
 * STK-05: Breez has synced since this connect, so its balance is current: its sync event came,
 * or its last sync time (kept with Breez's storage, so it can be from an earlier session) is
 * from this session. A restored wallet reports 0 sats until then.
 */
export function syncedThisSession(o: { syncEventSeen: boolean; lastSyncedAtSecs: number | undefined; connectedAtMs: number }): boolean {
  return o.syncEventSeen || (o.lastSyncedAtSecs !== undefined && o.lastSyncedAtSecs >= Math.floor(o.connectedAtMs / 1000));
}

/** STK-05: no trim while a payment is being made (holds) or a sent payment is pending. */
export function mayClamp(o: { holds: number; pendingSend: boolean }): boolean {
  return o.holds === 0 && !o.pendingSend;
}

/** STK-05: the stack never exceeds the sats balance (sats were spent). */
export function clampStack(state: StackState, satsBalance: number): StackState {
  return state.stackSats > satsBalance ? { ...state, stackSats: Math.max(0, satsBalance) } : state;
}

/** STK-06: sats above the stack that may be converted now, or 0 if below the SDK's minimum. */
export function convertibleSats(o: { stableOn: boolean; satsBalance: number; stackSats: number; minSats: number | undefined }): number {
  if (!o.stableOn) return 0;
  const free = o.satsBalance - o.stackSats;
  if (free <= 0) return 0;
  if (o.minSats !== undefined && free < o.minSats) return 0;
  return free;
}

/** STK-06: a quote may use at most this many sats: the free sats less the slippage (NUM-10). */
export function maxQuoteSats(freeSats: number, slippageBps: number): number {
  return Math.floor((freeSats * (10_000 - slippageBps)) / 10_000);
}

/** STK-06: token base units worth `sats` at `usdPerBtc`, less slippage, for the first quote. */
export function tokensForSats(sats: number, usdPerBtc: number, decimals: number, slippageBps: number): bigint {
  const usd = (sats / 1e8) * usdPerBtc * (1 - slippageBps / 10_000);
  return BigInt(Math.floor(usd * 10 ** decimals));
}

/** STK-06: scales a token amount down when its quote needs more sats than allowed. */
export function scaleTokens(tokens: bigint, quotedSats: number, allowedSats: number): bigint {
  if (quotedSats <= allowedSats || quotedSats <= 0) return tokens;
  return (tokens * BigInt(Math.max(0, allowedSats))) / BigInt(quotedSats);
}

/** NUM-18: wait before the next conversion try after `failures` failures in a row (1 = the first). */
export function retryDelaySecs(failures: number): number {
  if (failures <= 0) return 0;
  return Math.min(CONVERSION_RETRY_MAX_SECS, CONVERSION_RETRY_FIRST_SECS * 2 ** (failures - 1));
}

/** STK-07: the first failure in a row is quiet (Spark may still be settling a payment). */
export function failureShown(failuresInARow: number): boolean {
  return failuresInARow > CONVERSION_QUIET_FAILURES;
}

/** USD cents → sats at `usdPerBtc`, rounded down. */
export function usdCentsToSats(usdCents: number, usdPerBtc: number | undefined): number {
  if (!(usdCents > 0) || !usdPerBtc) return 0;
  return Math.floor((usdCents / 100 / usdPerBtc) * 1e8);
}

export type CashoutSource =
  /** STK-09: the USD balance covers it; the SDK converts what the payment needs. */
  | { kind: "stable" }
  /** STK-10, no USD: paid from sats. */
  | { kind: "sats" }
  /** STK-10, some USD but not enough: all USD becomes sats first, the rest comes from the stack. */
  | { kind: "both"; usdCents: number; stackSats: number };

/** STK-09/STK-10: where a cash-out of `amountSats` is paid from. USD first. */
export function cashoutSource(o: { amountSats: number; satsBalance: number; stackSats: number; stableUsdCents: number; usdPerBtc: number | undefined }): CashoutSource {
  const usdSats = usdCentsToSats(o.stableUsdCents, o.usdPerBtc);
  if (o.stableUsdCents <= 0) return { kind: "sats" };
  if (usdSats >= o.amountSats) return { kind: "stable" };
  const free = Math.max(0, o.satsBalance - o.stackSats);
  return { kind: "both", usdCents: o.stableUsdCents, stackSats: Math.max(0, o.amountSats - usdSats - free) };
}

/** STK-10: sats a sats-paid send takes from the stack (amount + fee beyond the free sats). */
export function stackUsed(o: { amountSats: number; feeSats: number; satsBalance: number; stackSats: number }): number {
  const free = Math.max(0, o.satsBalance - o.stackSats);
  return Math.max(0, Math.min(o.stackSats, o.amountSats + o.feeSats - free));
}
