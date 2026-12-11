// DES-06: the same dark header on every screen but the POS (which has none): a back arrow and the
// Ballast wordmark top left as it is, then the business name as a small heading on its own line,
// centred under the bar (DES-07, zapa 2026-12-11).
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Wordmark } from "./Wordmark";
import { BusinessName } from "./BusinessName";
import { colors } from "./theme";
import { t } from "@/i18n";

export function Header({ canGoBack, onBack }: { canGoBack: boolean; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        <View style={styles.side}>
          {canGoBack ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t().common.back} onPress={onBack} hitSlop={8} style={styles.back}>
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Path d="M15 5 L8 12 L15 19" stroke={colors.fg} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </Pressable>
          ) : null}
          <Wordmark size={17} />
        </View>
      </View>
      <View style={styles.under}>
        <BusinessName variant="h3" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.surface },
  row: { height: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  side: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  back: { width: 36, height: 40, alignItems: "center", justifyContent: "center", marginLeft: -6 },
  under: { alignItems: "center", paddingBottom: 6, marginTop: -12 }, // close under the wordmark (DES-26, zapa)
});
