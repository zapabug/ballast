// One way to turn any thrown value into text for the screen. Breez's React Native errors
// (uniffi) carry only their type in `message`, e.g. "SdkError.SparkError", and the reason in
// `inner`, so the reason is added. In a dev build the text also goes to the Metro log, so
// errors can be read there (the same text the screen shows; never a seed: HR-01).
export function errorMessage(e: unknown): string {
  const base = e instanceof Error ? e.message : String(e);
  const detail = describe((e as { inner?: unknown } | null)?.inner);
  const text = detail && !base.includes(detail) ? `${base}: ${detail}` : base;
  if (typeof __DEV__ !== "undefined" && __DEV__) console.log(`[ballast error] ${text}`);
  return text;
}

function describe(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map(describe).filter(Boolean).join(", ");
  if (typeof v === "object") return JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x));
  return String(v);
}
