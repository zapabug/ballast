// DES-04: the till (zapa 2026-12-11, design B, "one till"). The POS is one orange body with a black
// outline, like Jukestr's player. On a phone it is the whole screen, edge to edge from the top (the
// phone's own corners round it); on a wide screen it is a rounded box. Its dark display holds the
// business name and the gear to the Wallet, the amount, a sats or status line and the
// description. Collect is the widest key, with the brandmark on it (Jukestr's Play is its logo).
import { useEffect, useState } from "react";
import { ActivityIndicator, Animated, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Keypad } from "./Keypad";
import { BusinessName } from "./BusinessName";
import { GearButton } from "./GearButton";
import { useFullBleed } from "./kit";
import { colors, fonts, layout, till } from "./theme";
import { useReduceMotion } from "./motion";
import { HINT_BLINK_MS } from "@/config/numbers";
import { t } from "@/i18n";

const native = Platform.OS !== "web";

export type StatusTone = "muted" | "warn" | "bad";

export function Till({
  amount,
  status,
  statusTone = "muted",
  onStatusPress,
  digits,
  onDigits,
  description,
  onDescription,
  descriptionMax,
  collectLabel,
  onCollect,
  collectDisabled,
  collectBusy,
  onWallet,
}: {
  amount: string;
  /** The sats, or what stops Collect. Always takes its line, so nothing moves under the finger. */
  status: string;
  statusTone?: StatusTone;
  /** Set when a tap on the status line helps, as Retry for the rate. */
  onStatusPress?: () => void;
  digits: string;
  onDigits: (d: string) => void;
  description: string;
  onDescription: (t: string) => void;
  descriptionMax: number;
  collectLabel: string;
  onCollect: () => void;
  collectDisabled: boolean;
  collectBusy: boolean;
  onWallet: () => void;
}) {
  const still = useReduceMotion();
  const bleed = useFullBleed();
  const insets = useSafeAreaInsets();
  const off = collectDisabled || collectBusy;
  const statusText = (
    <Text style={[styles.status, { color: colors[statusTone] }]} numberOfLines={2}>
      {status || " "}
    </Text>
  );
  return (
    <View style={[styles.body, bleed ? [styles.bleed, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 28 }] : styles.boxed]}>
      <View style={styles.display}>
        <View style={styles.top}>
          <View style={styles.side} />
          <BusinessName />
          <View style={[styles.side, styles.right]}>
            <GearButton onPress={onWallet} />
          </View>
        </View>
        <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {amount}
        </Text>
        {onStatusPress ? (
          <Pressable accessibilityRole="button" onPress={onStatusPress} hitSlop={8}>
            {statusText}
          </Pressable>
        ) : (
          statusText
        )}
        <DescriptionField value={description} onChange={onDescription} max={descriptionMax} />
      </View>
      <Keypad digits={digits} onChange={onDigits} fill={bleed} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t().pos.collect}
        accessibilityState={{ disabled: off, busy: collectBusy }}
        disabled={off}
        onPress={onCollect}
        style={({ pressed }) => [styles.collect, collectDisabled ? styles.collectOff : pressed && !still ? styles.collectSunk : styles.collectUp]}
      >
        {collectBusy ? (
          <ActivityIndicator color={till.collectText} />
        ) : (
          <>
            <Image source={require("../../assets/brandmark.png")} style={[styles.mark, collectDisabled ? { opacity: 0.35 } : null]} resizeMode="contain" />
            <Text style={[styles.collectText, collectDisabled ? { color: colors.disabledFg } : null]} numberOfLines={1} adjustsFontSizeToFit>
              {collectLabel}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

/**
 * The description, plain text in the display with no box (zapa). Empty and not being typed in, it
 * reads "Description" with a "/" before it that blinks (NUM-24), a hint to type.
 */
function DescriptionField({ value, onChange, max }: { value: string; onChange: (t: string) => void; max: number }) {
  const still = useReduceMotion();
  const [focused, setFocused] = useState(false);
  const [blink] = useState(() => new Animated.Value(1));
  const hint = value === "";
  const blinking = hint && !focused && !still;
  useEffect(() => {
    if (!blinking) {
      blink.setValue(1);
      return;
    }
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 0, delay: HINT_BLINK_MS, useNativeDriver: native }),
        Animated.timing(blink, { toValue: 1, duration: 0, delay: HINT_BLINK_MS, useNativeDriver: native }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [blinking, blink]);
  return (
    <View style={styles.descriptionBox}>
      <TextInput
        accessibilityLabel={t().pos.description}
        value={value}
        onChangeText={(t) => onChange(t.slice(0, max))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={max}
        style={styles.description}
      />
      {hint ? (
        <View pointerEvents="none" style={styles.hint}>
          <Animated.Text style={[styles.hintSlash, { opacity: focused ? 0 : blink }]}>/</Animated.Text>
          <Text style={styles.hintText}>{t().pos.description}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    borderColor: colors.ink,
    padding: 12,
    gap: 14,
    backgroundImage: `linear-gradient(180deg, ${till.bodyTop} 0%, ${till.bodyMid} 30%, ${till.bodyBottom} 100%)`,
  },
  // A wide screen: the till is a box of its own, rounded, with a hard shadow down and right.
  boxed: {
    borderWidth: 2.5,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    boxShadow: `inset 0px 3px 0px ${till.lip}, inset 0px -4px 0px ${till.shade}, 5px 5px 0px #000000`,
  },
  // A phone: the till is the whole screen, from the top edge down.
  bleed: {
    flex: 1,
    paddingHorizontal: layout.screenPad,
    boxShadow: `inset 0px -4px 0px ${till.shade}`,
  },
  display: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    paddingLeft: 16,
    paddingRight: 12,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 6,
    backgroundImage: `radial-gradient(circle at 30% 10%, ${till.windowTop} 0%, ${till.windowBottom} 72%)`,
    boxShadow: `inset 0px 0px 0px 2.5px #000000, inset 0px 4px 10px rgba(0, 0, 0, 0.67), 0px 1px 0px ${till.lip}`,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 8,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#000000",
    boxShadow: "0px 1px 0px rgba(255, 255, 255, 0.06)",
  },
  side: { flex: 1 },
  right: { alignItems: "flex-end" },
  amount: { fontFamily: fonts.displayHeavy, fontSize: 56, lineHeight: 68, color: colors.fg, letterSpacing: -1 },
  status: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, minHeight: 22 },
  descriptionBox: { height: 44, justifyContent: "center" },
  description: { height: 44, padding: 0, fontFamily: fonts.body, fontSize: 16, color: colors.fg },
  hint: { position: "absolute", left: 0, top: 0, bottom: 0, flexDirection: "row", alignItems: "center" },
  hintText: { fontFamily: fonts.body, fontSize: 16, color: colors.muted },
  hintSlash: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.accentLight, marginRight: 3 },
  collect: {
    height: 76,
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
    backgroundImage: `radial-gradient(circle at 35% 25%, ${till.collectTop} 0%, #222222 40%, ${till.collectBottom} 100%)`,
  },
  collectUp: { boxShadow: "0px 4px 0px #000000, inset 0px -3px 4px rgba(0, 0, 0, 0.4)" },
  collectSunk: { boxShadow: "0px 1px 0px #000000, inset 0px -2px 3px rgba(0, 0, 0, 0.4)", transform: [{ translateY: 3 }] },
  collectOff: { backgroundImage: "none", backgroundColor: colors.disabledBg, boxShadow: "0px 4px 0px #000000" },
  mark: { width: 54, height: 54, marginVertical: -10 },
  collectText: { fontFamily: fonts.display, fontSize: 22, color: till.collectText, flexShrink: 1 },
});
