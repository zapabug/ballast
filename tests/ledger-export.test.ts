/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { cashoutsCsv, currentMonthRange, salesCsv } from "../src/ledger/csv.ts";
import { cashoutCheck } from "../src/ledger/totals.ts";
import { restoredSale } from "../src/ledger/restore.ts";
import { draftSale, invoiced, paid } from "../src/ledger/rules.ts";
import { batchSales, sendingCashout, sentCashout } from "../src/cashout/rules.ts";
import { CASHOUT_FIELDS, SALE_FIELDS } from "../src/ledger/types.ts";

const T0 = Date.UTC(2026, 10, 13, 9, 30, 0);
const mk = (id: string, cents: number, label: string, ms = T0) =>
  paid(invoiced(draftSale({ saleId: id, nowMs: ms, label, amountEurCents: cents, sats: cents * 16, eurPerBtc: 62638, rateFetchedAtMs: ms }), `hash-${id}`, ms / 1000 + 300), ms + 5000);

test("M5-EC1: CSV headers are exactly the docs/06 fields in order", () => {
  const s = salesCsv([mk("a", 50, "Coffee")], "2026-11-01", "2026-11-30").text.split("\r\n")[0];
  assert.equal(s, SALE_FIELDS.join(","));
  const c = cashoutsCsv([], "2026-11-01", "2026-11-30").text.split("\r\n")[0];
  assert.equal(c, CASHOUT_FIELDS.join(","));
});

test("LED-05: EUR as 12.34, commas quoted, extra stored fields dropped", () => {
  const { text, name } = salesCsv([mk("a", 1234, 'Tosta, "mista"')], "2026-11-01", "2026-11-30");
  assert.equal(name, "sales-2026-11-01-2026-11-30.csv");
  const row = text.split("\r\n")[1]!;
  assert.ok(row.includes(",12.34,"));
  assert.ok(row.includes('"Tosta, ""mista"""'));
  assert.ok(!text.includes("expires_at"));
});

test("date range filters by Madeira day, inclusive", () => {
  const sales = [mk("in", 100, ""), mk("out", 100, "", Date.UTC(2026, 9, 31, 23, 0, 0))];
  const rows = salesCsv(sales, "2026-11-01", "2026-11-30").text.trim().split("\r\n");
  assert.equal(rows.length, 2);
  assert.deepEqual(currentMonthRange("2026-11-13T10:00:00+00:00"), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(currentMonthRange("2028-02-03T10:00:00+00:00"), { from: "2028-02-01", to: "2028-02-29" });
});

test("M5-EC2 / LED-08: no invoice, seed or key text in the CSV", () => {
  const out = sentCashout(
    sendingCashout({ cashoutId: "c1", nowMs: T0, kind: "bolt11", label: "lnbc10u1pjxz…a8f3kq", amountSats: 1000, amountEurCents: 63, eurPerBtc: 62638, feeSats: 1, stableConvertedUsdCents: 0, paymentHash: "ph" }),
    1,
  );
  const text = cashoutsCsv([out], "2026-11-01", "2026-11-30").text + salesCsv([mk("a", 50, "x")], "2026-11-01", "2026-11-30").text;
  assert.ok(!/lnbc[0-9a-z]{30,}/i.test(text), "no full invoice");
});

test("LED-07: totals check shows the drift", () => {
  const sales = [mk("a", 300, ""), mk("b", 200, "")];
  const c = sentCashout(
    sendingCashout({ cashoutId: "c1", nowMs: T0 + 60_000, kind: "lightning_address", label: "shop@x", amountSats: 8000, amountEurCents: 490, eurPerBtc: 61250, feeSats: 2, stableConvertedUsdCents: 560, paymentHash: "p" }),
    2,
  );
  const batched = batchSales(sales, c);
  assert.deepEqual(cashoutCheck(c, batched), { cashoutId: "c1", salesCount: 2, salesEurCents: 500, cashoutEurCents: 490, driftEurCents: -10 });
});

test("LED-09: restore rebuilds a paid sale from an invoice description", () => {
  const s = restoredSale(
    { id: "p1", direction: "receive", status: "completed", amountSats: 799, feesSats: 0, method: "lightning", timestamp: T0 / 1000, paymentHash: "h", description: "Coffee · €0.50" },
    "r1",
  );
  assert.ok(s);
  assert.equal(s.label, "Coffee");
  assert.equal(s.amount_eur_cents, 50);
  assert.equal(s.rate_source, "restored");
  assert.equal(s.rate_eur_per_btc, ((0.5 / 799) * 1e8).toFixed(2));
  assert.equal(s.status, "paid");
  assert.equal(restoredSale({ id: "p2", direction: "receive", status: "completed", amountSats: 5, feesSats: 0, method: "lightning", timestamp: 1, paymentHash: "h2", description: "a zap" }, "r2"), null);
  assert.equal(restoredSale({ id: "p3", direction: "send", status: "completed", amountSats: 5, feesSats: 0, method: "lightning", timestamp: 1, paymentHash: "h3", description: "€1.00" }, "r3"), null);
});
