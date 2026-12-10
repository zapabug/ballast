// EUR keypad (POS-01): digits fill from the right, two decimals.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePalette } from "./kit";
import { KEYPAD_MAX_DIGITS } from "@/config/numbers";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"] as const;

export function Keypad({ digits, onChange }: { digits: string; onChange: (d: string) => void }) {
  const c = usePalette();
  const press = (k: (typeof KEYS)[number]) => {
    if (k === "C") onChange("");
    else if (k === "⌫") onChange(digits.slice(0, -1));
    else if (digits.length < KEYPAD_MAX_DIGITS && !(digits === "" && k === "0")) onChange(digits + k);
  };
  return (
    <View style={styles.grid}>
      {KEYS.map((k) => (
        <Pressable
          key={k}
          accessibilityRole="button"
          accessibilityLabel={k === "⌫" ? "Delete" : k === "C" ? "Clear" : k}
          onPress={() => press(k)}
          style={({ pressed }) => [styles.key, { borderColor: c.line, opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[styles.keyText, { color: c.fg }]}>{k}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  key: { width: "32%", height: 60, borderWidth: 1, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  keyText: { fontSize: 26, fontWeight: "600" },
});
