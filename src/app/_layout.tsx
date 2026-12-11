import "@/polyfills"; // first: crypto.getRandomValues on Android
import "@/i18n/device"; // second: the language (feat-pt-pt PT-01) before any screen
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { WalletProvider } from "@/state/WalletContext";
import { LedgerProvider } from "@/state/LedgerContext";
import { AutoWithdrawProvider } from "@/state/AutoWithdrawContext";
import { Header } from "@/ui/Header";
import { Opening } from "@/ui/Opening";
import { FONT_FILES } from "@/ui/fonts";
import { colors } from "@/ui/theme";
import { finishWipe } from "@/keys/wipe";

// DES-08/DES-13: the launch screen stays until the fonts are in, then the opening picks up from it.
void SplashScreen.preventAutoHideAsync();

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
  const show = ready && (fontsLoaded || !!fontError);
  useEffect(() => {
    if (show) SplashScreen.hide();
  }, [show]);
  if (!show) return null;
  return (
    <WalletProvider key={epoch} onReset={() => setEpoch((n) => n + 1)}>
      <LedgerProvider>
        <AutoWithdrawProvider>
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <Stack
            screenOptions={{
              title: "Ballast",
              header: ({ navigation, back }) => <Header canGoBack={!!back} onBack={() => navigation.goBack()} />,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            {/* The POS has no header: the till is the whole screen (zapa 2026-12-11). */}
            <Stack.Screen name="pos" options={{ headerShown: false }} />
          </Stack>
          {/* DES-08: over the first screen, once per start. */}
          <Opening />
        </View>
        </AutoWithdrawProvider>
      </LedgerProvider>
    </WalletProvider>
  );
}
