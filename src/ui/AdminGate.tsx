// PIN-03: everything except the charge flow asks for the PIN once per session. Wrong PIN shows
// "Wrong PIN" and keeps the screen closed (PIN-04); one right PIN opens every admin screen.
import { useState, type ReactNode } from "react";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "./kit";

export function AdminGate({ children }: { children: ReactNode }) {
  const { adminUnlocked, verifyAdminPin } = useWallet();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (adminUnlocked) return <>{children}</>;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (await verifyAdminPin(pin)) setPin("");
      else setError("Wrong PIN");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>Enter PIN</Title>
      <Body tone="muted">The wallet behind this screen needs your PIN.</Body>
      <Field
        label="PIN"
        value={pin}
        onChangeText={setPin}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={PIN_LENGTH}
        onSubmitEditing={submit}
      />
      <ErrorText error={error} />
      <Button label="Unlock" onPress={submit} busy={busy} disabled={!isValidPin(pin, PIN_LENGTH)} />
    </Screen>
  );
}
