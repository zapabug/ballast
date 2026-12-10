// feat-stack Part D (STK-16, STK-17). After every payment Breez reorganizes the wallet's sats
// ("leaves") in the background; while it runs they can't be spent and a payment fails with
// "Failed to select leaves". The adapters follow it from Breez's AutoOptimization events, and
// every payment Ballast makes waits for it and, after that error, tries once more.
import type { PreparedSend, WalletAdapter, WalletPayment } from "./adapter.ts";
import { errorText } from "../errors.ts";
import { LEAVES_WAIT_MAX_SECS } from "../config/numbers.ts";

/** Breez's AutoOptimization event types (web names; the native adapter maps its tags to these). */
export type OptimizationStep = "started" | "roundCompleted" | "completed" | "cancelled" | "failed" | "skipped";

/** Whether Breez is reorganizing, and a wait for it to end. One per connected wallet. */
export interface LeavesGate {
  /** Reorganizing, for at most NUM-19: past that Breez may have ended it without saying so (STK-16/17). */
  busy(): boolean;
  /** Feeds a Breez event; true when a reorganizing that was running has just ended. */
  onStep(step: OptimizationStep): boolean;
  /** Resolves when Breez is done, after maxMs, or when NUM-19 has passed (STK-16: then pay anyway). */
  wait(maxMs: number): Promise<void>;
  /** On disconnect: nothing runs any more, and every wait ends. */
  reset(): void;
}

export function createLeavesGate(limitMs = LEAVES_WAIT_MAX_SECS * 1000, now: () => number = Date.now): LeavesGate {
  let busy = false;
  /** When the running reorganizing started. */
  let since = 0;
  const waiters = new Set<() => void>();
  const release = () => [...waiters].forEach((done) => done());
  const left = () => (busy ? since + limitMs - now() : 0);
  return {
    busy: () => left() > 0,
    onStep(step) {
      if (step === "started" || step === "roundCompleted") {
        if (!busy) since = now();
        busy = true;
        return false;
      }
      const was = busy;
      busy = false;
      release();
      return was;
    },
    wait(maxMs) {
      if (left() <= 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          waiters.delete(done);
          resolve();
        };
        const timer = setTimeout(done, Math.min(maxMs, left()));
        waiters.add(done);
      });
    },
    reset() {
      busy = false;
      release();
    },
  };
}

export function isLeavesBusyError(e: unknown): boolean {
  return /failed to select leaves/i.test(errorText(e));
}

type Gate = Pick<WalletAdapter, "leavesBusy" | "waitForLeaves">;

/**
 * STK-16/STK-17: wait for Breez, then `attempt(false)`; after "Failed to select leaves", wait
 * again and `attempt(true)` once. `onWaiting` drives "Finishing the last payment…".
 */
export async function payWhenLeavesFree<T>(
  gate: Gate,
  attempt: (retry: boolean) => Promise<T>,
  onWaiting?: (waiting: boolean) => void,
  maxMs = LEAVES_WAIT_MAX_SECS * 1000,
): Promise<T> {
  const wait = async () => {
    if (!gate.leavesBusy()) return;
    onWaiting?.(true);
    try {
      await gate.waitForLeaves(maxMs);
    } finally {
      onWaiting?.(false);
    }
  };
  await wait();
  try {
    return await attempt(false);
  } catch (e) {
    if (!isLeavesBusyError(e)) throw e;
    await wait();
    return attempt(true);
  }
}

export interface PayOptions {
  /** Drives "Finishing the last payment…". */
  onWaiting?: (waiting: boolean) => void;
  /**
   * STK-17: the retry pays from sats with a payment prepared again. A Lightning address gives a
   * new invoice, so the cash-out record takes its payment hash and fee before it is sent.
   */
  onRetryPrepared?: (fresh: PreparedSend) => Promise<void>;
  maxMs?: number;
}

/**
 * Sends a prepared payment with STK-16/STK-17. A payment from USD whose failed try already
 * turned USD into sats is paid from sats on the retry, so nothing is converted twice.
 */
export function sendWhenLeavesFree(
  wallet: Gate & Pick<WalletAdapter, "getBalances" | "send" | "prepareSend">,
  p: PreparedSend,
  opts: PayOptions = {},
): Promise<WalletPayment> {
  let usdBefore: bigint | null = null;
  const usdNow = async () => (await wallet.getBalances()).stable?.amount ?? 0n;
  return payWhenLeavesFree(
    wallet,
    async (retry) => {
      if (!retry) {
        if (p.conversion) usdBefore = await usdNow();
        return wallet.send(p);
      }
      if (usdBefore !== null && (await usdNow()) < usdBefore) {
        const fresh = await wallet.prepareSend(p.target, p.amountSats, "sats");
        await opts.onRetryPrepared?.(fresh);
        return wallet.send(fresh);
      }
      return wallet.send(p);
    },
    opts.onWaiting,
    opts.maxMs,
  );
}

/** The danger-zone and cash-out "all USD to sats" with STK-16/STK-17; a retry with no USD left is done. */
export function convertAllToSatsWhenLeavesFree(
  wallet: Gate & Pick<WalletAdapter, "getBalances" | "convertAllToSats">,
  opts: Pick<PayOptions, "onWaiting" | "maxMs"> = {},
): Promise<void> {
  return payWhenLeavesFree(
    wallet,
    async (retry) => {
      if (retry && !(await wallet.getBalances()).stable?.amount) return;
      await wallet.convertAllToSats();
    },
    opts.onWaiting,
    opts.maxMs,
  );
}
