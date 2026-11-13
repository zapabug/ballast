// Stable Balance numbers (docs/04): threshold in EUR → sats (NUM-09), token units → USD cents.
import { eurCentsToSats, satsToEurCents } from "../pos/convert.ts";

/** NUM-09: the merchant's EUR threshold, stored as sats at that day's rate. */
export function thresholdEurToSats(eurCents: number, eurPerBtc: number): number {
  return eurCentsToSats(eurCents, eurPerBtc);
}

/** STB-02: the SDK uses its protocol minimum when our threshold is lower. */
export function effectiveThresholdSats(thresholdSats: number | undefined, protocolMinSats: number | undefined): number | undefined {
  if (thresholdSats === undefined) return protocolMinSats;
  if (protocolMinSats === undefined) return thresholdSats;
  return Math.max(thresholdSats, protocolMinSats);
}

/** STB-02 OPEN default: the protocol minimum in EUR, rounded up to the next whole euro (in cents). */
export function prefillThresholdEurCents(protocolMinSats: number, eurPerBtc: number): number {
  const cents = satsToEurCents(protocolMinSats, eurPerBtc);
  return Math.max(100, Math.ceil(cents / 100) * 100);
}

/** Token base units → USD cents (USDB is a dollar token; `decimals` from its metadata). */
export function tokenToUsdCents(amount: bigint, decimals: number): number {
  if (decimals >= 2) return Number(amount / 10n ** BigInt(decimals - 2));
  return Number(amount * 10n ** BigInt(2 - decimals));
}

/** Approximate EUR cents for USD cents, from the wallet's BTC prices in both (STB-04 "approximate"). */
export function usdCentsToEurCents(usdCents: number, eurPerBtc: number, usdPerBtc: number): number {
  return Math.round((usdCents * eurPerBtc) / usdPerBtc);
}
