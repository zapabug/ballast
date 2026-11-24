// Which Breez API key the wallet uses (feat-first-run FR-03, FR-05). Pure, so it's unit-tested.
export type ApiKeySource = "saved" | "built-in" | "none";

/** FR-05: pasted keys often carry line breaks or spaces; a Breez key has none. */
export function cleanApiKey(input: string): string {
  return input.replace(/\s+/g, "");
}

/** FR-03: a key saved on this device wins over the one built into the app. */
export function pickApiKey(saved: string | null, builtIn: string): { key: string; source: ApiKeySource } {
  const s = saved ? cleanApiKey(saved) : "";
  if (s) return { key: s, source: "saved" };
  const b = cleanApiKey(builtIn);
  if (b) return { key: b, source: "built-in" };
  return { key: "", source: "none" };
}
