/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanApiKey, pickApiKey } from "../src/settings/apiKey.ts";

test("FR-05: whitespace and line breaks are stripped from a pasted key", () => {
  assert.equal(cleanApiKey("  abc\ndef \r\n ghi\t"), "abcdefghi");
  assert.equal(cleanApiKey(" \n "), "");
});

test("FR-03: a saved key wins over the built-in one", () => {
  assert.deepEqual(pickApiKey("saved-key", "built-key"), { key: "saved-key", source: "saved" });
});

test("FR-03: the built-in key is used when nothing is saved", () => {
  assert.deepEqual(pickApiKey(null, "built-key"), { key: "built-key", source: "built-in" });
  assert.deepEqual(pickApiKey("  \n", "built-key"), { key: "built-key", source: "built-in" });
});

test("FR-04: no saved and no built-in key → none", () => {
  assert.deepEqual(pickApiKey(null, ""), { key: "", source: "none" });
  assert.deepEqual(pickApiKey("", "   "), { key: "", source: "none" });
});
