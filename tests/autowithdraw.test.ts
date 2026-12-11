// feat-auto-withdraw: the pure rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { autoWithdrawDue, autoWithdrawLabel, bareBitcoinAddress, feePercent, feeTooHigh, groupAddress, shortAddress } from "../src/autowithdraw/rules.ts";
import { AUTO_WITHDRAW_MAX_FEE_PERCENT } from "../src/config/numbers.ts";

const on = { on: true, thresholdEurCents: 50_000, address: "bc1qexampleexampleexample7xq7" };

test("AW-02: due only when on and the sats are worth the threshold", () => {
  // 1,000,000 sats at €50,000/BTC = €500.00: exactly the threshold.
  assert.equal(autoWithdrawDue({ setting: on, satsBalance: 1_000_000, eurPerBtc: 50_000 }), true);
  assert.equal(autoWithdrawDue({ setting: on, satsBalance: 999_000, eurPerBtc: 50_000 }), false);
  assert.equal(autoWithdrawDue({ setting: { ...on, on: false }, satsBalance: 5_000_000, eurPerBtc: 50_000 }), false);
  assert.equal(autoWithdrawDue({ setting: null, satsBalance: 5_000_000, eurPerBtc: 50_000 }), false);
  assert.equal(autoWithdrawDue({ setting: { ...on, thresholdEurCents: 0 }, satsBalance: 5_000_000, eurPerBtc: 50_000 }), false);
  assert.equal(autoWithdrawDue({ setting: on, satsBalance: 0, eurPerBtc: 50_000 }), false);
});

test("AW-04: the fee cap is NUM-25", () => {
  assert.equal(AUTO_WITHDRAW_MAX_FEE_PERCENT, 2);
  assert.equal(feeTooHigh(20_000, 1_000_000), false); // exactly 2%
  assert.equal(feeTooHigh(20_001, 1_000_000), true);
  assert.equal(feeTooHigh(1, 0), true);
  assert.equal(feePercent(3_100, 110_000), 2.8);
});

test("AW-01/AW-06: the address shown short, grouped, and as a History label", () => {
  assert.equal(shortAddress(on.address), "bc1q…7xq7");
  assert.equal(groupAddress("bc1qabcdefgh7xq"), "bc1q abcd efgh 7xq");
  assert.equal(autoWithdrawLabel(on.address), "On-chain bc1q…7xq7 (auto)");
});

test("AW-06: an auto-withdraw batches no sales (BEH-08 is for the other withdrawals)", async () => {
  const { batchSales } = await import("../src/cashout/rules.ts");
  const sale = { status: "paid", cashout_id: "" } as unknown as Parameters<typeof batchSales>[0][number];
  const sent = { cashout_id: "x", status: "sent" } as unknown as Parameters<typeof batchSales>[1];
  assert.equal(batchSales([sale], { ...sent, target_kind: "onchain" }).length, 0);
  assert.equal(batchSales([sale], { ...sent, target_kind: "bolt11" }).length, 1);
});

test("AW-01: a scanned bitcoin: link becomes the bare address", () => {
  assert.equal(bareBitcoinAddress("bitcoin:BC1QXYZ?amount=0.01&label=x"), "BC1QXYZ");
  assert.equal(bareBitcoinAddress("  bc1qxyz  "), "bc1qxyz");
  assert.equal(bareBitcoinAddress("BITCOIN:bc1qxyz"), "bc1qxyz");
});
