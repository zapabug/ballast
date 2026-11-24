import { Stack } from "expo-router";
import { WalletProvider } from "@/state/WalletContext";
import { LedgerProvider } from "@/state/LedgerContext";

export default function RootLayout() {
  return (
    <WalletProvider>
      <LedgerProvider>
        <Stack screenOptions={{ headerShown: true, title: "Ballast" }} />
      </LedgerProvider>
    </WalletProvider>
  );
}
