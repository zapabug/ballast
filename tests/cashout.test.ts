/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { allAmountSats, batchSales, failedCashout, sendingCashout, sentCashout, targetLabel } from "../src/cashout/rules.ts";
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

test("CSH-02 All: sats plus the stable balance less slippage", () => {
  assert.equal(allAmountSats(5000, 0, 69259, 10), 5000);
  assert.equal(allAmountSats(5000, 1000, undefined, 10), 5000);
  const all = allAmountSats(0, 1000, 69259, 10); // $10
  assert.equal(all, Math.floor((10 / 69259) * 1e8 * 0.999));
});
