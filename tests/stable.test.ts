/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tokenToUsdCents, usdCentsToEurCents } from "../src/stable/math.ts";

const { eurPerBtc, usdPerBtc } = JSON.parse(readFileSync(new URL("./fixtures/rate-eur.json", import.meta.url), "utf8")) as { eurPerBtc: number; usdPerBtc: number };

test("token units → USD cents", () => {
  assert.equal(tokenToUsdCents(12_345_678n, 6), 1234); // 12.345678 USD
  assert.equal(tokenToUsdCents(1234n, 2), 1234);
  assert.equal(tokenToUsdCents(12n, 0), 1200);
  assert.equal(usdCentsToEurCents(1000, eurPerBtc, usdPerBtc), Math.round((1000 * eurPerBtc) / usdPerBtc));
});
