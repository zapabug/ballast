// feat-auto-withdraw AW-01: the saved setting, with a listener so the runner and Balances follow
// a change made in Settings. Log out deletes it with every other setting (AW-10, STK-15).
import { readSetting, writeSetting } from "./store";
import type { AutoWithdrawSetting } from "@/autowithdraw/rules";

const KEY = "auto-withdraw";
const listeners = new Set<(s: AutoWithdrawSetting | null) => void>();
export const readAutoWithdraw = () => readSetting<AutoWithdrawSetting>(KEY);
export const writeAutoWithdraw = async (s: AutoWithdrawSetting) => {
  await writeSetting(KEY, s);
  for (const l of listeners) l(s);
};
export const onAutoWithdraw = (l: (s: AutoWithdrawSetting | null) => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
