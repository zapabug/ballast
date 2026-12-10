// DES-04: the till. The amount and the keypad sit in one orange body with a black outline and a
// hard shadow, like Jukestr's player; the amount is in a dark window set into it; Charge is the
// widest key, with the brandmark on it (Jukestr's Play is its logo).
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Keypad } from "./Keypad";
import { colors, fonts, till } from "./theme";
import { useReduceMotion } from "./motion";

export function Till({
  amount,
  satsLine,
  digits,
  onDigits,
  chargeLabel,
  onCharge,
  chargeDisabled,
  chargeBusy,
}: {
  amount: string;
  /** Always takes its line, so the keypad doesn't move under the finger on the first digit. */
  satsLine: string;
  digits: string;
  onDigits: (d: string) => void;
  chargeLabel: string;
  onCharge: () => void;
  chargeDisabled: boolean;
  chargeBusy: boolean;
}) {
  const still = useReduceMotion();
  const off = chargeDisabled || chargeBusy;
  return (
    <View style={styles.body}>
      <View style={styles.window}>
        <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {amount}
        </Text>
        <Text style={styles.sats}>{satsLine || " "}</Text>
      </View>
      <Keypad digits={digits} onChange={onDigits} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Charge"
        accessibilityState={{ disabled: off, busy: chargeBusy }}
        disabled={off}
        onPress={onCharge}
        style={({ pressed }) => [styles.charge, chargeDisabled ? styles.chargeOff : pressed && !still ? styles.chargeSunk : styles.chargeUp]}
      >
        {chargeBusy ? (
          <ActivityIndicator color={till.chargeText} />
        ) : (
          <>
            <Image source={require("../../assets/brandmark.png")} style={[styles.mark, chargeDisabled ? { opacity: 0.35 } : null]} resizeMode="contain" />
            <Text style={[styles.chargeText, chargeDisabled ? { color: colors.disabledFg } : null]} numberOfLines={1} adjustsFontSizeToFit>
              {chargeLabel}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    padding: 12,
    gap: 12,
    backgroundImage: `linear-gradient(180deg, ${till.bodyTop} 0%, ${till.bodyMid} 38%, ${till.bodyBottom} 100%)`,
    boxShadow: `inset 0px 3px 0px ${till.lip}, inset 0px -4px 0px ${till.shade}, 5px 5px 0px #000000`,
  },
  window: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundImage: `radial-gradient(circle at 30% 12%, ${till.windowTop} 0%, ${till.windowBottom} 72%)`,
    boxShadow: "inset 0px 0px 0px 2.5px #000000, inset 0px 4px 10px rgba(0, 0, 0, 0.67)",
  },
  amount: { fontFamily: fonts.displayHeavy, fontSize: 48, lineHeight: 60, color: colors.fg, letterSpacing: -1 },
  sats: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.muted },
  charge: {
    height: 68,
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
    backgroundImage: `radial-gradient(circle at 35% 25%, ${till.chargeTop} 0%, #222222 40%, ${till.chargeBottom} 100%)`,
  },
  chargeUp: { boxShadow: "0px 4px 0px #000000, inset 0px -3px 4px rgba(0, 0, 0, 0.4)" },
  chargeSunk: { boxShadow: "0px 1px 0px #000000, inset 0px -2px 3px rgba(0, 0, 0, 0.4)", transform: [{ translateY: 3 }] },
  chargeOff: { backgroundImage: "none", backgroundColor: colors.disabledBg, boxShadow: "0px 4px 0px #000000" },
  mark: { width: 52, height: 52, marginVertical: -10 },
  chargeText: { fontFamily: fonts.display, fontSize: 22, color: till.chargeText, flexShrink: 1 },
});
