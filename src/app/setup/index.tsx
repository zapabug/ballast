import { useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";
import { Redirect, router } from "expo-router";
import { keySkipped, resolveApiKey } from "@/settings/breezKey";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { Body, Button, Screen, Title } from "@/ui/kit";

export default function SetupStart() {
  const guard = useSetupGuard();
  // FR-04: no key on this device and none built in → the key screen comes first.
  const [needKey, setNeedKey] = useState<boolean | null>(null);
  useEffect(() => {
    void resolveApiKey().then((r) => setNeedKey(r.source === "none" && !keySkipped()));
  }, []);

  if (guard) return <Redirect href={guard} />;
  if (needKey === null) return <Screen><ActivityIndicator /></Screen>;
  if (needKey) return <Redirect href="/setup/key" />;

  return (
    <Screen>
      <Title>Set up your wallet</Title>
      <Body>Your wallet lives on this device. No account, no email.</Body>
      <Button label="Create wallet" onPress={() => router.push("/setup/create")} />
      <Button kind="plain" label="Restore from 12 words" onPress={() => router.push("/setup/restore")} />
    </Screen>
  );
}
