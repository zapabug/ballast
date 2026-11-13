/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { newMnemonic, isValidMnemonic, normalizeMnemonic } from "../src/keys/mnemonic.ts";
import { pickCheckPositions, checkBackupAnswers } from "../src/keys/backupCheck.ts";
import { sealSecret, openSecret, WrongPinError, isValidPin } from "../src/keys/vaultCrypto.ts";
import { BACKUP_WORD_COUNT, BACKUP_CHECK_WORDS, PIN_LENGTH } from "../src/config/numbers.ts";

test("new mnemonic has NUM-15 words and validates", () => {
  const m = newMnemonic();
  assert.equal(m.split(" ").length, BACKUP_WORD_COUNT);
  assert.ok(isValidMnemonic(m));
  assert.ok(isValidMnemonic(`  ${m.toUpperCase().replace(/ /g, "   ")} `));
});

test("wrong phrases fail", () => {
  // 12 × "abandon" has a bad checksum; 11 words is the wrong length.
  assert.equal(isValidMnemonic("abandon ".repeat(12).trim()), false);
  assert.equal(isValidMnemonic(newMnemonic().split(" ").slice(0, 11).join(" ")), false);
  assert.equal(normalizeMnemonic(" A  b "), "a b");
});

test("backup check picks KEY-03 distinct positions", () => {
  for (let i = 0; i < 50; i++) {
    const p = pickCheckPositions(BACKUP_WORD_COUNT);
    assert.equal(new Set(p).size, BACKUP_CHECK_WORDS);
    assert.ok(p.every((x) => x >= 0 && x < BACKUP_WORD_COUNT));
  }
});

test("backup answers must all match", () => {
  const m = newMnemonic();
  const w = m.split(" ");
  assert.ok(checkBackupAnswers(m, { 0: w[0]!, 5: ` ${w[5]!.toUpperCase()} ` }));
  assert.equal(checkBackupAnswers(m, { 0: w[0]!, 5: "wrong" }), false);
  assert.equal(checkBackupAnswers(m, {}), false);
});

test("sealed seed opens with the right PIN only", async () => {
  const sealed = await sealSecret("secret words here", "123456", 1000);
  assert.equal(await openSecret(sealed, "123456"), "secret words here");
  await assert.rejects(openSecret(sealed, "654321"), WrongPinError);
  assert.ok(!JSON.stringify(sealed).includes("secret"));
});

test("PIN format follows PIN_LENGTH", () => {
  assert.ok(isValidPin("1".repeat(PIN_LENGTH), PIN_LENGTH));
  assert.equal(isValidPin("12a456", PIN_LENGTH), false);
  assert.equal(isValidPin("1".repeat(PIN_LENGTH - 1), PIN_LENGTH), false);
});
