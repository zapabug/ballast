// CSH-07: saved cash-out targets (Lightning addresses / LNURL-pay only, never one-time invoices).
import { readSetting, writeSetting } from "../settings/store";

export interface SavedTarget {
  name: string;
  /** What the merchant pasted: a Lightning address or an LNURL. */
  input: string;
}

const KEY = "cashout-targets";

export async function readSavedTargets(): Promise<SavedTarget[]> {
  return (await readSetting<SavedTarget[]>(KEY)) ?? [];
}

export async function saveTarget(t: SavedTarget): Promise<SavedTarget[]> {
  const list = (await readSavedTargets()).filter((x) => x.input !== t.input);
  const next = [...list, { name: t.name.trim(), input: t.input.trim() }];
  await writeSetting(KEY, next);
  return next;
}

export async function removeTarget(input: string): Promise<SavedTarget[]> {
  const next = (await readSavedTargets()).filter((x) => x.input !== input);
  await writeSetting(KEY, next);
  return next;
}
