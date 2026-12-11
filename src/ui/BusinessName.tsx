// DES-07: the business name, in the till's display on the POS and in the centre of the header
// elsewhere. Orange capitals with no pill round it (zapa 2026-12-11). One tap copies the full
// address and it reads "Copied ✓" for NUM-23; nothing opens (zapa). With no address saved,
// nothing shows.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import * as Clipboard from "expo-clipboard";
import { onSavedAddress, readSavedAddress } from "@/settings/lightningAddress";
import { COPIED_FEEDBACK_MS } from "@/config/numbers";
import { businessName } from "./businessName";
import { colors, fonts } from "./theme";
import { t } from "@/i18n";

function useSavedAddress(): string | null {
  const [address, setAddress] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void readSavedAddress().then((a) => live && setAddress(a ?? null));
    const off = onSavedAddress((a) => setAddress(a));
    return () => {
      live = false;
      off();
    };
  }, []);
  return address;
}

/** "h3": a small heading centred under the header's bar (zapa 2026-12-11); "inline": in the till. */
export function BusinessName({ variant = "inline" }: { variant?: "inline" | "h3" }) {
  const address = useSavedAddress();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const name = businessName(address);
  if (!address || !name) return null;
  return (
    <Pressable
      accessibilityRole={variant === "h3" ? "header" : "button"}
      accessibilityLabel={t().businessName.copies(name, address)}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      onPress={async () => {
        await Clipboard.setStringAsync(address);
        setCopied(true);
      }}
      style={({ pressed }) => [styles.tap, variant === "h3" ? styles.tapH3 : null, pressed ? { opacity: 0.7 } : null]}
    >
      <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.text, variant === "h3" ? styles.h3 : null, copied ? styles.copied : null]}>
        {copied ? t().businessName.copied : name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 36 px tall plus the hit slop: a 48 px touch area.
  tap: { maxWidth: 200, height: 36, paddingHorizontal: 4, justifyContent: "center" },
  // DES-07: the business name in the brandmark's light orange, in capitals (zapa). A 3D edge was
  // tried and taken off (zapa: it read blurry).
  text: {
    fontFamily: fonts.displaySemi,
    fontSize: 12.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: colors.accentLight,
  },
  tapH3: { maxWidth: 320, height: 30 },
  h3: { fontSize: 13.5, letterSpacing: 1.3 },
  copied: { color: colors.good },
});
