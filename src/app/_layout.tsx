import "@/polyfills"; // first: crypto.getRandomValues on Android
import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { WalletProvider } from "@/state/WalletContext";
import { LedgerProvider } from "@/state/LedgerContext";
import { Wordmark } from "@/ui/Wordmark";
import { finishWipe } from "@/keys/wipe";

export default function RootLayout() {
  // STK-15: a Log out begun before a reload finishes before anything opens a database.
  const [ready, setReady] = useState(false);
  // STK-15: after Log out (Android) both providers start again from nothing.
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    void finishWipe().finally(() => setReady(true));
  }, []);
  if (!ready) return null;
  return (
    <WalletProvider key={epoch} onReset={() => setEpoch((n) => n + 1)}>
      <LedgerProvider>
        <Stack screenOptions={{ headerShown: true, title: "Ballast", headerTitle: () => <Wordmark size={17} /> }} />
      </LedgerProvider>
    </WalletProvider>
  );
}
