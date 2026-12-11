// Shows the 12 words once, with the KEY-06 notice, then goes to the backup check.
import { Redirect, router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useWallet } from "@/state/WalletContext";
import { Body, Button, Screen, Title, usePalette } from "@/ui/kit";
import { NoScreenshots } from "@/ui/NoScreenshots";

export default function Words() {
  const { pendingMnemonic, stage } = useWallet();
  const c = usePalette();
  if (stage === "locked") return <Redirect href="/unlock" />;
  if (!pendingMnemonic) return <Redirect href="/" />;
  const words = pendingMnemonic.split(" ");
  return (
    <Screen>
      <NoScreenshots />
      <Title>Write down your 12 words</Title>
      <Body tone="warn">These words are the only way back to your money if this device is lost or this browser is cleared. Nobody, including us, can recover them.</Body>
      <View style={styles.grid}>
        {words.map((w, i) => (
          <Text key={i} style={[styles.word, { color: c.fg, borderColor: c.line }]}>{`${i + 1}. ${w}`}</Text>
        ))}
      </View>
      <Button label="I wrote them down" onPress={() => router.push("/setup/check")} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  word: { width: "47%", fontSize: 17, padding: 8, borderWidth: 1, borderRadius: 6 },
});
