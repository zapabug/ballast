// DES-07: the business name in the centre of the header. One tap copies the full address and
// it reads "Copied ✓" for NUM-23; nothing opens (zapa). With no address saved, nothing shows.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import * as Clipboard from "expo-clipboard";
import { onSavedAddress, readSavedAddress } from "@/settings/lightningAddress";
import { COPIED_FEEDBACK_MS } from "@/config/numbers";
import { businessName } from "./businessName";
import { colors, fonts } from "./theme";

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

export function BusinessName() {
  const address = useSavedAddress();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
    return () => clearTimeout(t);
  }, [copied]);
  const name = businessName(address);
  if (!address || !name) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}. Copies ${address}`}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      onPress={async () => {
        await Clipboard.setStringAsync(address);
        setCopied(true);
      }}
      style={({ pressed }) => [styles.pill, copied ? styles.copied : null, pressed ? { opacity: 0.8 } : null]}
    >
      <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.text, copied ? { color: colors.good } : null]}>
        {copied ? "Copied ✓" : name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 36 px tall plus the hit slop: a 48 px touch area.
  pill: { maxWidth: 190, height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.accentLine },
  copied: { borderColor: colors.good },
  // DES-07: the business name in the brandmark's light orange (zapa).
  text: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.accentLight },
});
