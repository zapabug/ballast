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
  busy(): boolean;
  /** Feeds a Breez event; true when a reorganizing that was running has just ended. */
  onStep(step: OptimizationStep): boolean;
  /** Resolves when Breez is done, or after maxMs (STK-16: then pay anyway). */
  wait(maxMs: number): Promise<void>;
  /** On disconnect: nothing runs any more, and every wait ends. */
  reset(): void;
}

export function createLeavesGate(): LeavesGate {
  let busy = false;
  const waiters = new Set<() => void>();
  const release = () => [...waiters].forEach((done) => done());
  return {
    busy: () => busy,
    onStep(step) {
      if (step === "started" || step === "roundCompleted") {
        busy = true;
        return false;
      }
      const was = busy;
      busy = false;
      release();
      return was;
    },
    wait(maxMs) {
      if (!busy) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(timer);
          waiters.delete(done);
          resolve();
        };
        const timer = setTimeout(done, maxMs);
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

/**
 * Sends a prepared payment with STK-16/STK-17. A payment from USD whose failed try already
 * turned USD into sats is paid from sats on the retry, so nothing is converted twice.
 */
export function sendWhenLeavesFree(
  wallet: Gate & Pick<WalletAdapter, "getBalances" | "send" | "prepareSend">,
  p: PreparedSend,
  onWaiting?: (waiting: boolean) => void,
  maxMs?: number,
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
      if (usdBefore !== null && (await usdNow()) < usdBefore) return wallet.send(await wallet.prepareSend(p.target, p.amountSats, "sats"));
      return wallet.send(p);
    },
    onWaiting,
    maxMs,
  );
}

/** The danger-zone and cash-out "all USD to sats" with STK-16/STK-17; a retry with no USD left is done. */
export function convertAllToSatsWhenLeavesFree(
  wallet: Gate & Pick<WalletAdapter, "getBalances" | "convertAllToSats">,
  onWaiting?: (waiting: boolean) => void,
  maxMs?: number,
): Promise<void> {
  return payWhenLeavesFree(
    wallet,
    async (retry) => {
      if (retry && !(await wallet.getBalances()).stable?.amount) return;
      await wallet.convertAllToSats();
    },
    onWaiting,
    maxMs,
  );
}
