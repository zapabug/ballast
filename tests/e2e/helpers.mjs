// Shared steps for the browser checks.

/** DES-21: the PIN is typed on the keypad, one digit button at a time. */
export async function typePin(page, pin) {
  // Wait for the PIN's dots, so the digits aren't taken from a keypad that is leaving the screen.
  await page.getByLabel(/^\d+ of \d+ digits$/).filter({ visible: true }).first().waitFor();
  for (const d of pin) await page.getByRole("button", { name: d, exact: true }).filter({ visible: true }).first().click();
}

/** Restore: the 12 words, Next, then the new PIN twice on the keypad (DES-21). */
export async function restoreWallet(page, phrase, pin) {
  await page.getByRole("button", { name: "Restore from 12 words" }).click();
  await page.locator("textarea").fill(phrase);
  await page.getByRole("button", { name: "Next" }).filter({ visible: true }).click();
  await page.getByText("New PIN for this device").filter({ visible: true }).waitFor();
  await typePin(page, pin);
  await page.getByText("Enter your PIN again").filter({ visible: true }).waitFor();
  await typePin(page, pin);
}
