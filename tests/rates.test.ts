/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { rateIsFresh } from "../src/rates/fresh.ts";
import { RATE_MAX_AGE_SECS } from "../src/config/numbers.ts";

test("NUM-04: a rate older than the max age blocks charging", () => {
  const now = 1_800_000_000_000;
  assert.equal(rateIsFresh(null, now), false);
  assert.equal(rateIsFresh({ eurPerBtc: 62638, fetchedAtMs: now - RATE_MAX_AGE_SECS * 1000 }, now), true);
  assert.equal(rateIsFresh({ eurPerBtc: 62638, fetchedAtMs: now - RATE_MAX_AGE_SECS * 1000 - 1 }, now), false);
});
