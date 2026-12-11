// feat-pt-pt: `t()` is the current language's text (PT-02); format.ts writes amounts and dates (PT-04).
// Read at render or when an error is thrown, never into a module-level constant: the language is
// set at start (device.ts), before any screen draws.
import { en, type Messages } from "./en.ts";
import { pt } from "./pt.ts";
import { getLang } from "./lang.ts";

export function t(): Messages {
  return getLang() === "pt" ? pt : en;
}

export type { Messages } from "./en.ts";
export { getLang, pickLang, setLang, type Lang } from "./lang.ts";
export { dateTime, day, eur, eurField, eurShort, num, sats, usd } from "./format.ts";
