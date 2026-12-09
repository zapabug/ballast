// Restore from 12 words (BEH-01: straight to ready).
import { useState } from "react";
import { Redirect, router } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { isValidMnemonic } from "@/keys/mnemonic";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function Restore() {
  const { restore } = useWallet();
  const [words, setWords] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useSetupGuard(busy);

  const ok = isValidMnemonic(words) && isValidPin(pin, PIN_LENGTH) && pin === pin2;

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await restore(words, pin);
      router.replace("/setup/stable");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  if (guard) return <Redirect href={guard} />;

  return (
    <Screen>
      <Title>Restore from 12 words</Title>
      <Field label="Your 12 words, separated by spaces" value={words} onChangeText={setWords} autoCapitalize="none" autoCorrect={false} multiline secureTextEntry={false} />
      {words.trim() && !isValidMnemonic(words) ? <Body tone="muted">Not a valid 12-word backup yet.</Body> : null}
      <Field label={`New PIN for this device (${PIN_LENGTH} digits)`} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={PIN_LENGTH} />
      <Field label="PIN again" value={pin2} onChangeText={setPin2} keyboardType="number-pad" secureTextEntry maxLength={PIN_LENGTH} />
      <ErrorText error={error} />
      <Button label="Restore" onPress={go} disabled={!ok} busy={busy} />
    </Screen>
  );
}
