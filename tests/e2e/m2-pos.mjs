// M2 browser check of what runs without a Breez API key: the POS keypad, the label limit (POS-02),
// the smallest-charge rule (NUM-06) and that Charge is blocked without a connection and a rate
// (POS-03 / M2-EC4). Paying an invoice (M2-EC2/EC3) needs the key and a second wallet.
// Usage: serve dist/, then node tests/e2e/m2-pos.mjs http://127.0.0.1:8765
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://127.0.0.1:8765";
const PIN = "135790";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? "/usr/bin/chromium", args: ["--no-sandbox"] });

// FR-04: a build without a Breez key shows the key screen before Create/Restore. Returns true if it did.
async function passKeyScreen(page) {
  const keyTitle = page.getByText("Breez API key", { exact: true }).filter({ visible: true });
  const start = page.getByText("Set up your wallet", { exact: true }).filter({ visible: true });
  await keyTitle.or(start).first().waitFor();
  if (!(await keyTitle.isVisible())) return false;
  await page.getByRole("button", { name: "Add it later" }).filter({ visible: true }).click();
  await start.waitFor();
  return true;
}
const page = await (await browser.newContext()).newPage();
const visible = (l) => l.filter({ visible: true });

// STB-02: the threshold screen. With a key the wallet is connected and offers Save; without one
// it offers "Continue with the minimum for now". Either one lands on the POS.
async function passThreshold(p) {
  const cont = p.getByRole("button", { name: "Continue with the minimum for now" }).filter({ visible: true });
  const save = p.getByRole("button", { name: "Save" }).filter({ visible: true });
  await cont.or(save).first().waitFor();
  if (await cont.first().isVisible()) await cont.click();
  else await save.click();
}

// Restore a throwaway wallet (generated here, never written down) to reach the POS quickly.
const { generateMnemonic } = await import("@scure/bip39");
const { wordlist } = await import("@scure/bip39/wordlists/english.js");
await page.goto(base);
await passKeyScreen(page);
await page.getByRole("button", { name: "Restore from 12 words" }).click();
await page.locator("textarea").fill(generateMnemonic(wordlist, 128));
const pins = page.locator('input[type="password"]');
await pins.nth(0).fill(PIN);
await pins.nth(1).fill(PIN);
await page.getByRole("button", { name: "Restore" }).click();
await passThreshold(page);
const charge = visible(page.getByRole("button", { name: "Charge" }));
await charge.waitFor();

const key = async (k) => visible(page.getByRole("button", { name: k, exact: true })).click();
for (const k of ["0", "5"]) await key(k);
await visible(page.getByText("€0.05")).waitFor();
console.log("ok  POS-01: keypad fills from the right (0, 5 → €0.05; a leading 0 is ignored)");
await visible(page.getByText("Smallest charge is €0.10.")).waitFor();
console.log("ok  NUM-06: below €0.10 shows the smallest-charge note");
await key("0");
await visible(page.getByText("€0.50")).waitFor();
await key("Delete");
await visible(page.getByText("€0.05")).waitFor();
await key("Clear");
await visible(page.getByText("€0.00")).waitFor();
console.log("ok  keypad delete and clear");

for (const k of ["5", "0"]) await key(k);
const item = visible(page.locator("input")).last();
await item.fill("x".repeat(60));
assert.equal((await item.inputValue()).length, 40);
console.log("ok  POS-02: item label capped at 40 characters");

// POS-03/M2-EC4: with a working key the wallet connects and the rate is fresh, so Charge is
// enabled; the blocked state only exists without a connection (or without a key).
const body = await page.locator("body").innerText();
if (await charge.isDisabled()) {
  assert.ok(body.includes("Can't connect") || body.includes("No current rate"), "says why it can't charge");
  console.log("ok  POS-03/M2-EC4: Charge is blocked without a connection and a current rate");
} else {
  console.log("note: build has a working Breez key; Charge is enabled (blocked state not reachable here)");
}

// POS-10: the POS shows no balance.
assert.ok(!/\bBalance\b/.test(body) && !/\bsats\b.*balance/i.test(body));
console.log("ok  POS-10: no balance on the POS");
await browser.close();
