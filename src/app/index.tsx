// Sends the merchant to the screen their wallet stage allows (docs/02 "Wallet").
import { Redirect } from "expo-router";
import { ActivityIndicator } from "react-native";
import { useWallet } from "@/state/WalletContext";
import { Screen } from "@/ui/kit";

export default function Gate() {
  const { stage } = useWallet();
  if (stage === "loading") return <Screen><ActivityIndicator /></Screen>;
  if (stage === "none") return <Redirect href="/setup" />;
  if (stage === "locked") return <Redirect href="/unlock" />; // PIN-08: only an old web vault ever gets here
  if (stage === "backup-pending") return <Redirect href="/setup/words" />;
  return <Redirect href="/pos" />;
}
