// feat-auto-withdraw AW-01: the Auto-withdraw section of Settings (behind the PIN with the rest).
// Off → Set up → the amount and the address → the address shown back in fours → On.
import { useState } from "react";
import { useWallet } from "@/state/WalletContext";
import { useAutoWithdraw } from "@/state/AutoWithdrawContext";
import { writeAutoWithdraw } from "@/settings/autoWithdraw";
import { groupAddress, shortAddress } from "@/autowithdraw/rules";
import { parseEurCents } from "@/cashout/rules";
import { formatEur } from "@/pos/convert";
import { Body, Button, ErrorText, Field, Section } from "./kit";

type Step = { kind: "view" } | { kind: "edit" } | { kind: "check"; address: string; thresholdEurCents: number };

export function AutoWithdrawSection() {
  const { wallet, connected } = useWallet();
  const { setting } = useAutoWithdraw();
  const [step, setStep] = useState<Step>({ kind: "view" });
  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const edit = () => {
    setAmount(setting ? formatEur(setting.thresholdEurCents) : "");
    setAddress(setting?.address ?? "");
    setError(null);
    setStep({ kind: "edit" });
  };

  const next = async () => {
    setError(null);
    const cents = parseEurCents(amount);
    if (cents === null || cents <= 0) {
      setError("Enter an amount above €0.");
      return;
    }
    setBusy(true);
    try {
      const parsed = await wallet.parseBitcoinAddress(address);
      if (!parsed) setError("That isn't a bitcoin address.");
      else setStep({ kind: "check", address: parsed, thresholdEurCents: cents });
    } finally {
      setBusy(false);
    }
  };

  const save = async (on: boolean, s = setting) => {
    if (!s) return;
    setBusy(true);
    try {
      await writeAutoWithdraw({ ...s, on });
      setStep({ kind: "view" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Auto-withdraw">
      {step.kind === "edit" ? (
        <>
          <Field label="Send when sats reach (EUR)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <Field label="Your bitcoin address" value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} />
          <ErrorText error={error} />
          <Button label="Next" onPress={() => void next()} busy={busy} disabled={!connected || !amount.trim() || !address.trim()} />
          <Button kind="plain" label="Cancel" onPress={() => setStep({ kind: "view" })} disabled={busy} />
        </>
      ) : step.kind === "check" ? (
        <>
          <Body>{`When your sats reach €${formatEur(step.thresholdEurCents)}, all of them go to:`}</Body>
          <Body>{groupAddress(step.address)}</Body>
          <Body tone="warn">Every auto-withdraw goes to this address. Check it against your wallet.</Body>
          <Button label="Turn on" busy={busy} onPress={() => void save(true, { on: true, address: step.address, thresholdEurCents: step.thresholdEurCents })} />
          <Button kind="plain" label="Edit" onPress={() => setStep({ kind: "edit" })} disabled={busy} />
        </>
      ) : setting?.on ? (
        <>
          <Body>{`On: when your sats reach €${formatEur(setting.thresholdEurCents)}, all of them go to ${shortAddress(setting.address)}.`}</Body>
          <Button kind="plain" label="Turn off" onPress={() => void save(false)} busy={busy} />
          <Button kind="plain" label="Change" onPress={edit} disabled={busy} />
        </>
      ) : (
        <>
          <Body tone="muted">Send all your sats to your own bitcoin address when they reach an amount.</Body>
          <Button kind="plain" label="Set up" onPress={edit} />
        </>
      )}
    </Section>
  );
}
