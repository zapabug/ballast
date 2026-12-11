// DES-21: the PIN is typed on the POS's own keypad, digits only, not the phone's keyboard. A row
// of dots fills as it is typed; the last digit sends it.
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { PIN_LENGTH } from "@/config/numbers";
import { Keypad } from "./Keypad";
import { colors } from "./theme";
import { t } from "@/i18n";

export function PinEntry({ onDone, busy = false, length = PIN_LENGTH }: { onDone: (pin: string) => Promise<void> | void; busy?: boolean; length?: number }) {
  const [pin, setPin] = useState("");
  const change = async (d: string) => {
    if (busy) return;
    setPin(d);
    if (d.length === length) {
      try {
        await onDone(d);
      } finally {
        setPin("");
      }
    }
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.dots} accessibilityLabel={t().gate.pinDigits(pin.length, length)}>
        {Array.from({ length }, (_, i) => (
          <View key={i} style={[styles.dot, i < pin.length ? styles.filled : null]} />
        ))}
      </View>
      {busy ? <ActivityIndicator color={colors.fg} /> : null}
      <Keypad digits={pin} onChange={(d) => void change(d)} max={length} pin />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20, paddingTop: 8 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 16 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.muted },
  filled: { backgroundColor: colors.accentLight, borderColor: colors.accentLight },
});
