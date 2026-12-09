// Create: PIN first (KEY-02), then the words are made on this device (KEY-01).
import { useState } from "react";
import { Redirect, router } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function Create() {
  const { create } = useWallet();
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useSetupGuard(busy);

  const ok = isValidPin(pin, PIN_LENGTH) && pin === pin2;

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await create(pin);
      router.replace("/setup/words");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (guard) return <Redirect href={guard} />;

  return (
    <Screen>
      <Title>Choose a PIN</Title>
      <Body>The PIN locks the wallet on this device. It is not a backup: only your 12 words are.</Body>
      <Field label={`PIN (${PIN_LENGTH} digits)`} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={PIN_LENGTH} />
      <Field label="PIN again" value={pin2} onChangeText={setPin2} keyboardType="number-pad" secureTextEntry maxLength={PIN_LENGTH} />
      <ErrorText error={error} />
      <Button label="Create wallet" onPress={go} disabled={!ok} busy={busy} />
    </Screen>
  );
}
