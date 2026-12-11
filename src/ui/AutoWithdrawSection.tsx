// feat-auto-withdraw AW-01: the Auto-withdraw section of Settings (behind the PIN with the rest).
// Off → Set up → the address and the amount → the address shown back in fours → On.
import { useState } from "react";
import { View } from "react-native";
import { useWallet } from "@/state/WalletContext";
import { useAutoWithdraw } from "@/state/AutoWithdrawContext";
import { writeAutoWithdraw } from "@/settings/autoWithdraw";
import { bareBitcoinAddress, groupAddress, shortAddress } from "@/autowithdraw/rules";
import { AUTO_WITHDRAW_RECOMMENDED_EUR_CENTS } from "@/config/numbers";
import { ScanButton } from "./ScanButton";
import { parseEurCents } from "@/cashout/rules";
import { t } from "@/i18n";
import * as fmt from "@/i18n/format";
import { Body, Button, ErrorText, Field, Section } from "./kit";

type Step = { kind: "view" } | { kind: "edit" } | { kind: "check"; address: string; thresholdEurCents: number };

export function AutoWithdrawSection() {
  const m = t();
  const { wallet, connected } = useWallet();
  const { setting } = useAutoWithdraw();
  const [step, setStep] = useState<Step>({ kind: "view" });
  const [amount, setAmount] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const edit = () => {
    setAmount(fmt.eurField(setting?.thresholdEurCents ?? AUTO_WITHDRAW_RECOMMENDED_EUR_CENTS)); // NUM-26
    setAddress(setting?.address ?? "");
    setError(null);
    setStep({ kind: "edit" });
  };

  const next = async () => {
    setError(null);
    const cents = parseEurCents(amount);
    if (cents === null || cents <= 0) {
      setError(m.autoWithdraw.aboveZero(fmt.eurShort(0)));
      return;
    }
    setBusy(true);
    try {
      const parsed = await wallet.parseBitcoinAddress(bareBitcoinAddress(address));
      if (!parsed) setError(m.autoWithdraw.notAddress);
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
    <Section title={m.autoWithdraw.title}>
      {step.kind === "edit" ? (
        <>
          <Field label={m.autoWithdraw.address} value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} />
          <Field label={m.autoWithdraw.amount} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <Body tone="muted">{m.autoWithdraw.recommended(fmt.eurShort(AUTO_WITHDRAW_RECOMMENDED_EUR_CENTS))}</Body>
          <ErrorText error={error} />
          {/* zapa: Next and Scan side by side; Scan reads the address's QR code (DES-30). */}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button label={m.common.next} onPress={() => void next()} busy={busy} disabled={!connected || !amount.trim() || !address.trim()} />
            </View>
            <View style={{ flex: 1 }}>
              <ScanButton disabled={busy} onError={setError} onScan={(text) => setAddress(bareBitcoinAddress(text))} />
            </View>
          </View>
          <Button kind="plain" label={m.common.cancel} onPress={() => setStep({ kind: "view" })} disabled={busy} />
        </>
      ) : step.kind === "check" ? (
        <>
          <Body>{m.autoWithdraw.checkIntro(fmt.eur(step.thresholdEurCents))}</Body>
          <Body>{groupAddress(step.address)}</Body>
          <Body tone="warn">{m.autoWithdraw.checkWarn}</Body>
          <Button label={m.common.turnOn} busy={busy} onPress={() => void save(true, { on: true, address: step.address, thresholdEurCents: step.thresholdEurCents })} />
          <Button kind="plain" label={m.autoWithdraw.edit} onPress={() => setStep({ kind: "edit" })} disabled={busy} />
        </>
      ) : setting?.on ? (
        <>
          <Body>{m.autoWithdraw.on(fmt.eur(setting.thresholdEurCents), shortAddress(setting.address))}</Body>
          <Button kind="plain" label={m.common.turnOff} onPress={() => void save(false)} busy={busy} />
          <Button kind="plain" label={m.autoWithdraw.change} onPress={edit} disabled={busy} />
        </>
      ) : (
        <>
          <Body tone="muted">{m.autoWithdraw.offNote}</Body>
          <Button kind="plain" label={m.autoWithdraw.setUp} onPress={edit} />
        </>
      )}
    </Section>
  );
}
