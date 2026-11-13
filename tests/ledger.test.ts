/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { cancelled, dayTotal, draftSale, expireIfDue, invoiced, paid } from "../src/ledger/rules.ts";
import { isoInZone } from "../src/ledger/time.ts";

const T0 = Date.UTC(2026, 10, 13, 14, 2, 5); // 13 Nov 2026 14:02:05 UTC (Madeira = UTC+0 in winter)
const base = () =>
  draftSale({ saleId: "s1", nowMs: T0, label: " Coffee ", amountEurCents: 50, sats: 799, eurPerBtc: 62638, rateFetchedAtMs: T0 - 30_000 });

test("NUM-13 times carry the Madeira offset (winter +00:00, summer +01:00)", () => {
  assert.equal(isoInZone(T0), "2026-11-13T14:02:05+00:00");
  assert.equal(isoInZone(Date.UTC(2026, 6, 1, 12, 0, 0)), "2026-07-01T13:00:00+01:00");
});

test("a draft keeps the label trimmed, the rate with 2 decimals and the rate time", () => {
  const s = base();
  assert.equal(s.label, "Coffee");
  assert.equal(s.rate_eur_per_btc, "62638.00");
  assert.equal(s.rate_time, "2026-11-13T14:01:35+00:00");
  assert.equal(s.status, "draft");
});

test("invoiced → paid on time is not late (BEH-04)", () => {
  const s = paid(invoiced(base(), "hash", T0 / 1000 + 300), T0 + 60_000);
  assert.equal(s.status, "paid");
  assert.equal(s.late, false);
  assert.equal(s.paid_at, "2026-11-13T14:03:05+00:00");
});

test("expiry (BEH-05) and late payment after expiry or cancel (BEH-07)", () => {
  const inv = invoiced(base(), "hash", T0 / 1000 + 300);
  assert.equal(expireIfDue(inv, T0 / 1000 + 299).status, "invoiced");
  const exp = expireIfDue(inv, T0 / 1000 + 300);
  assert.equal(exp.status, "expired");
  assert.equal(paid(exp, T0 + 400_000).late, true);
  const can = cancelled(inv);
  assert.equal(can.status, "cancelled");
  assert.equal(paid(can, T0 + 10_000).late, true);
  assert.throws(() => paid(base(), T0));
});

test("day total counts paid sales only (BEH-05)", () => {
  const inv = invoiced(base(), "h", T0 / 1000 + 300);
  const sales = [
    paid(inv, T0 + 1000),
    { ...expireIfDue(inv, T0 / 1000 + 301), sale_id: "s2" },
    { ...cancelled(inv), sale_id: "s3" },
  ];
  assert.deepEqual(dayTotal(sales, "2026-11-13"), { count: 1, eurCents: 50, sats: 799 });
  assert.deepEqual(dayTotal(sales, "2026-11-14"), { count: 0, eurCents: 0, sats: 0 });
});
