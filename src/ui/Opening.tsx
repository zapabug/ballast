// DES-08 Opening: the B picks up where the launch screen left it, drops a little and settles,
// bobbing twice like a weight finding its level; "allast" slides out from behind it; then the
// wordmark fades where it is while the first screen shows under it (the POS has no header to fly
// to since zapa's "one till", 2026-12-11). At most
// NUM-20, only when the app starts (not back from the background), a tap skips it, and it never
// waits for the wallet. With Reduce motion on, the cover simply fades.
import { t } from "@/i18n";
import { useEffect, useState } from "react";
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OPENING_MAX_MS } from "@/config/numbers";
import { colors, fonts } from "./theme";
import { wordmarkMetrics } from "./Wordmark";
import { useReduceMotion } from "./motion";

const native = Platform.OS !== "web";
/** The header's wordmark (Header → Wordmark size 17): the B is 17 × 1.35 px. */
const SIZE = 17;
const WM = wordmarkMetrics(SIZE);
const MARK = WM.mark;
/** How much bigger the B starts, about the launch screen's brandmark (app.json imageWidth). */
const START_SCALE = 4;

let played = false;

export function Opening() {
  const [done, setDone] = useState(played);
  const still = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [groupW, setGroupW] = useState(0);
  const [cover] = useState(() => new Animated.Value(1));
  const [bob] = useState(() => new Animated.Value(0));
  const [slide] = useState(() => new Animated.Value(0));

  const finish = () => {
    played = true;
    setDone(true);
  };

  useEffect(() => {
    if (done) return;
    if (still) {
      const a = Animated.timing(cover, { toValue: 0, duration: 200, useNativeDriver: native });
      a.start(() => finish());
      return () => a.stop();
    }
    if (!groupW) return;
    // The timings below are drawn on a 1.2 s plan and stretched to NUM-20 (zapa: twice as slow).
    const t = (ms: number) => (ms / 1200) * OPENING_MAX_MS;
    const a = Animated.parallel([
      // 0–480 ms of the plan: the B dips and bobs twice.
      Animated.sequence([
        Animated.timing(bob, { toValue: 6, duration: t(150), easing: Easing.in(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: -2.5, duration: t(120), easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 1.5, duration: t(110), easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: t(100), easing: Easing.out(Easing.quad), useNativeDriver: native }),
      ]),
      // 380–680 ms: "allast" slides out from behind the B.
      Animated.timing(slide, { toValue: 1, delay: t(380), duration: t(300), easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      // 780–1150 ms: the wordmark fades and the first screen shows under it.
      Animated.timing(cover, { toValue: 0, delay: t(780), duration: t(1150 - 780), easing: Easing.out(Easing.quad), useNativeDriver: native }),
    ]);
    a.start(({ finished }) => finished && finish());
    return () => a.stop();
  }, [done, still, groupW, bob, slide, cover]);

  if (done) return null;

  // The group is laid out at the header's wordmark spot, then moved to the centre of the screen.
  const finalLeft = 12;
  const finalTop = insets.top + 28 - MARK / 2;
  const groupCx = finalLeft + groupW / 2;
  const groupCy = finalTop + MARK / 2;
  // Start: the B (not the whole wordmark) at the centre of the screen, START_SCALE bigger.
  const markOffset = MARK / 2 - groupW / 2; // the B's centre from the group's centre, unscaled
  const startDx = width / 2 - START_SCALE * markOffset - groupCx;
  const midDx = width / 2 - groupCx; // the whole wordmark centred, once "allast" is out
  const startDy = height / 2 - groupCy;

  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [startDx, midDx] });

  return (
    <Pressable accessibilityLabel="Ballast" accessibilityHint={t().pos.skipOpening} onPress={finish} style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: cover }]} />
      {!still ? (
        <Animated.View
          pointerEvents="none"
          onLayout={(e: LayoutChangeEvent) => setGroupW(e.nativeEvent.layout.width)}
          style={[styles.group, { left: finalLeft, top: finalTop, opacity: groupW ? cover : 0, transform: [{ translateX }, { translateY: startDy }, { scale: START_SCALE }] }]}
        >
          <Animated.Text
            allowFontScaling={false} // DES-25: stays the B's size whatever the phone's font size
            style={[
              styles.text,
              {
                opacity: slide,
                transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-MARK, 0] }) }, { skewX: WM.lean }],
              },
            ]}
          >
            allast
          </Animated.Text>
          <Animated.View style={[styles.mark, { transform: [{ translateY: bob }] }]}>
            <Image source={require("../../assets/brandmark.png")} style={{ width: MARK, height: MARK }} resizeMode="contain" />
          </Animated.View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The text is drawn first so the B sits in front of it while "allast" slides out from behind.
  // The text sits on the B's baseline, as in the header's Wordmark.
  group: { position: "absolute", flexDirection: "row-reverse", alignItems: "flex-start", height: MARK },
  mark: { width: MARK, height: MARK },
  text: {
    fontFamily: fonts.bodyBold,
    letterSpacing: 0.2,
    fontSize: WM.fontSize,
    lineHeight: WM.lineHeight,
    marginTop: WM.textTop,
    marginLeft: WM.gap,
    transformOrigin: WM.leanOrigin,
    color: colors.wordmark,
    includeFontPadding: false,
  },
});
