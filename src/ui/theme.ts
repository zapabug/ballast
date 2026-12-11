// feat-design-pass DES-01/DES-02: Ballast is dark always, and every colour lives here.
// Calm surfaces from Visitas; the brandmark's own orange; black ink for outlines and hard
// shadows, from Jukestr's player. Pure (no React), so the contrast test can read it.

export const colors = {
  bg: "#121212",
  surface: "#1c1c1c",
  surface2: "#262626",
  line: "#333333",
  fg: "#ececec",
  muted: "#9a9a9a",
  /** The brandmark's deep orange; text on it is black (white on it is 2.6:1). */
  accent: "#FE7D04",
  accentLight: "#FEA70B",
  onAccent: "#000000",
  ink: "#000000",
  warn: "#ffb35c",
  bad: "#ff7b7b",
  good: "#7be08a",
  /** DES-06: the wordmark's blue, hsl(219, 95%, 70%), so it reads on dark. */
  wordmark: "#6a9dfb",
  disabledBg: "#3a3a3a",
  disabledFg: "#a6a6a6",
  /** POS-08: the QR card stays white for scanners. */
  qrCard: "#ffffff",
} as const;

/** DES-04: the till's orange body, its dark display, the domed keys and Collect. */
export const till = {
  bodyTop: "#FFC24D",
  bodyMid: "#FEA70B",
  bodyBottom: "#FE7D04",
  lip: "#ffe3a3",
  shade: "#c75a00",
  windowTop: "#2b2b2b",
  windowBottom: "#101010",
  key: "#fff6e2",
  keyEdge: "#ecd2a0",
  fnKey: "#ffd9a8",
  fnKeyEdge: "#e8a256",
  keyText: "#141414",
  collectTop: "#4a4a4a",
  collectBottom: "#0e0e0e",
  collectText: "#ffffff",
} as const;

/**
 * The screen's side padding and the column's widest. At or below `bleedMax` (a phone), boxes run
 * edge to edge: the phone's own screen is rounded, so a rounded box reads as a box in a box (zapa).
 */
export const layout = { screenPad: 16, columnMax: 480, bleedMax: 480 + 2 * 16 } as const;

/** DES-03: Jukestr's fonts, one family name per weight (static TTFs in assets/fonts). */
export const fonts = {
  displaySemi: "Unbounded-SemiBold",
  display: "Unbounded-Bold",
  displayHeavy: "Unbounded-ExtraBold",
  body: "Figtree-Regular",
  bodyMedium: "Figtree-Medium",
  bodySemi: "Figtree-SemiBold",
  bodyBold: "Figtree-Bold",
} as const;

/** Text colour on background colour, as the screens use them. Each must be at least 4.5:1. */
export const TEXT_PAIRS: readonly (readonly [name: string, text: string, background: string])[] = [
  ["body", colors.fg, colors.bg],
  ["muted", colors.muted, colors.bg],
  ["muted on a card", colors.muted, colors.surface],
  ["field text", colors.fg, colors.surface],
  ["warn", colors.warn, colors.bg],
  ["bad", colors.bad, colors.bg],
  ["good", colors.good, colors.bg],
  ["wordmark", colors.wordmark, colors.bg],
  ["business name in the header", colors.accentLight, colors.bg],
  ["business name in the display", colors.accentLight, till.windowTop],
  ["primary button", colors.onAccent, colors.accent],
  ["danger button", colors.onAccent, colors.bad],
  ["disabled button", colors.disabledFg, colors.disabledBg],
  ["till key", till.keyText, till.keyEdge],
  ["till function key", till.keyText, till.fnKeyEdge],
  ["Collect", till.collectText, till.collectTop],
  ["amount window", colors.fg, till.windowTop],
  ["sats line", colors.muted, till.windowTop],
  ["status line, bad", colors.bad, till.windowTop],
  ["status line, warn", colors.warn, till.windowTop],
  ["description", colors.fg, till.windowTop],
  ["description hint", colors.muted, till.windowTop],
  ["description hint's /", colors.accentLight, till.windowTop],
];
