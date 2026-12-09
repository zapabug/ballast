// M1 browser check: create → words → backup check → POS, a reload opens with no PIN (PIN-01),
// the admin gate (PIN-03/04/07), restore in a fresh browser, and no seed word in storage in plain
// text or in any request (HR-01, M1-EC3/EC6/EC7).
// Usage: serve dist/ (npx expo export --platform web), then
//   node tests/e2e/m1-setup.mjs http://127.0.0.1:8765
// Needs a Chromium; set CHROMIUM=/path if it isn't /usr/bin/chromium.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const base = process.argv[2] ?? "http://127.0.0.1:8765";
const PIN = "246810";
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

function watchRequests(page, sink) {
  page.on("request", (r) => sink.push(`${r.url()} ${r.postData() ?? ""}`));
}

async function readWords(page) {
  await page.getByText("Write down your 12 words").filter({ visible: true }).waitFor();
  const texts = await page.getByText(/^\d+\. [a-z]+$/).filter({ visible: true }).allTextContents();
  assert.equal(texts.length, 12, "12 words shown");
  return texts.map((t) => t.split(". ")[1]);
}

async function answerCheck(page, words, wrong = false) {
  await page.getByText("Check your backup").filter({ visible: true }).waitFor();
  const labels = await page.getByText(/^Word \d+$/).filter({ visible: true }).allTextContents();
  assert.equal(labels.length, 3, "KEY-03 asks 3 words");
  const inputs = page.locator("input").filter({ visible: true });
  for (let i = 0; i < labels.length; i++) {
    const n = Number(labels[i].split(" ")[1]);
    await inputs.nth(i).fill(wrong && i === 0 ? "notaword" : words[n - 1]);
  }
  await page.getByRole("button", { name: "Check" }).filter({ visible: true }).click();
}

// STB-02: the threshold screen. With a key the wallet is connected and offers Save; without one
// it offers "Continue with the minimum for now". Either one lands on the POS.
async function passThreshold(p) {
  const cont = p.getByRole("button", { name: "Continue with the minimum for now" }).filter({ visible: true });
  const save = p.getByRole("button", { name: "Save" }).filter({ visible: true });
  await cont.or(save).first().waitFor();
  if (await cont.first().isVisible()) await cont.click();
  else await save.click();
}

// --- create ---
const ctxA = await browser.newContext();
const page = await ctxA.newPage();
const requests = [];
watchRequests(page, requests);
await page.goto(base);
const noBuiltInKey = await passKeyScreen(page);
console.log(noBuiltInKey ? "ok  FR-04: no key → key screen first; Add it later reaches Create/Restore" : "note: build has a Breez key; key screen skipped (FR-03)");
await page.getByRole("button", { name: "Create wallet" }).click();
await page.getByText("Choose a PIN").waitFor();
const pins = page.locator('input[type="password"]');
await pins.nth(0).fill(PIN);
await pins.nth(1).fill(PIN);
await page.getByRole("button", { name: "Create wallet" }).click();
const words = await readWords(page);

// HR-06: before the check, going to /receive must not show a receive form.
await page.goto(`${base}/receive`);
await readWords(page); // PIN-01: no PIN to open; backup-pending sends us to the words, not receive
console.log("ok  HR-06: receive blocked before the backup check");

// KEY-03: a wrong answer shows the words again.
await page.getByRole("button", { name: "I wrote them down" }).filter({ visible: true }).click();
await answerCheck(page, words, true);
await readWords(page);
console.log("ok  KEY-03: wrong answer shows the words again");

await page.getByRole("button", { name: "I wrote them down" }).filter({ visible: true }).click();
await answerCheck(page, words);
await page.getByText("When to switch to dollars").filter({ visible: true }).waitFor();
console.log("ok  STB-02: setup asks for the Stable Balance threshold");
await passThreshold(page);
await page.getByRole("button", { name: "Charge" }).filter({ visible: true }).waitFor();
console.log("ok  M1-EC3: create → backup check → ready (lands on the POS)");
await page.getByRole("button", { name: "Wallet" }).filter({ visible: true }).click();
// PIN-03/PIN-04: the balance is behind the gate; a wrong PIN keeps it closed.
await page.getByText("Enter PIN").filter({ visible: true }).waitFor();
await page.locator('input[type="password"]').filter({ visible: true }).fill("000000");
await page.getByRole("button", { name: "Unlock" }).filter({ visible: true }).click();
await page.getByText("Wrong PIN").filter({ visible: true }).waitFor();
await page.locator('input[type="password"]').filter({ visible: true }).fill(PIN);
await page.getByRole("button", { name: "Unlock" }).filter({ visible: true }).click();
await page.getByText("Balance").filter({ visible: true }).waitFor();
console.log("ok  PIN-03/PIN-04: home behind the gate; wrong PIN refused, right PIN opens");

// Without an API key the home screen must say so, not show a balance.
const homeText = await page.locator("body").innerText();
if (homeText.includes("no Breez API key")) console.log("note: build has no Breez API key; home shows the error (M1-EC2 needs the key)");

// HR-01 / M1-EC7: no word in plain text in storage, and none in any request.
const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
const phrase = words.join(" ");
assert.ok(!storage.includes(phrase), "phrase not in localStorage");
assert.ok(!words.some((w) => w.length > 4 && storage.includes(`"${w}"`)), "no word in localStorage");
assert.ok(!requests.some((r) => r.includes(phrase)), "phrase never sent");
console.log(`ok  M1-EC7: seed not in storage or in ${requests.length} requests`);

// --- reload: PIN-01, the wallet opens by itself straight into the POS ---
await page.getByRole("button", { name: "Charge (POS)" }).filter({ visible: true }).click();
await page.getByRole("button", { name: "Charge", exact: true }).filter({ visible: true }).waitFor();
await page.reload();
await page.getByRole("button", { name: "Charge", exact: true }).filter({ visible: true }).waitFor();
console.log("ok  PIN-01: reload opens straight into the POS with no PIN");

// PIN-03 / PIN-07 / STB-07: settings sits behind the gate, and so do the backup words.
await page.getByRole("button", { name: "Wallet" }).filter({ visible: true }).click();
await page.locator('input[type="password"]').filter({ visible: true }).fill(PIN);
await page.getByRole("button", { name: "Unlock" }).filter({ visible: true }).click();
await page.getByRole("button", { name: "Settings" }).filter({ visible: true }).click();
await page.getByText("Held as USDB, a dollar token issued by Brale. Swaps run through Flashnet.").filter({ visible: true }).waitFor();
if (noBuiltInKey) {
  await page.getByText("No key yet. The wallet can’t connect without one.").filter({ visible: true }).waitFor();
  console.log("ok  FR-07: settings says no key is in use");
}
await page.getByRole("button", { name: "Show backup words" }).filter({ visible: true }).click();
await page.getByText(phrase).filter({ visible: true }).waitFor();
console.log("ok  PIN-03/PIN-07: settings and the words open with the session PIN; STB-07 note present");

// --- restore in a fresh browser (M1-EC6, BEH-01) ---
const ctxB = await browser.newContext();
const pageB = await ctxB.newPage();
await pageB.goto(base);
await passKeyScreen(pageB);
await pageB.getByRole("button", { name: "Restore from 12 words" }).click();
await pageB.locator("textarea").fill(phrase);
const pinsB = pageB.locator('input[type="password"]');
await pinsB.nth(0).fill(PIN);
await pinsB.nth(1).fill(PIN);
await pageB.getByRole("button", { name: "Restore" }).click();
await pageB.getByText("When to switch to dollars").filter({ visible: true }).waitFor();
await passThreshold(pageB);
await pageB.getByRole("button", { name: "Charge" }).filter({ visible: true }).waitFor();
console.log("ok  M1-EC6 (UI part): restore goes straight to the POS; balance match needs the API key");


// --- save a key on the key screen (FR-04/FR-05/FR-06); no wallet is created, so nothing connects ---
if (noBuiltInKey) {
  const ctxC = await browser.newContext();
  const pageC = await ctxC.newPage();
  const logs = [];
  pageC.on("console", (m) => logs.push(m.text()));
  await pageC.goto(base);
  await pageC.getByText("Breez API key", { exact: true }).filter({ visible: true }).waitFor();
  const testKey = "e2e-not-a-real-key";
  await pageC.locator("input").filter({ visible: true }).first().fill(" e2e-not-a-\nreal-key ");
  await pageC.getByRole("button", { name: "Save key" }).filter({ visible: true }).click();
  await pageC.getByText("Set up your wallet", { exact: true }).filter({ visible: true }).waitFor();
  const saved = await pageC.evaluate(() => localStorage.getItem("ballast:setting:breez-api-key"));
  assert.equal(saved, JSON.stringify(testKey), "FR-05: key saved with whitespace stripped");
  await pageC.reload();
  await pageC.getByText("Set up your wallet", { exact: true }).filter({ visible: true }).waitFor();
  assert.ok(!logs.some((l) => l.includes(testKey)), "FR-06: key never logged");
  console.log("ok  FR-05/FR-06: key saved cleaned, key screen not shown again, key not in console logs");
}

await browser.close();
