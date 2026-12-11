// feat-pt-pt PT-01: the device's first language (Android's setting, or the browser's) picks Ballast's,
// once at start. Imported by _layout.tsx right after the polyfills, before any screen.
import { getLocales } from "expo-localization";
import { pickLang, setLang } from "./lang.ts";

const lang = pickLang(getLocales().map((l) => l.languageTag));
setLang(lang);
// The web page says which language it is in, for screen readers and the browser.
if (typeof document !== "undefined") document.documentElement.lang = lang === "pt" ? "pt-PT" : "en";
