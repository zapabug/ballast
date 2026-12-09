import { Stack } from "expo-router";
import { WalletProvider } from "@/state/WalletContext";
import { LedgerProvider } from "@/state/LedgerContext";
import { Wordmark } from "@/ui/Wordmark";

export default function RootLayout() {
  return (
    <WalletProvider>
      <LedgerProvider>
        <Stack screenOptions={{ headerShown: true, title: "Ballast", headerTitle: () => <Wordmark size={17} /> }} />
      </LedgerProvider>
    </WalletProvider>
  );
}
