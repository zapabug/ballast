// feat-pt-pt PT-01: Ballast's language, picked once at start from the device's first language.
// Kept free of Expo imports, so the rules and their tests can read it.

export type Lang = "en" | "pt";

/** PT-01: any Portuguese first language (pt, pt-PT, pt-BR, pt_AO…) gives Portuguese; anything else English. */
export function pickLang(tags: readonly (string | null | undefined)[]): Lang {
  const first = (tags[0] ?? "").toLowerCase().replace("_", "-");
  return first === "pt" || first.startsWith("pt-") ? "pt" : "en";
}

let current: Lang = "en";

export function setLang(lang: Lang): void {
  current = lang;
}

export function getLang(): Lang {
  return current;
}
