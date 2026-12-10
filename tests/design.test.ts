/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { cashoutBack, logoutBack, posBack, settingsBack } from "../src/ui/backRules.ts";
import { businessName } from "../src/ui/businessName.ts";
import { addressName } from "../src/settings/addressName.ts";
import { lastMonthRange } from "../src/ledger/csv.ts";
import { stackLine, timeOfDay } from "../src/ui/walletText.ts";
import { formatEur, satsToEurCents } from "../src/pos/convert.ts";
import { contrastRatio } from "../src/ui/contrast.ts";
import { TEXT_PAIRS } from "../src/ui/theme.ts";

test("DES-12 POS: back cancels an open invoice, starts a new sale after one, leaves from the keypad", () => {
  assert.equal(posBack("invoice"), "cancel");
  assert.equal(posBack("done"), "new-sale");
  assert.equal(posBack("keypad"), "leave");
});

test("DES-12 Cash out: back goes one step, and nothing while the payment is being sent", () => {
  assert.equal(cashoutBack("confirm", false), "amount");
  assert.equal(cashoutBack("both", false), "amount");
  assert.equal(cashoutBack("amount", false), "target");
  assert.equal(cashoutBack("target", false), "leave");
  assert.equal(cashoutBack("result", false), "leave");
  for (const s of ["target", "amount", "both", "confirm", "result"] as const) assert.equal(cashoutBack(s, true), "stay");
});

test("DES-12 Log out: each step goes back to the one before; nothing while deleting", () => {
  assert.equal(logoutBack("confirm", false), "csv");
  assert.equal(logoutBack("csv", false), "check");
  assert.equal(logoutBack("check", false), "warn");
  assert.equal(logoutBack("warn", false), "leave");
  assert.equal(logoutBack("confirm", true), "stay");
});

test("DES-12 Settings: an open danger-zone confirm closes first", () => {
  assert.equal(settingsBack(true, false), "close");
  assert.equal(settingsBack(false, false), "leave");
  assert.equal(settingsBack(true, true), "stay");
});

test("DES-07 the business name is the part of the address before the @", () => {
  assert.equal(businessName("yourcafe@breez.tips"), "yourcafe");
  assert.equal(businessName(" padaria-sol@example.com"), "padaria-sol");
  assert.equal(businessName("no-at-sign"), "no-at-sign");
  assert.equal(businessName("@breez.tips"), null);
  assert.equal(businessName(null), null);
  assert.equal(businessName(""), null);
});

test("DES-02 every text colour on its background is at least 4.5:1", () => {
  assert.ok(Math.abs(contrastRatio("#000000", "#ffffff") - 21) < 1e-9);
  for (const [name, fg, bg] of TEXT_PAIRS) {
    const r = contrastRatio(fg, bg);
    assert.ok(r >= 4.5, `${name}: ${fg} on ${bg} is ${r.toFixed(2)}:1`);
  }
});

test("DES-22 the business name becomes a LUD-16 address name", () => {
  assert.equal(addressName("Padaria Sol"), "padaria-sol");
  assert.equal(addressName("Joe's Café"), "joes-cafe");
  assert.equal(addressName("  Bar   do  Mar  "), "bar-do-mar");
  assert.equal(addressName("café_42.madeira"), "cafe_42.madeira");
  assert.equal(addressName("--Ola!--"), "ola");
  assert.equal(addressName("€€€"), "");
});

test("DES-18 Last month: the calendar month before today's", () => {
  assert.deepEqual(lastMonthRange("2026-12-10T18:00:00+00:00"), { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(lastMonthRange("2027-01-05T09:00:00+00:00"), { from: "2026-12-01", to: "2026-12-31" });
  assert.deepEqual(lastMonthRange("2028-03-01T09:00:00+00:00"), { from: "2028-02-01", to: "2028-02-29" });
});

test("DES-16 the stack line shows its euro value; DES-20 times are 24-hour in Madeira", () => {
  assert.equal(stackLine(11489, 45000), `Stack: 11,489 sats ≈ €${formatEur(satsToEurCents(11489, 45000))}`);
  assert.equal(stackLine(0, undefined), "Stack: 0 sats");
  // 2026-12-10 17:04:30 UTC is 17:04 in Madeira (UTC+0 in winter); 2026-07-01 17:04 UTC is 18:04 (UTC+1).
  assert.equal(timeOfDay(Date.UTC(2026, 11, 10, 17, 4, 30)), "17:04");
  assert.equal(timeOfDay(Date.UTC(2026, 6, 1, 17, 4, 0)), "18:04");
});
