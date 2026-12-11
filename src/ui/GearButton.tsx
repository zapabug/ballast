// The way from the POS to the Wallet (zapa 2026-12-11): a hollow gear in the till's display, top
// right, in place of the Wallet button. No socket round it: the gear itself casts a subtle shadow
// (zapa). About 26 px of gear in a 44 px touch area.
import { Pressable, StyleSheet } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { colors } from "./theme";
import { useReduceMotion } from "./motion";
import { t } from "@/i18n";

/** Lucide's "settings" gear (ISC licence), 24 × 24. */
const GEAR =
  "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z";

export function GearButton({ onPress, label }: { onPress: () => void; label?: string }) {
  const still = useReduceMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? t().pos.balances}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [styles.tap, pressed ? (still ? { opacity: 0.7 } : styles.pressed) : null]}
    >
      <Svg width={30} height={30} viewBox="-2 -1.5 28 28" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* The shadow: the same gear, a little lower, in soft black. */}
        <G transform="translate(0.4 1.3)" stroke="#000000" strokeOpacity={0.6} strokeWidth={2.3}>
          <Path d={GEAR} />
          <Circle cx={12} cy={12} r={3} />
        </G>
        <G stroke={colors.fg} strokeWidth={1.7}>
          <Path d={GEAR} />
          <Circle cx={12} cy={12} r={3} />
        </G>
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tap: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.85, transform: [{ translateY: 1 }] },
});
