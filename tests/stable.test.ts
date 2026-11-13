/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { effectiveThresholdSats, prefillThresholdEurCents, thresholdEurToSats, tokenToUsdCents, usdCentsToEurCents } from "../src/stable/math.ts";

const { eurPerBtc, usdPerBtc } = JSON.parse(readFileSync(new URL("./fixtures/rate-eur.json", import.meta.url), "utf8")) as { eurPerBtc: number; usdPerBtc: number };

test("threshold EUR → sats uses the POS rounding", () => {
  const sats = thresholdEurToSats(2000, eurPerBtc);
  assert.ok(sats >= (20 / eurPerBtc) * 1e8 && sats - (20 / eurPerBtc) * 1e8 < 1);
});

test("STB-02: the protocol minimum wins over a lower threshold", () => {
  assert.equal(effectiveThresholdSats(500, 1000), 1000);
  assert.equal(effectiveThresholdSats(5000, 1000), 5000);
  assert.equal(effectiveThresholdSats(undefined, 1000), 1000);
  assert.equal(effectiveThresholdSats(700, undefined), 700);
});

test("prefill rounds the minimum up to a whole euro, at least €1", () => {
  assert.equal(prefillThresholdEurCents(1, eurPerBtc), 100);
  const cents = prefillThresholdEurCents(10_000, eurPerBtc); // ~€6.26 at the fixture rate
  assert.equal(cents % 100, 0);
  assert.ok(cents >= (10_000 / 1e8) * eurPerBtc * 100);
});

test("token units → USD cents", () => {
  assert.equal(tokenToUsdCents(12_345_678n, 6), 1234); // 12.345678 USD
  assert.equal(tokenToUsdCents(1234n, 2), 1234);
  assert.equal(tokenToUsdCents(12n, 0), 1200);
  assert.equal(usdCentsToEurCents(1000, eurPerBtc, usdPerBtc), Math.round((1000 * eurPerBtc) / usdPerBtc));
});
