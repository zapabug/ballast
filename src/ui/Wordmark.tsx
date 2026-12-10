// The wordmark: the brandmark stands for the "B", the text is "allast", together they read "Ballast".
// As it is (zapa), in a lighter shade of its blue so it reads on dark (DES-06).
import { Image, StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

export function Wordmark({ size = 18 }: { size?: number }) {
  return (
    <View style={styles.row} accessibilityRole="header" accessible accessibilityLabel="Ballast">
      <Image source={require("../../assets/brandmark.png")} style={{ width: size * 1.35, height: size * 1.35 }} resizeMode="contain" />
      <Text style={[styles.text, { fontSize: size }]}>allast</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 1 },
  text: { fontWeight: "700", letterSpacing: 0.2, color: colors.wordmark },
});
