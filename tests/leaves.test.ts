/// <reference types="node" />
// feat-stack Part D: waiting for Breez's leaf reorganizing (STK-16) and the one retry (STK-17).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  convertAllToSatsWhenLeavesFree,
  createLeavesGate,
  isLeavesBusyError,
  payWhenLeavesFree,
  sendWhenLeavesFree,
} from "../src/wallet/leaves.ts";
import type { Balances, PaySource, PreparedSend, SendTarget, WalletPayment } from "../src/wallet/adapter.ts";

/** The shape Breez's React Native error has: the type in message, the reason in inner. */
const leavesError = () =>
  Object.assign(new Error("SdkError.SparkError"), { inner: ["Tree service error: generic error: Failed to select leaves after all retries"] });

test("STK-16 the gate: busy from started until it ends, waits end with it or at the limit", async () => {
  const g = createLeavesGate();
  assert.equal(g.busy(), false);
  await g.wait(10_000); // not busy: no wait at all
  g.onStep("started");
  g.onStep("roundCompleted");
  assert.equal(g.busy(), true);
  let ended = false;
  const w = g.wait(10_000).then(() => (ended = true));
  assert.equal(g.onStep("completed"), true, "a running reorganizing just ended");
  await w;
  assert.equal(ended, true);
  assert.equal(g.busy(), false);
  assert.equal(g.onStep("skipped"), false, "nothing was running");

  g.onStep("started");
  const t0 = Date.now();
  await g.wait(30); // NUM-19 passed: pay anyway
  assert.ok(Date.now() - t0 >= 25);
  assert.equal(g.busy(), true);
  g.reset();
  assert.equal(g.busy(), false);
});

test("STK-16/STK-17 a reorganizing that never says it ended stops counting after NUM-19", async () => {
  let t = 1_000;
  const g = createLeavesGate(60_000, () => t);
  g.onStep("started");
  t += 30_000;
  g.onStep("roundCompleted"); // a later round doesn't restart the limit
  assert.equal(g.busy(), true);
  t += 30_001;
  assert.equal(g.busy(), false, "past NUM-19: pay or convert anyway");
  const t0 = Date.now();
  await g.wait(10_000); // no wait left
  assert.ok(Date.now() - t0 < 50);
  assert.equal(g.onStep("completed"), true, "a late end still frees the runner");
});

test("STK-17 only the leaves error is retried, once", async () => {
  assert.equal(isLeavesBusyError(leavesError()), true);
  assert.equal(isLeavesBusyError(new Error("insufficient funds")), false);

  const gate = createLeavesGate();
  const wallet = { leavesBusy: () => gate.busy(), waitForLeaves: (ms: number) => gate.wait(ms) };

  const tries: boolean[] = [];
  const out = await payWhenLeavesFree(wallet, async (retry) => {
    tries.push(retry);
    if (!retry) throw leavesError();
    return "paid";
  });
  assert.equal(out, "paid");
  assert.deepEqual(tries, [false, true]);

  tries.length = 0;
  await assert.rejects(
    payWhenLeavesFree(wallet, async (retry) => {
      tries.push(retry);
      throw new Error("invoice expired");
    }),
    /invoice expired/,
  );
  assert.deepEqual(tries, [false], "other errors aren't retried");

  await assert.rejects(
    payWhenLeavesFree(wallet, async () => {
      throw leavesError();
    }),
    (e: unknown) => isLeavesBusyError(e),
    "the second failure shows",
  );
});

test("STK-16 waits while Breez is reorganizing and says so", async () => {
  const gate = createLeavesGate();
  const wallet = { leavesBusy: () => gate.busy(), waitForLeaves: (ms: number) => gate.wait(ms) };
  gate.onStep("started");
  const shown: boolean[] = [];
  let paidWhileBusy: boolean | null = null;
  const p = payWhenLeavesFree(
    wallet,
    async () => {
      paidWhileBusy = gate.busy();
    },
    (w) => shown.push(w),
  );
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(paidWhileBusy, null, "not paid yet");
  gate.onStep("completed");
  await p;
  assert.equal(paidWhileBusy, false);
  assert.deepEqual(shown, [true, false]);
});

/** A wallet for sendWhenLeavesFree: a USD balance, and a log of what was sent. */
function fakeWallet(opts: { usdDropsOnFail: boolean }) {
  let usd = 1000n;
  let failNext = true;
  const sent: string[] = [];
  const prepared: PaySource[] = [];
  const target = { kind: "bolt11" } as unknown as SendTarget;
  const wallet = {
    leavesBusy: () => false,
    waitForLeaves: async () => {},
    getBalances: async (): Promise<Balances> => ({ sats: 0, stable: { tokenIdentifier: "t", ticker: "USDB", decimals: 6, amount: usd } }),
    send: async (p: PreparedSend): Promise<WalletPayment> => {
      if (failNext) {
        failNext = false;
        if (opts.usdDropsOnFail && p.conversion) usd -= 400n; // the swap went through, the payment didn't
        throw leavesError();
      }
      sent.push(String(p.handle));
      return { id: "x" } as unknown as WalletPayment;
    },
    prepareSend: async (_t: SendTarget, amountSats: number | undefined, from: PaySource = "sats"): Promise<PreparedSend> => {
      prepared.push(from);
      return { target, amountSats: amountSats ?? 0, feeSats: 1, paymentHash: "h", handle: `fresh-${from}` };
    },
  };
  const fromUsd: PreparedSend = { target, amountSats: 500, feeSats: 1, paymentHash: "h", conversion: { tokenIn: 400n, satsOut: 505n, fee: 1n }, handle: "first-stable" };
  return { wallet, sent, prepared, fromUsd };
}

test("STK-17 a USD payment whose USD was already converted is retried from sats", async () => {
  const f = fakeWallet({ usdDropsOnFail: true });
  const recorded: string[] = [];
  await sendWhenLeavesFree(f.wallet, f.fromUsd, { onRetryPrepared: async (fresh) => void recorded.push(String(fresh.handle)) });
  assert.deepEqual(f.prepared, ["sats"], "prepared again from sats");
  assert.deepEqual(f.sent, ["fresh-sats"], "nothing converted twice");
  assert.deepEqual(recorded, ["fresh-sats"], "the cash-out record takes the new payment before it is sent");
});

test("STK-17 a USD payment whose USD is untouched is retried as it was", async () => {
  const f = fakeWallet({ usdDropsOnFail: false });
  const recorded: string[] = [];
  await sendWhenLeavesFree(f.wallet, f.fromUsd, { onRetryPrepared: async (fresh) => void recorded.push(String(fresh.handle)) });
  assert.deepEqual(f.prepared, []);
  assert.deepEqual(f.sent, ["first-stable"]);
  assert.deepEqual(recorded, [], "same payment, same record");
});

test("STK-17 convert all to sats: a retry with no USD left is done", async () => {
  let usd = 1000n;
  let calls = 0;
  const wallet = {
    leavesBusy: () => false,
    waitForLeaves: async () => {},
    getBalances: async (): Promise<Balances> => ({ sats: 0, ...(usd > 0n ? { stable: { tokenIdentifier: "t", ticker: "USDB", decimals: 6, amount: usd } } : {}) }),
    convertAllToSats: async () => {
      calls += 1;
      usd = 0n; // converted, then Breez reports the leaves error
      throw leavesError();
    },
  };
  await convertAllToSatsWhenLeavesFree(wallet);
  assert.equal(calls, 1, "not converted again");
});
