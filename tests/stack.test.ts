/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  cashoutSource,
  clampStack,
  convertibleSats,
  initialStack,
  mayClamp,
  maxQuoteSats,
  monthOf,
  retryDelaySecs,
  failureShown,
  rollMonth,
  scaleTokens,
  sortIncoming,
  stackUsed,
  syncedThisSession,
  tokensForSats,
  usdCentsToSats,
  type SortablePayment,
} from "../src/stack/rules.ts";
import { satsToEurCents } from "../src/pos/convert.ts";
import { CONVERSION_RETRY_FIRST_SECS, CONVERSION_RETRY_MAX_SECS, STABLE_MAX_SLIPPAGE_BPS } from "../src/config/numbers.ts";

const { eurPerBtc, usdPerBtc } = JSON.parse(readFileSync(new URL("./fixtures/rate-eur.json", import.meta.url), "utf8")) as { eurPerBtc: number; usdPerBtc: number };

// 2026-12-10 12:00 UTC (Madeira is UTC+0 in December).
const DEC10 = Date.UTC(2026, 11, 10, 12, 0, 0) / 1000;
const JAN01 = Date.UTC(2027, 0, 1, 0, 30, 0) / 1000;

const pay = (id: string, ts: number, amountSats: number, extra: Partial<SortablePayment> = {}): SortablePayment => ({
  id, direction: "receive", status: "completed", method: "lightning", amountSats, timestamp: ts, ...extra,
});

/** Sats worth about `eur` euros at the fixture rate. */
const satsFor = (eurCents: number) => Math.round((eurCents / 100 / eurPerBtc) * 1e8);

test("STK-05 a new wallet's sats become the stack; sorting starts now", () => {
  const s = initialStack({ stableOn: true, targetEurCents: 2000, satsBalance: 1234, nowSecs: DEC10 });
  assert.equal(s.stackSats, 1234);
  assert.equal(s.month, "2026-12");
  assert.equal(s.monthEurCents, 0);
  assert.equal(s.sortFrom, DEC10);
});

test("STK-04 payments stack until the month's target; the crossing payment stacks whole", () => {
  const s0 = initialStack({ stableOn: true, targetEurCents: 2000, satsBalance: 0, nowSecs: DEC10 });
  const a = pay("a", DEC10 + 10, satsFor(1500)); // €15: below €20 → stack
  const b = pay("b", DEC10 + 20, satsFor(5000)); // €50: crosses → stacks whole
  const c = pay("c", DEC10 + 30, satsFor(500)); // target reached → stable
  const r = sortIncoming(s0, [c, a, b], eurPerBtc); // any order in, oldest first out
  assert.deepEqual(r.sorted.map((x) => [x.id, x.to]), [["a", "stack"], ["b", "stack"], ["c", "stable"]]);
  assert.equal(r.state.stackSats, a.amountSats + b.amountSats);
  assert.equal(r.state.monthEurCents, satsToEurCents(a.amountSats, eurPerBtc) + satsToEurCents(b.amountSats, eurPerBtc));
  assert.equal(r.pending, false);
});

test("STK-03 a €0 target: everything comes in as stable", () => {
  const s0 = initialStack({ stableOn: true, targetEurCents: 0, satsBalance: 0, nowSecs: DEC10 });
  const r = sortIncoming(s0, [pay("a", DEC10 + 1, 5000)], eurPerBtc);
  assert.equal(r.sorted[0]?.to, "stable");
  assert.equal(r.state.stackSats, 0);
});

test("STK-02 Stable off: every payment stays sats", () => {
  const s0 = initialStack({ stableOn: false, targetEurCents: 0, satsBalance: 0, nowSecs: DEC10 });
  const r = sortIncoming(s0, [pay("a", DEC10 + 1, 5000), pay("b", DEC10 + 2, 7000)], eurPerBtc);
  assert.deepEqual(r.sorted.map((x) => x.to), ["stack", "stack"]);
  assert.equal(r.state.stackSats, 12_000);
});

test("STK-04 a new month starts at €0 (Atlantic/Madeira)", () => {
  assert.equal(monthOf(DEC10), "2026-12");
  assert.equal(monthOf(JAN01), "2027-01");
  const s0 = { ...initialStack({ stableOn: true, targetEurCents: 2000, satsBalance: 0, nowSecs: DEC10 }), monthEurCents: 2500 };
  const late = sortIncoming(s0, [pay("dec", DEC10 + 5, 1000)], eurPerBtc);
  assert.equal(late.sorted[0]?.to, "stable"); // December's stack is full
  const jan = sortIncoming(late.state, [pay("jan", JAN01, 1000)], eurPerBtc);
  assert.equal(jan.sorted[0]?.to, "stack");
  assert.equal(jan.state.month, "2027-01");
  assert.equal(rollMonth(s0, JAN01).monthEurCents, 0);
  assert.equal(rollMonth(s0, DEC10 + 99).monthEurCents, 2500);
});

test("STK-04 only completed Lightning receives are sorted, each once; conversions and tokens never", () => {
  const s0 = initialStack({ stableOn: true, targetEurCents: 100_000, satsBalance: 0, nowSecs: DEC10 });
  const r1 = sortIncoming(
    s0,
    [
      pay("old", DEC10 - 1, 999), // before sortFrom
      pay("sent", DEC10 + 1, 999, { direction: "send" }),
      pay("tok", DEC10 + 2, 999, { method: "token" }),
      pay("conv", DEC10 + 3, 999, { method: "spark", conversion: "completed" }),
      pay("ok", DEC10 + 4, 1000),
      pay("wait", DEC10 + 5, 2000, { status: "pending" }),
    ],
    eurPerBtc,
  );
  assert.deepEqual(r1.sorted.map((x) => x.id), ["ok"]);
  assert.equal(r1.pending, true);
  assert.equal(r1.state.sortFrom, DEC10 + 4, "never moves past a pending payment");
  const r2 = sortIncoming(r1.state, [pay("ok", DEC10 + 4, 1000), pay("wait", DEC10 + 5, 2000)], eurPerBtc);
  assert.deepEqual(r2.sorted.map((x) => x.id), ["wait"], "ok isn't sorted twice");
  assert.equal(r2.state.stackSats, 3000);
  assert.equal(r2.pending, false);
});

test("STK-05 the stack drops to the sats balance when sats are spent", () => {
  const s = { ...initialStack({ stableOn: true, targetEurCents: 0, satsBalance: 5000, nowSecs: DEC10 }) };
  assert.equal(clampStack(s, 3000).stackSats, 3000);
  assert.equal(clampStack(s, 9000).stackSats, 5000);
});

test("STK-05 the stack waits for Breez's first sync since connect", () => {
  const connectedAtMs = DEC10 * 1000 + 500;
  // A restored wallet: no sync yet with this storage.
  assert.equal(syncedThisSession({ syncEventSeen: false, lastSyncedAtSecs: undefined, connectedAtMs }), false);
  // A relaunch: Breez keeps the last sync time from the earlier session.
  assert.equal(syncedThisSession({ syncEventSeen: false, lastSyncedAtSecs: DEC10 - 3600, connectedAtMs }), false);
  // The first sync ended (its event, or a sync time from this session, even within the same second).
  assert.equal(syncedThisSession({ syncEventSeen: true, lastSyncedAtSecs: undefined, connectedAtMs }), true);
  assert.equal(syncedThisSession({ syncEventSeen: false, lastSyncedAtSecs: DEC10, connectedAtMs }), true);
});

test("STK-05 no trim while a payment is made or a sent payment is pending", () => {
  assert.equal(mayClamp({ holds: 0, pendingSend: false }), true);
  assert.equal(mayClamp({ holds: 1, pendingSend: false }), false);
  assert.equal(mayClamp({ holds: 0, pendingSend: true }), false);
});

test("STK-06 only sats above the stack convert, and only from the SDK's minimum", () => {
  assert.equal(convertibleSats({ stableOn: true, satsBalance: 10_000, stackSats: 4000, minSats: 1000 }), 6000);
  assert.equal(convertibleSats({ stableOn: true, satsBalance: 4500, stackSats: 4000, minSats: 1000 }), 0);
  assert.equal(convertibleSats({ stableOn: false, satsBalance: 10_000, stackSats: 0, minSats: 1000 }), 0);
  assert.equal(convertibleSats({ stableOn: true, satsBalance: 3000, stackSats: 4000, minSats: undefined }), 0);
});

test("STK-06 a quote never takes from the stack: slippage kept back, tokens scaled down", () => {
  assert.equal(maxQuoteSats(10_000, STABLE_MAX_SLIPPAGE_BPS), 9990);
  const tokens = tokensForSats(10_000, usdPerBtc, 6, STABLE_MAX_SLIPPAGE_BPS);
  // 10,000 sats at the fixture rate ≈ $6.93 → about 6.9 million base units of a 6-decimal token.
  assert.ok(tokens > 6_900_000n && tokens < 6_930_000n);
  assert.equal(scaleTokens(tokens, 9000, 9990), tokens, "a quote within the limit is kept");
  assert.equal(scaleTokens(1_000_000n, 11_000, 9990), 908_181n);
});

test("NUM-18 retries: 30 s, doubling, at most 1 h", () => {
  assert.equal(retryDelaySecs(1), CONVERSION_RETRY_FIRST_SECS);
  assert.equal(retryDelaySecs(2), CONVERSION_RETRY_FIRST_SECS * 2);
  assert.equal(retryDelaySecs(20), CONVERSION_RETRY_MAX_SECS);
});

test("STK-07 the first failure in a row is quiet, the second shows", () => {
  assert.equal(failureShown(1), false);
  assert.equal(failureShown(2), true);
  assert.equal(failureShown(5), true);
});

test("STK-09/STK-10 cash-out pays from USD first, then the stack", () => {
  const usd = 1000; // $10
  const usdSats = usdCentsToSats(usd, usdPerBtc);
  assert.deepEqual(cashoutSource({ amountSats: usdSats - 100, satsBalance: 5000, stackSats: 5000, stableUsdCents: usd, usdPerBtc }), { kind: "stable" });
  assert.deepEqual(cashoutSource({ amountSats: 3000, satsBalance: 5000, stackSats: 5000, stableUsdCents: 0, usdPerBtc }), { kind: "sats" });
  assert.deepEqual(cashoutSource({ amountSats: usdSats + 2000, satsBalance: 5000, stackSats: 4500, stableUsdCents: usd, usdPerBtc }), {
    kind: "both",
    usdCents: usd,
    stackSats: 1500, // 500 free sats first, then 1,500 from the stack
  });
  assert.equal(stackUsed({ amountSats: 3000, feeSats: 10, satsBalance: 5000, stackSats: 4000 }), 2010);
  assert.equal(stackUsed({ amountSats: 500, feeSats: 10, satsBalance: 5000, stackSats: 4000 }), 0);
});
