import { Stack } from "expo-router";
import { WalletProvider } from "@/state/WalletContext";

export default function RootLayout() {
  return (
    <WalletProvider>
      <Stack screenOptions={{ headerShown: true, title: "Bacon Wallet" }} />
    </WalletProvider>
  );
}
