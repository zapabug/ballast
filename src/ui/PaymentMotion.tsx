// DES-09 Paid: the QR card folds away, the brandmark drops in like a coin into a till with one
// small bounce, a ring pulses out once, then "Paid" and the amount come up. DES-10 Sent: the
// amount lifts off and flies out of the top; "Sent" settles in its place with a check mark.
// Each takes at most NUM-21. With Reduce motion on, it all simply fades in. The words are
// always on screen at the end: no state is shown by motion alone.
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { PAYMENT_ANIMATION_MAX_MS } from "@/config/numbers";
import { colors, fonts } from "./theme";
import { useReduceMotion } from "./motion";
import { t } from "@/i18n";

const native = Platform.OS !== "web";
const T = PAYMENT_ANIMATION_MAX_MS;

function useFade(still: boolean) {
  const fade = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    if (still) Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: native }).start();
  }, [still, fade]);
  return fade;
}

export function PaidView({ amount, detail, children }: { amount: string; detail?: string | null; children?: ReactNode }) {
  const still = useReduceMotion();
  const fade = useFade(still);
  const card = useState(() => new Animated.Value(1))[0];
  const drop = useState(() => new Animated.Value(0))[0];
  const ring = useState(() => new Animated.Value(0))[0];
  const words = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (still) return;
    // 0–160 ms the card folds; 140–520 the coin drops and bounces; 480–900 the ring; 400–700 the words.
    Animated.parallel([
      Animated.timing(card, { toValue: 0, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: native }),
      Animated.timing(drop, { toValue: 1, delay: 140, duration: 380, easing: Easing.out(Easing.back(1.8)), useNativeDriver: native }),
      Animated.timing(ring, { toValue: 1, delay: 480, duration: T - 480, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.timing(words, { toValue: 1, delay: 400, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
    ]).start();
  }, [still, card, drop, ring, words]);

  const coinStyle = still
    ? { opacity: fade }
    : { opacity: drop.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-220, 0] }) }] };
  const wordStyle = still ? { opacity: fade } : { opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] };

  return (
    <View style={styles.stage}>
      <View style={styles.coinBox}>
        {!still ? (
          <>
            <Animated.View style={[styles.card, { opacity: card, transform: [{ scaleY: card }] }]} />
            <Animated.View
              style={[
                styles.ring,
                { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.9] }) }] },
              ]}
            />
          </>
        ) : null}
        <Animated.View style={coinStyle}>
          <Image source={require("../../assets/brandmark.png")} style={styles.coin} resizeMode="contain" />
        </Animated.View>
      </View>
      <Animated.View style={[styles.words, wordStyle]}>
        <Text style={[styles.title, { color: colors.good }]}>{t().pos.paid}</Text>
        <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {amount}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </Animated.View>
      {children}
    </View>
  );
}

export function SentView({ amount, detail, children }: { amount: string; detail?: string | null; children?: ReactNode }) {
  const still = useReduceMotion();
  const fade = useFade(still);
  const lift = useState(() => new Animated.Value(0))[0];
  const settle = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (still) return;
    // 0–420 ms the coin and the amount fly up and out; 420–720 "Sent" settles in.
    Animated.parallel([
      Animated.timing(lift, { toValue: 1, duration: 420, easing: Easing.in(Easing.cubic), useNativeDriver: native }),
      Animated.timing(settle, { toValue: 1, delay: 420, duration: 300, easing: Easing.out(Easing.back(1.4)), useNativeDriver: native }),
    ]).start();
  }, [still, lift, settle]);

  const settleStyle = still
    ? { opacity: fade }
    : { opacity: settle.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: settle.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] };

  return (
    <View style={styles.stage}>
      <View style={styles.coinBox}>
        {!still ? (
          <Animated.View
            style={[
              styles.flyer,
              {
                opacity: lift.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
                transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -520] }) }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }],
              },
            ]}
          >
            <Image source={require("../../assets/brandmark.png")} style={styles.flyCoin} resizeMode="contain" />
            <Text style={styles.flyAmount}>{amount}</Text>
          </Animated.View>
        ) : null}
        <Animated.View style={settleStyle}>
          <Svg width={128} height={128} viewBox="0 0 128 128">
            <Circle cx={64} cy={64} r={58} fill="none" stroke={colors.good} strokeWidth={6} />
            <Path d="M38 66 L56 84 L92 46" fill="none" stroke={colors.good} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={[styles.words, settleStyle]}>
        <Text style={[styles.title, { color: colors.good }]}>{t().cashout.sent}</Text>
        <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
          {amount}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </Animated.View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "stretch", gap: 12, paddingTop: 40 },
  coinBox: { height: 220, alignItems: "center", justifyContent: "center" },
  card: { position: "absolute", width: 220, height: 220, borderRadius: 16, backgroundColor: colors.qrCard, borderWidth: 2.5, borderColor: colors.ink },
  ring: { position: "absolute", width: 190, height: 190, borderRadius: 95, borderWidth: 4, borderColor: colors.accentLight },
  coin: { width: 170, height: 170 },
  flyer: { position: "absolute", alignItems: "center", gap: 8 },
  flyCoin: { width: 120, height: 120 },
  flyAmount: { fontFamily: fonts.displayHeavy, fontSize: 40, color: colors.fg },
  words: { alignItems: "center", gap: 4 },
  title: { fontFamily: fonts.displayHeavy, fontSize: 44, lineHeight: 56 },
  amount: { fontFamily: fonts.displayHeavy, fontSize: 56, lineHeight: 70, color: colors.fg, letterSpacing: -1 },
  detail: { fontFamily: fonts.body, fontSize: 16, color: colors.muted, textAlign: "center" },
});
