// The merchant's Breez API key, a per-device setting (feat-first-run FR-03..FR-07, ARC-09).
// Not a secret, but never logged and never written to the CSV (LED-08).
import { t } from "@/i18n";
import { BREEZ_API_KEY } from "@/config/env";
import { cleanApiKey, pickApiKey, type ApiKeySource } from "./apiKey";
import { readSetting, writeSetting } from "./store";

export type { ApiKeySource };

/** FR-04: Breez's form; the key arrives by email. */
export const BREEZ_KEY_FORM = "https://breez.technology/request-api-key/#contact-us-form-sdk";

const KEY = "breez-api-key";

export async function resolveApiKey(): Promise<{ key: string; source: ApiKeySource }> {
  return pickApiKey(await readSetting<string>(KEY), BREEZ_API_KEY);
}

export async function saveApiKey(input: string): Promise<void> {
  const key = cleanApiKey(input);
  if (!key) throw new Error(t().errors.pasteKeyFirst);
  await writeSetting(KEY, key);
}

// FR-04 "Add it later": remembered until the app restarts, so setup doesn't loop back to the key screen.
let skipped = false;
export const skipKeyForNow = () => {
  skipped = true;
};
export const keySkipped = () => skipped;
