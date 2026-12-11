// The wordmark: the brandmark stands for the "B", the text is "allast", together they read "Ballast".
// As it is (zapa), in a lighter shade of its blue so it reads on dark (DES-06). Like letters in a
// written word, "allast" sits on the B's baseline (zapa), not centred on the mark.
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { colors, fonts } from "./theme";

/** The brandmark's B, as fractions of the image's height (assets/brandmark-1024.png: 854 of 1024). */
const B_BASELINE = 854 / 1024;
/** Figtree's ascent and line height, in ems (hhea and OS/2 typo agree: 950 / 250 per 1000). */
const ASCENT = 0.95;
const LINE = 1.2;
/** The B leans right: its bars move 0.187 px sideways per px down (10.6°); "allast" leans with it (zapa). */
const LEAN = "-10.6deg";
/** zapa, by eye: the gap between the B and "allast" at the header's size 17 (a little overlap). */
const GAP = -0.5 / 17;
/** zapa, by eye: 1.5 px lower than the B's baseline at the header's size 17. */
const DROP = 1.5 / 17;

/** Where the parts go for a wordmark of `size` (the text's font size). The Opening uses it too. */
export function wordmarkMetrics(size: number) {
  const mark = size * 1.35;
  return {
    mark,
    gap: size * GAP,
    fontSize: size,
    lineHeight: size * LINE,
    textTop: mark * B_BASELINE - size * ASCENT + size * DROP,
    /** Leans around its baseline, as italic letters do, so it stays on the line. */
    lean: LEAN,
    leanOrigin: `0px ${size * ASCENT}px`,
  };
}

export function Wordmark({ size = 18 }: { size?: number }) {
  // DES-25: the B and "allast" grow together with the phone's font size, as one word.
  const { fontScale } = useWindowDimensions();
  const m = wordmarkMetrics(size * fontScale);
  return (
    <View style={[styles.row, { height: m.mark }]} accessibilityRole="header" accessible accessibilityLabel="Ballast">
      <Image source={require("../../assets/brandmark.png")} style={{ width: m.mark, height: m.mark }} resizeMode="contain" />
      {/* The font size is applied above, to the B too: the text mustn't grow on its own. */}
      <Text
        allowFontScaling={false}
        style={[
          styles.text,
          { fontSize: m.fontSize, lineHeight: m.lineHeight, marginTop: m.textTop, marginLeft: m.gap, transformOrigin: m.leanOrigin, transform: [{ skewX: m.lean }] },
        ]}
      >
        allast
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start" },
  text: { fontFamily: fonts.bodyBold, letterSpacing: 0.2, color: colors.wordmark, includeFontPadding: false },
});
