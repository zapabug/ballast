// Small shared UI pieces. Function first; zapa judges the looks on a device.
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, useColorScheme, View, type TextInputProps } from "react-native";

export function usePalette() {
  const dark = useColorScheme() === "dark";
  return {
    bg: dark ? "#111111" : "#ffffff",
    fg: dark ? "#f2f2f2" : "#111111",
    muted: dark ? "#9a9a9a" : "#666666",
    line: dark ? "#333333" : "#dddddd",
    accent: "#e8743b",
    accentFg: "#ffffff",
    warn: dark ? "#ffb35c" : "#a35200",
    bad: dark ? "#ff7b7b" : "#b00020",
    good: dark ? "#7be08a" : "#1b7f2a",
  };
}

export function Screen({ children }: { children: ReactNode }) {
  const c = usePalette();
  return (
    // "handled": with the keyboard open, a tap on a button presses it (Android's default spends
    // the first tap closing the keyboard, so Unlock took two taps).
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
}

export function Title({ children, tone = "fg" }: { children: ReactNode; tone?: "fg" | "bad" }) {
  return <Text style={[styles.title, { color: usePalette()[tone] }]}>{children}</Text>;
}

export function Body({ children, tone = "fg" }: { children: ReactNode; tone?: "fg" | "muted" | "warn" | "bad" | "good" }) {
  return <Text style={[styles.body, { color: usePalette()[tone] }]}>{children}</Text>;
}

export function Big({ children }: { children: ReactNode }) {
  return <Text style={[styles.big, { color: usePalette().fg }]}>{children}</Text>;
}

/** "danger" is the red confirm for what can't be undone; "dangerPlain" the red button that opens it (STK-12). */
export function Button({
  label,
  onPress,
  kind = "primary",
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "plain" | "danger" | "dangerPlain";
  disabled?: boolean;
  busy?: boolean;
}) {
  const c = usePalette();
  const primary = kind === "primary" || kind === "danger";
  const tint = kind === "danger" || kind === "dangerPlain" ? c.bad : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? tint : "transparent",
          borderColor: primary || kind === "dangerPlain" ? tint : c.line,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? c.accentFg : c.fg} />
      ) : (
        <Text style={[styles.buttonText, { color: primary ? c.accentFg : kind === "dangerPlain" ? c.bad : c.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const c = usePalette();
  const { label, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <TextInput placeholderTextColor={c.muted} style={[styles.input, { color: c.fg, borderColor: c.line }, style]} {...rest} />
    </View>
  );
}

export function ErrorText({ error }: { error: string | null | undefined }) {
  if (!error) return null;
  return <Body tone="bad">{error}</Body>;
}

export { errorMessage } from "@/errors";

const styles = StyleSheet.create({
  screen: { flexGrow: 1, padding: 16 },
  column: { width: "100%", maxWidth: 480, alignSelf: "center", gap: 12 },
  title: { fontSize: 24, fontWeight: "700", marginTop: 8 },
  body: { fontSize: 16, lineHeight: 22 },
  big: { fontSize: 36, fontWeight: "700" },
  button: { minHeight: 48, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  buttonText: { fontSize: 17, fontWeight: "600" },
  field: { gap: 4 },
  label: { fontSize: 14 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 17 },
});
