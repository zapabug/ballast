// Create: PIN first (KEY-02), then the words are made on this device (KEY-01). DES-21: the PIN is
// typed on the keypad, twice; DES-12: back from the second time goes to the first.
import { useState } from "react";
import { Redirect, router, usePreventRemove } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { PinEntry } from "@/ui/PinEntry";
import { Body, ErrorText, Screen, Title, errorMessage } from "@/ui/kit";

export default function Create() {
  const { create } = useWallet();
  const [first, setFirst] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useSetupGuard(busy);
  usePreventRemove(first !== null && !busy, () => {
    setFirst(null);
    setError(null);
  });

  const again = async (pin: string) => {
    if (pin !== first) {
      setFirst(null);
      setError("The PINs don't match. Choose your PIN again.");
      return;
    }
    if (!isValidPin(pin, PIN_LENGTH)) return;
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
      <Title>{first === null ? "Choose a PIN" : "Enter your PIN again"}</Title>
      <Body>{`The PIN (${PIN_LENGTH} digits) locks the wallet on this device. It is not a backup: only your 12 words are.`}</Body>
      <ErrorText error={error} />
      {first === null ? (
        <PinEntry
          key="first"
          onDone={(pin) => {
            setError(null);
            setFirst(pin);
          }}
        />
      ) : (
        <PinEntry key="again" onDone={again} busy={busy} />
      )}
    </Screen>
  );
}
