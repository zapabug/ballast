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
import { t } from "@/i18n";

type Step = "words" | "pin" | "again";

export default function Restore() {
  const m = t();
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
      setError(m.setup.pinMismatch);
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
        <Title>{m.setup.restoreTitle}</Title>
        <Field label={m.setup.restoreLabel} value={words} onChangeText={setWords} autoCapitalize="none" autoCorrect={false} multiline secureTextEntry={false} />
        {words.trim() && !isValidMnemonic(words) ? <Body tone="muted">{m.setup.notValidYet}</Body> : null}
        <Button label={m.common.next} onPress={() => setStep("pin")} disabled={!isValidMnemonic(words)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>{step === "pin" ? m.setup.newPin : m.setup.pinAgain}</Title>
      <Body tone="muted">{m.setup.pinShort(PIN_LENGTH)}</Body>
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
