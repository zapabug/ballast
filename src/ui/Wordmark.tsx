// The wordmark: the brandmark stands for the "B", the text is "allast", together they read "Ballast".
import { Image, StyleSheet, Text, View } from "react-native";

export function Wordmark({ size = 18 }: { size?: number }) {
  return (
    <View
      style={styles.row}
      accessibilityRole="header"
      accessible
      accessibilityLabel="Ballast"
    >
      <Image
        source={require("../../assets/brandmark.png")}
        style={{ width: size * 1.35, height: size * 1.35 }}
        resizeMode="contain"
      />
      <Text
        style={[styles.text, { color: "hsl(219, 95%, 37%)", fontSize: size }]}
      >
        allast
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 1 },
  text: { fontWeight: "700", letterSpacing: 0.2 },
});
