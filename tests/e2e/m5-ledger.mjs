// M5 browser check: the ledger screen opens, and Export CSV downloads the two files with the
// docs/06 headers (M5-EC1) and no secret text (M5-EC2). Sales themselves need a connected wallet.
// Usage: serve dist/, then node tests/e2e/m5-ledger.mjs http://127.0.0.1:8765
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = process.argv[2] ?? "http://127.0.0.1:8765";
const PIN = "975310";
const SALE_HEADER = "sale_id,created_at,label,amount_eur_cents,sats,rate_eur_per_btc,rate_time,rate_source,payment_hash,status,late,paid_at,cashout_id";
const CASHOUT_HEADER = "cashout_id,created_at,target_kind,target_label,amount_sats,amount_eur_cents,rate_eur_per_btc,fee_sats,stable_converted_usd_cents,payment_hash,status,error";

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
const page = await (await browser.newContext({ acceptDownloads: true })).newPage();
const v = (l) => l.filter({ visible: true });

const { generateMnemonic } = await import("@scure/bip39");
const { wordlist } = await import("@scure/bip39/wordlists/english.js");
const phrase = generateMnemonic(wordlist, 128);
await page.goto(base);
await passKeyScreen(page);
await page.getByRole("button", { name: "Restore from 12 words" }).click();
await page.locator("textarea").fill(phrase);
const pins = page.locator('input[type="password"]');
await pins.nth(0).fill(PIN);
await pins.nth(1).fill(PIN);
await page.getByRole("button", { name: "Restore" }).click();
// STB-02: with a key the wallet connects and offers Save; without one it offers Continue.
{
  const cont = v(page.getByRole("button", { name: "Continue with the minimum for now" }));
  const save = v(page.getByRole("button", { name: "Save" }));
  await cont.or(save).first().waitFor();
  if (await cont.first().isVisible()) await cont.click();
  else await save.click();
}
await v(page.getByRole("button", { name: "Wallet" })).click();
// PIN-03: the ledger sits behind the gate; one PIN opens it for the session.
await v(page.locator('input[type="password"]')).fill(PIN);
await v(page.getByRole("button", { name: "Unlock" })).click();
await v(page.getByRole("button", { name: "Ledger" })).click();
await v(page.getByText("No sales.")).waitFor();
console.log("ok  LED-03: ledger opens on today, empty");

const downloads = [];
page.on("download", (d) => downloads.push(d));
await v(page.getByRole("button", { name: "Export CSV" })).click();
await page.waitForTimeout(1500);
assert.equal(downloads.length, 2, "two CSV files");
const files = await Promise.all(downloads.map(async (d) => ({ name: d.suggestedFilename(), text: await readFile(await d.path(), "utf8") })));
const sales = files.find((f) => f.name.startsWith("sales-"));
const outs = files.find((f) => f.name.startsWith("cashouts-"));
assert.ok(sales && outs);
assert.match(sales.name, /^sales-\d{4}-\d{2}-01-\d{4}-\d{2}-\d{2}\.csv$/);
assert.equal(sales.text.split("\r\n")[0], SALE_HEADER);
assert.equal(outs.text.split("\r\n")[0], CASHOUT_HEADER);
console.log(`ok  M5-EC1: ${sales.name} and ${outs.name} with the docs/06 headers`);
assert.ok(!files.some((f) => f.text.includes(phrase)), "no seed phrase in any CSV");
console.log("ok  M5-EC2: no seed text in the CSVs");
await browser.close();
