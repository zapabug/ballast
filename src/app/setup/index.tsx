import { router } from "expo-router";
import { Body, Button, Screen, Title } from "@/ui/kit";

export default function SetupStart() {
  return (
    <Screen>
      <Title>Set up your wallet</Title>
      <Body>Your wallet lives on this device. No account, no email.</Body>
      <Button label="Create wallet" onPress={() => router.push("/setup/create")} />
      <Button kind="plain" label="Restore from 12 words" onPress={() => router.push("/setup/restore")} />
    </Screen>
  );
}
