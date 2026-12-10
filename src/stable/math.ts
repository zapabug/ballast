// Stable balance numbers (docs/04): token units → USD cents, USD → approximate EUR (STB-04).

/** Token base units → USD cents (USDB is a dollar token; `decimals` from its metadata). */
export function tokenToUsdCents(amount: bigint, decimals: number): number {
  if (decimals >= 2) return Number(amount / 10n ** BigInt(decimals - 2));
  return Number(amount * 10n ** BigInt(2 - decimals));
}

/** Approximate EUR cents for USD cents, from the wallet's BTC prices in both (STB-04 "approximate"). */
export function usdCentsToEurCents(usdCents: number, eurPerBtc: number, usdPerBtc: number): number {
  return Math.round((usdCents * eurPerBtc) / usdPerBtc);
}
