// Small shared UI pieces, in the design pass's look (feat-design-pass Part A): dark always,
// Jukestr's fonts, and buttons with a black outline and a hard shadow that sink when pressed.
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextInputProps } from "react-native";
import { colors, fonts, layout } from "./theme";
import { useReduceMotion } from "./motion";

/** DES-01: one dark palette; kept as a hook so screens read it the same way as before. */
export function usePalette() {
  return colors;
}

/** On a phone, boxes run edge to edge (layout.bleedMax). */
export function useFullBleed(): boolean {
  return useWindowDimensions().width <= layout.bleedMax;
}

export function Screen({ children }: { children: ReactNode }) {
  return (
    // "handled": with the keyboard open, a tap on a button presses it (Android's default spends
    // the first tap closing the keyboard, so Unlock took two taps).
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
}

export function Title({ children, tone = "fg" }: { children: ReactNode; tone?: "fg" | "bad" }) {
  return <Text style={[styles.title, { color: colors[tone] }]}>{children}</Text>;
}

export function Body({ children, tone = "fg" }: { children: ReactNode; tone?: "fg" | "muted" | "warn" | "bad" | "good" }) {
  return <Text style={[styles.body, { color: colors[tone] }]}>{children}</Text>;
}

export function Big({ children }: { children: ReactNode }) {
  return <Text style={styles.big}>{children}</Text>;
}

/** DES-19: a group of settings on its own card, with a small heading. */
export function Section({ title, tone = "fg", children }: { title: string; tone?: "fg" | "bad"; children: ReactNode }) {
  return (
    <View style={[styles.section, tone === "bad" ? { borderColor: colors.bad } : null]}>
      <Text style={[styles.sectionTitle, { color: tone === "bad" ? colors.bad : colors.muted }]}>{title}</Text>
      {children}
    </View>
  );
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
  const still = useReduceMotion();
  const filled = kind === "primary" || kind === "danger";
  const off = disabled || busy;
  const tint = kind === "danger" || kind === "dangerPlain" ? colors.bad : colors.accent;
  // DES-05: disabled is flat grey, not faded orange.
  const bg = filled ? (disabled ? colors.disabledBg : tint) : "transparent";
  const border = filled ? (disabled ? colors.disabledBg : colors.ink) : kind === "dangerPlain" ? colors.bad : colors.line;
  const text = disabled ? colors.disabledFg : filled ? colors.onAccent : kind === "dangerPlain" ? colors.bad : colors.fg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border, borderWidth: filled ? 2 : 1.5 },
        filled && !disabled ? (pressed && !still ? styles.sunk : styles.raised) : null,
        pressed && still ? { opacity: 0.8 } : null,
      ]}
    >
      {busy ? <ActivityIndicator color={text} /> : <Text style={[styles.buttonText, { color: text }]}>{label}</Text>}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.muted} style={[styles.input, style]} {...rest} />
    </View>
  );
}

export function ErrorText({ error }: { error: string | null | undefined }) {
  if (!error) return null;
  return <Body tone="bad">{error}</Body>;
}

export { errorMessage } from "@/errors";

const styles = StyleSheet.create({
  screen: { flexGrow: 1, padding: layout.screenPad },
  column: { width: "100%", maxWidth: layout.columnMax, alignSelf: "center", gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 22, lineHeight: 30, marginTop: 8 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22 },
  big: { fontFamily: fonts.displayHeavy, fontSize: 36, lineHeight: 46, color: colors.fg },
  section: { gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  sectionTitle: { fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 1, textTransform: "uppercase" },
  button: { minHeight: 50, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  // DES-05: a small hard shadow; pressed, the button sinks onto it.
  raised: { boxShadow: "3px 3px 0px #000000" },
  sunk: { boxShadow: "1px 1px 0px #000000", transform: [{ translateX: 2 }, { translateY: 2 }] },
  buttonText: { fontFamily: fonts.bodyBold, fontSize: 17 },
  field: { gap: 6 },
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    fontSize: 17,
    fontFamily: fonts.body,
    color: colors.fg,
  },
});
