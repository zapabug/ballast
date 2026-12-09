/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { allAmountSats, batchSales, failedCashout, parseEurCents, parseSats, sendingCashout, sentCashout, targetLabel } from "../src/cashout/rules.ts";
import { CASHOUT_ALL_RESERVE_PERCENT } from "../src/config/numbers.ts";
import { draftSale, invoiced, paid } from "../src/ledger/rules.ts";

const T0 = Date.UTC(2026, 10, 13, 15, 0, 0);
const sale = (id: string) =>
  invoiced(draftSale({ saleId: id, nowMs: T0, label: "", amountEurCents: 100, sats: 1597, eurPerBtc: 62638, rateFetchedAtMs: T0 }), `h-${id}`, T0 / 1000 + 300);

const sending = () =>
  sendingCashout({
    cashoutId: "c1", nowMs: T0, kind: "bolt11", label: "lnbc10u1pjx…a8f3kq", amountSats: 3000, amountEurCents: 188,
    eurPerBtc: 62638, feeSats: 3, stableConvertedUsdCents: 207, paymentHash: "ph",
  });

test("target label: saved name, address, or invoice 12 + 6 (docs/06)", () => {
  const inv = "lnbc1" + "x".repeat(200) + "abcdef";
  assert.equal(targetLabel({ kind: "bolt11", bolt11: inv }), `${inv.slice(0, 12)}…abcdef`);
  assert.equal(targetLabel({ kind: "lnurl", display: "shop@bringin.example" }), "shop@bringin.example");
  assert.equal(targetLabel({ kind: "bolt11", bolt11: inv }, " Kraken "), "Kraken");
});

test("CSH-05: record starts at sending, ends sent or failed", () => {
  const c = sending();
  assert.equal(c.status, "sending");
  assert.equal(c.created_at, "2026-11-13T15:00:00+00:00");
  assert.equal(c.rate_eur_per_btc, "62638.00");
  assert.equal(sentCashout(c, 4).status, "sent");
  assert.equal(sentCashout(c, 4).fee_sats, 4);
  const f = failedCashout(c, "invoice expired");
  assert.equal(f.status, "failed");
  assert.equal(f.error, "invoice expired");
});

test("BEH-08/09: sent batches unbatched paid sales only; failed batches none", () => {
  const sales = [
    paid(sale("a"), T0 + 1000),
    paid(sale("b"), T0 + 2000),
    sale("open"),
    { ...paid(sale("old"), T0), cashout_id: "c0" },
  ];
  const batched = batchSales(sales, sentCashout(sending(), 3));
  assert.deepEqual(batched.map((s) => s.sale_id).sort(), ["a", "b"]);
  assert.ok(batched.every((s) => s.cashout_id === "c1"));
  assert.deepEqual(batchSales(sales, failedCashout(sending(), "x")), []);
  assert.deepEqual(batchSales(sales, sending()), []);
});

test("CA-03 All keeps the NUM-16 reserve back", () => {
  // sats only: 5% of 5000 stays for fees
  assert.equal(allAmountSats(5000, 0, 69259, CASHOUT_ALL_RESERVE_PERCENT), 4750);
  // no USD rate: the stable part can't be valued, only sats count
  assert.equal(allAmountSats(5000, 1000, undefined, CASHOUT_ALL_RESERVE_PERCENT), 4750);
  // stable only: $10 at 69,259 USD/BTC, less 5%, rounded down
  assert.equal(allAmountSats(0, 1000, 69259, CASHOUT_ALL_RESERVE_PERCENT), Math.floor((10 / 69259) * 1e8 * 0.95));
  // both: the reserve is taken from the total, not per part
  assert.equal(allAmountSats(2000, 1000, 69259, CASHOUT_ALL_RESERVE_PERCENT), Math.floor((2000 + (10 / 69259) * 1e8) * 0.95));
  // empty wallet
  assert.equal(allAmountSats(0, 0, 69259, CASHOUT_ALL_RESERVE_PERCENT), 0);
  // never the whole balance (the bug CA-03 fixes)
  assert.ok(allAmountSats(5000, 0, 69259, CASHOUT_ALL_RESERVE_PERCENT) < 5000);
});

test("CA-03 All is capped at a Lightning address's maximum", () => {
  assert.equal(allAmountSats(100_000, 0, 69259, CASHOUT_ALL_RESERVE_PERCENT, 50_000), 50_000);
  assert.equal(allAmountSats(10_000, 0, 69259, CASHOUT_ALL_RESERVE_PERCENT, 50_000), 9500);
});

test("CA-01 amount entry in EUR or sats", () => {
  assert.equal(parseEurCents("12"), 1200);
  assert.equal(parseEurCents("12.3"), 1230);
  assert.equal(parseEurCents(" 12,34 "), 1234);
  assert.equal(parseEurCents("12.345"), null);
  assert.equal(parseEurCents("abc"), null);
  assert.equal(parseEurCents(""), null);
  assert.equal(parseSats("2500"), 2500);
  assert.equal(parseSats(" 2500 "), 2500);
  assert.equal(parseSats("25.5"), null);
  assert.equal(parseSats("-5"), null);
  assert.equal(parseSats(""), null);
});
