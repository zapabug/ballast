import "@/polyfills"; // first: crypto.getRandomValues on Android
import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { WalletProvider } from "@/state/WalletContext";
import { LedgerProvider } from "@/state/LedgerContext";
import { Header } from "@/ui/Header";
import { FONT_FILES } from "@/ui/fonts";
import { colors } from "@/ui/theme";
import { finishWipe } from "@/keys/wipe";

export default function RootLayout() {
  // STK-15: a Log out begun before a reload finishes before anything opens a database.
  const [ready, setReady] = useState(false);
  // STK-15: after Log out (Android) both providers start again from nothing.
  const [epoch, setEpoch] = useState(0);
  // DES-03: the fonts load before the first screen; if they can't, the phone's own font is used.
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  useEffect(() => {
    void finishWipe().finally(() => setReady(true));
  }, []);
  if (!ready || (!fontsLoaded && !fontError)) return null;
  return (
    <WalletProvider key={epoch} onReset={() => setEpoch((n) => n + 1)}>
      <LedgerProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            title: "Ballast",
            header: ({ navigation, back }) => <Header canGoBack={!!back} onBack={() => navigation.goBack()} />,
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
      </LedgerProvider>
    </WalletProvider>
  );
}
