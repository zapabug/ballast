// The merchant's Stable Balance threshold (STB-02). On/off lives in the SDK's own user settings.
import { readSetting, writeSetting } from "./store";

export interface StableThreshold {
  /** What the merchant typed, in EUR cents. */
  eurCents: number;
  /** Stored as sats at that day's rate (NUM-09). */
  sats: number;
  /** ISO time of the rate used. */
  setAt: string;
}

const KEY = "stable-threshold";
export const readStableThreshold = () => readSetting<StableThreshold>(KEY);
export const writeStableThreshold = (t: StableThreshold) => writeSetting(KEY, t);
