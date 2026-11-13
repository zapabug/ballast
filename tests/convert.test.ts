/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eurCentsToSats, formatEur, invoiceDescription, keypadToCents, parseInvoiceDescription, satsToEurCents } from "../src/pos/convert.ts";

// M2-EC1: a real EUR/BTC rate captured from a public source (see the fixture's note).
const fixture = JSON.parse(readFileSync(new URL("./fixtures/rate-eur.json", import.meta.url), "utf8")) as { eurPerBtc: number };
const rate = fixture.eurPerBtc;

test("EUR → sats is rounded up (NUM-05)", () => {
  const sats = eurCentsToSats(50, rate);
  const exact = (0.5 / rate) * 1e8;
  assert.equal(sats, Math.ceil(exact - 1e-9));
  assert.ok(sats >= exact);
  assert.ok(sats - exact < 1);
});

test("rounding never under-charges across many amounts", () => {
  for (let cents = 1; cents <= 20_000; cents += 7) {
    const sats = eurCentsToSats(cents, rate);
    assert.ok(satsToEurCents(sats, rate) >= cents, `cents ${cents}`);
    assert.ok(eurCentsToSats(cents, rate) - (cents / 100 / rate) * 1e8 < 1 + 1e-6);
  }
});

test("bad inputs are refused", () => {
  assert.throws(() => eurCentsToSats(0, rate));
  assert.throws(() => eurCentsToSats(10.5, rate));
  assert.throws(() => eurCentsToSats(10, 0));
  assert.throws(() => eurCentsToSats(10, Number.NaN));
});

test("description format POS-05 round-trips", () => {
  assert.equal(invoiceDescription("Coffee", 50), "Coffee · €0.50");
  assert.equal(invoiceDescription("  ", 1234), "€12.34");
  assert.deepEqual(parseInvoiceDescription("Coffee · €0.50"), { label: "Coffee", amountEurCents: 50 });
  assert.deepEqual(parseInvoiceDescription("€12.34"), { label: "", amountEurCents: 1234 });
  assert.equal(parseInvoiceDescription("something else"), null);
});

test("keypad digits fill from the right", () => {
  assert.equal(keypadToCents(""), 0);
  assert.equal(keypadToCents("5"), 5);
  assert.equal(keypadToCents("050"), 50);
  assert.equal(keypadToCents("1234"), 1234);
  assert.equal(formatEur(5), "0.05");
  assert.equal(formatEur(1234), "12.34");
});
