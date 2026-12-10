// DES-06: the same dark header on every screen: a back arrow (not on the POS), the Ballast
// wordmark top left as it is, and the business name in the centre (DES-07).
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Wordmark } from "./Wordmark";
import { BusinessName } from "./BusinessName";
import { colors } from "./theme";

export function Header({ canGoBack, onBack }: { canGoBack: boolean; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <View style={styles.side}>
          {canGoBack ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={8} style={styles.back}>
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Path d="M15 5 L8 12 L15 19" stroke={colors.fg} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
          ) : null}
          <Wordmark size={17} />
        </View>
        <BusinessName />
        <View style={styles.side} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.surface },
  row: { height: 56, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  side: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  back: { width: 36, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -6 },
});
