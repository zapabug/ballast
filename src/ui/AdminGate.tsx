// PIN-03: everything except the charge flow asks for the PIN once per session. Wrong PIN shows
// "Wrong PIN" and keeps the screen closed (PIN-04); one right PIN opens every admin screen.
// DES-21: the PIN is typed on the keypad.
import { useState, type ReactNode } from "react";
import { useWallet } from "@/state/WalletContext";
import { PIN_LENGTH } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { Body, ErrorText, Screen, Title, errorMessage } from "./kit";
import { PinEntry } from "./PinEntry";
import { t } from "@/i18n";

export function AdminGate({ children }: { children: ReactNode }) {
  const { adminUnlocked, verifyAdminPin } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (adminUnlocked) return <>{children}</>;

  const submit = async (pin: string) => {
    if (!isValidPin(pin, PIN_LENGTH)) return;
    setBusy(true);
    setError(null);
    try {
      if (!(await verifyAdminPin(pin))) setError(t().errors.wrongPin);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>{t().gate.enterPin}</Title>
      <Body tone="muted">{t().gate.needsPin}</Body>
      <ErrorText error={error} />
      <PinEntry onDone={submit} busy={busy} />
    </Screen>
  );
}
