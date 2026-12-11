// PIN-08 only: a web wallet sealed before PIN-05 asks for its PIN once here, re-seals itself, and
// never asks again. A wallet made after PIN-05 opens straight into the POS (PIN-01). DES-21: keypad.
import { useState } from "react";
import { router } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { PinEntry } from "@/ui/PinEntry";
import { ErrorText, Screen, Title, errorMessage } from "@/ui/kit";
import { t } from "@/i18n";

export default function Unlock() {
  const { unlock } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async (pin: string) => {
    if (!isValidPin(pin, PIN_LENGTH)) return;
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
      <Title>{t().gate.unlock}</Title>
      <ErrorText error={error} />
      <PinEntry onDone={go} busy={busy} />
    </Screen>
  );
}
