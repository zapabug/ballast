// Restore from 12 words (BEH-01: straight to ready). DES-21: the new PIN is typed on the keypad,
// twice, after the words; DES-12: back goes one step (again → PIN → words).
import { useState } from "react";
import { Redirect, router, usePreventRemove } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { isValidMnemonic } from "@/keys/mnemonic";
import { PinEntry } from "@/ui/PinEntry";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";
import { NoScreenshots } from "@/ui/NoScreenshots";

type Step = "words" | "pin" | "again";

export default function Restore() {
  const { restore } = useWallet();
  const [words, setWords] = useState("");
  const [step, setStep] = useState<Step>("words");
  const [first, setFirst] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useSetupGuard(busy);
  usePreventRemove(step !== "words" && !busy, () => {
    setError(null);
    setStep(step === "again" ? "pin" : "words");
  });

  const again = async (pin: string) => {
    if (pin !== first) {
      setStep("pin");
      setError("The PINs don't match. Choose your PIN again.");
      return;
    }
    if (!isValidPin(pin, PIN_LENGTH)) return;
    setBusy(true);
    setError(null);
    try {
      await restore(words, pin);
      router.replace("/setup/stack");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  if (guard) return <Redirect href={guard} />;

  if (step === "words") {
    return (
      <Screen>
        <NoScreenshots />
        <Title>Restore from 12 words</Title>
        <Field label="Your 12 words, separated by spaces" value={words} onChangeText={setWords} autoCapitalize="none" autoCorrect={false} multiline secureTextEntry={false} />
        {words.trim() && !isValidMnemonic(words) ? <Body tone="muted">Not a valid 12-word backup yet.</Body> : null}
        <Button label="Next" onPress={() => setStep("pin")} disabled={!isValidMnemonic(words)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>{step === "pin" ? "New PIN for this device" : "Enter your PIN again"}</Title>
      <Body tone="muted">{`${PIN_LENGTH} digits. It locks the wallet on this device.`}</Body>
      <ErrorText error={error} />
      {step === "pin" ? (
        <PinEntry
          key="pin"
          onDone={(pin) => {
            setError(null);
            setFirst(pin);
            setStep("again");
          }}
        />
      ) : (
        <PinEntry key="again" onDone={again} busy={busy} />
      )}
    </Screen>
  );
}
