// NUM-04: a charge needs a rate no older than RATE_MAX_AGE_SECS.
import { RATE_MAX_AGE_SECS } from "../config/numbers.ts";

export interface EurRate {
  eurPerBtc: number;
  /** For the approximate EUR value of the USD stable balance (STB-04); absent if the SDK had none. */
  usdPerBtc?: number;
  /** When we fetched it (the SDK gives no rate timestamp). */
  fetchedAtMs: number;
}

export function rateIsFresh(rate: EurRate | null, nowMs: number, maxAgeSecs = RATE_MAX_AGE_SECS): rate is EurRate {
  return rate !== null && nowMs - rate.fetchedAtMs <= maxAgeSecs * 1000;
}
