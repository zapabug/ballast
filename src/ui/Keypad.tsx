// EUR keypad (POS-01): digits fill from the right, two decimals. DES-04: domed, matte keys lit
// from the top left that sink when pressed, like Jukestr's player buttons; DES-11: a short tick
// on Android. Also the PIN pad (DES-21), digits only.
import { Platform, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { KEYPAD_MAX_DIGITS, KEY_TICK_MS } from "@/config/numbers";
import { fonts, till } from "./theme";
import { useReduceMotion } from "./motion";
import { t } from "@/i18n";

const ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["C", "0", "⌫"],
] as const;
type Key = (typeof ROWS)[number][number];

function tick() {
  if (Platform.OS === "android") Vibration.vibrate(KEY_TICK_MS);
}

export function DomeKey({ label, fn, fill, onPress, accessibilityLabel }: { label: Key; fn?: boolean; fill?: boolean; onPress: () => void; accessibilityLabel?: string }) {
  const still = useReduceMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPressIn={tick}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        fill ? styles.keyFill : styles.keyFixed,
        { backgroundImage: `radial-gradient(circle at 35% 28%, #ffffff 0%, ${fn ? till.fnKey : till.key} 34%, ${fn ? till.fnKeyEdge : till.keyEdge} 100%)` },
        pressed ? (still ? styles.keyDim : styles.keySunk) : styles.keyUp,
      ]}
    >
      {label === "⌫" ? (
        <Svg width={30} height={22} viewBox="0 0 30 22">
          <Path d="M9 2 H27 a2 2 0 0 1 2 2 V18 a2 2 0 0 1 -2 2 H9 L1.5 11 Z" fill="none" stroke={till.keyText} strokeWidth={2.4} strokeLinejoin="round" />
          <Path d="M14 7 L22 15 M22 7 L14 15" stroke={till.keyText} strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      ) : (
        <Text style={styles.keyText}>{label}</Text>
      )}
    </Pressable>
  );
}

/**
 * `pin`: digits only, and a leading 0 is a digit like any other. `fill`: the rows share the
 * height the keypad is given (the POS till on a phone, zapa 2026-12-11); else each key is 62 px.
 */
export function Keypad({
  digits,
  onChange,
  max = KEYPAD_MAX_DIGITS,
  pin = false,
  fill = false,
}: {
  digits: string;
  onChange: (d: string) => void;
  max?: number;
  pin?: boolean;
  fill?: boolean;
}) {
  const press = (k: Key) => {
    if (k === "C") onChange("");
    else if (k === "⌫") onChange(digits.slice(0, -1));
    else if (digits.length < max && (pin || !(digits === "" && k === "0"))) onChange(digits + k);
  };
  return (
    <View style={[styles.grid, fill ? styles.fill : null]}>
      {ROWS.map((row) => (
        <View key={row[0]} style={[styles.row, fill ? styles.fill : null]}>
          {row.map((k) => (
            <DomeKey key={k} label={k} fill={fill} fn={k === "C" || k === "⌫"} accessibilityLabel={k === "⌫" ? t().pos.keyDelete : k === "C" ? t().pos.keyClear : k} onPress={() => press(k)} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: "row", gap: 10 },
  fill: { flex: 1, minHeight: 0 },
  key: { flex: 1, borderWidth: 2.5, borderColor: till.keyText, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  keyFixed: { height: 62 },
  keyFill: { minHeight: 52 },
  keyUp: { boxShadow: "0px 4px 0px #000000, inset 0px -3px 4px rgba(0, 0, 0, 0.2)" },
  keySunk: { boxShadow: "0px 1px 0px #000000, inset 0px -2px 3px rgba(0, 0, 0, 0.2)", transform: [{ translateY: 3 }] },
  keyDim: { boxShadow: "0px 4px 0px #000000", opacity: 0.75 },
  keyText: { fontFamily: fonts.displaySemi, fontSize: 26, color: till.keyText },
});
