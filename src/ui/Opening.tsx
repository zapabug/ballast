// DES-08 Opening: the B picks up where the launch screen left it, drops a little and settles,
// bobbing twice like a weight finding its level; "allast" slides out from behind it; then the
// wordmark moves up into its place in the header while the first screen shows under it. At most
// NUM-20, only when the app starts (not back from the background), a tap skips it, and it never
// waits for the wallet. With Reduce motion on, the cover simply fades.
import { useEffect, useState } from "react";
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OPENING_MAX_MS } from "@/config/numbers";
import { colors } from "./theme";
import { useReduceMotion } from "./motion";

const native = Platform.OS !== "web";
/** The header's wordmark (Header → Wordmark size 17): the B is 17 × 1.35 px. */
const SIZE = 17;
const MARK = SIZE * 1.35;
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
  const [home] = useState(() => new Animated.Value(0));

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
    const t = (ms: number) => Math.min(ms, OPENING_MAX_MS);
    const a = Animated.parallel([
      // 0–480 ms: the B dips and bobs twice.
      Animated.sequence([
        Animated.timing(bob, { toValue: 6, duration: 150, easing: Easing.in(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: -2.5, duration: 120, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 1.5, duration: 110, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(bob, { toValue: 0, duration: 100, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      ]),
      // 380–680 ms: "allast" slides out from behind the B.
      Animated.timing(slide, { toValue: 1, delay: 380, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      // 720–1140 ms: the wordmark moves into the header.
      Animated.timing(home, { toValue: 1, delay: 720, duration: t(1140) - 720, easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
      // 780–1150 ms: the first screen shows under it.
      Animated.timing(cover, { toValue: 0, delay: 780, duration: t(1150) - 780, easing: Easing.out(Easing.quad), useNativeDriver: native }),
    ]);
    a.start(({ finished }) => finished && finish());
    return () => a.stop();
  }, [done, still, groupW, bob, slide, home, cover]);

  if (done) return null;

  // Where the header draws the wordmark (no back arrow on the first screen).
  const finalLeft = 12;
  const finalTop = insets.top + 28 - MARK / 2;
  const groupCx = finalLeft + groupW / 2;
  const groupCy = finalTop + MARK / 2;
  // Start: the B (not the whole wordmark) at the centre of the screen, START_SCALE bigger.
  const markOffset = MARK / 2 - groupW / 2; // the B's centre from the group's centre, unscaled
  const startDx = width / 2 - START_SCALE * markOffset - groupCx;
  const midDx = width / 2 - groupCx; // the whole wordmark centred, once "allast" is out
  const startDy = height / 2 - groupCy;

  const translateX = Animated.add(
    slide.interpolate({ inputRange: [0, 1], outputRange: [startDx, midDx] }),
    home.interpolate({ inputRange: [0, 1], outputRange: [0, -midDx] }),
  );
  const translateY = home.interpolate({ inputRange: [0, 1], outputRange: [startDy, 0] });
  const scale = home.interpolate({ inputRange: [0, 1], outputRange: [START_SCALE, 1] });

  return (
    <Pressable accessibilityLabel="Ballast" accessibilityHint="Tap to skip" onPress={finish} style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, opacity: cover }]} />
      {!still ? (
        <Animated.View
          pointerEvents="none"
          onLayout={(e: LayoutChangeEvent) => setGroupW(e.nativeEvent.layout.width)}
          style={[styles.group, { left: finalLeft, top: finalTop, opacity: groupW ? 1 : 0, transform: [{ translateX }, { translateY }, { scale }] }]}
        >
          <Animated.Text
            style={[
              styles.text,
              {
                opacity: slide,
                transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-MARK, 0] }) }],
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
  group: { position: "absolute", flexDirection: "row-reverse", alignItems: "center", gap: 1 },
  mark: { width: MARK, height: MARK },
  text: { fontWeight: "700", letterSpacing: 0.2, fontSize: SIZE, color: colors.wordmark },
});
