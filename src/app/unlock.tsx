// PIN-08 only: a web wallet sealed before PIN-05 asks for its PIN once here, re-seals itself, and
// never asks again. A wallet made after PIN-05 opens straight into the POS (PIN-01).
import { useState } from "react";
import { router } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function Unlock() {
  const { unlock } = useWallet();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await unlock(pin);
      router.replace("/");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>Unlock</Title>
      <Field label="PIN" value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={PIN_LENGTH} onSubmitEditing={go} />
      <ErrorText error={error} />
      <Button label="Unlock" onPress={go} disabled={!isValidPin(pin, PIN_LENGTH)} busy={busy} />
    </Screen>
  );
}
