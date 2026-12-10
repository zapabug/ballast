// M1 send: paste a BOLT11 invoice → prepare → confirm → send. Lightning addresses come in M4 (docs/05).
// STK-11: paid from sats; if the sats don't cover it, from USD. Conversions are held from Continue to the result.
import { useEffect, useRef, useState } from "react";
import { Redirect } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { sendWhenLeavesFree } from "@/wallet/leaves";
import { AdminGate } from "@/ui/AdminGate";
import { useNow } from "@/ui/useNow";
import type { PreparedSend, SendTarget, WalletPayment } from "@/wallet/adapter";
import { Big, Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

function SendInner() {
  const guard = useReadyGuard();
  const { wallet, refreshBalances, balances, holdConversions } = useWallet();
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const unhold = () => {
    release.current?.();
    release.current = null;
  };
  const [input, setInput] = useState("");
  const [target, setTarget] = useState<SendTarget | null>(null);
  const [amount, setAmount] = useState("");
  const [prepared, setPrepared] = useState<PreparedSend | null>(null);
  const [result, setResult] = useState<WalletPayment | null>(null);
  const [busy, setBusy] = useState(false);
  /** STK-16: waiting for Breez to finish reorganizing the wallet before paying. */
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();
  if (guard) return <Redirect href={guard} />;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    unhold();
    setInput("");
    setTarget(null);
    setAmount("");
    setPrepared(null);
    setResult(null);
    setError(null);
  };

  if (result) {
    return (
      <Screen>
        <Title>{result.status === "failed" ? "Payment failed" : result.status === "pending" ? "Payment pending" : "Sent"}</Title>
        <Big>{result.amountSats.toLocaleString("en")} sats</Big>
        <Body tone="muted">Fee {result.feesSats.toLocaleString("en")} sats</Body>
        <Button label="Done" onPress={reset} />
      </Screen>
    );
  }

  if (prepared) {
    return (
      <Screen>
        <Title>Confirm</Title>
        <Big>{prepared.amountSats.toLocaleString("en")} sats</Big>
        <Body>Fee {prepared.feeSats.toLocaleString("en")} sats</Body>
        <ErrorText error={error} />
        {waiting ? <Body tone="muted">Finishing the last payment…</Body> : null}
        <Button
          label="Send"
          busy={busy}
          onPress={() =>
            run(async () => {
              setResult(await sendWhenLeavesFree(wallet, prepared, setWaiting)); // STK-16/STK-17
              await refreshBalances();
              unhold();
            })
          }
        />
        <Button kind="plain" label="Cancel" onPress={reset} />
      </Screen>
    );
  }

  if (target) {
    if (target.kind !== "bolt11") {
      return (
        <Screen>
          <ErrorText
            error={target.kind === "lnurl" ? "That's a Lightning address. Use Cash out to pay it." : `This app can't pay a ${target.type}. Paste a Lightning invoice.`}
          />
          <Button kind="plain" label="Back" onPress={reset} />
        </Screen>
      );
    }
    const expired = target.expiresAt * 1000 < now;
    const sats = Number.parseInt(amount, 10);
    return (
      <Screen>
        <Title>Pay invoice</Title>
        {target.description ? <Body>{target.description}</Body> : null}
        {target.amountSats !== undefined ? (
          <Big>{target.amountSats.toLocaleString("en")} sats</Big>
        ) : (
          <Field label="Amount (sats)" value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ""))} keyboardType="number-pad" />
        )}
        {expired ? <ErrorText error="This invoice has expired." /> : null}
        <ErrorText error={error} />
        <Button
          label="Continue"
          busy={busy}
          disabled={expired || (target.amountSats === undefined && !(sats > 0))}
          onPress={() =>
            run(async () => {
              const amount = target.amountSats ?? sats;
              const from = amount > (balances?.sats ?? 0) && balances?.stable && balances.stable.amount > 0n ? "stable" : "sats";
              release.current ??= holdConversions();
              try {
                setPrepared(await wallet.prepareSend(target, target.amountSats === undefined ? sats : undefined, from));
              } catch (e) {
                unhold();
                throw e;
              }
            })
          }
        />
        <Button kind="plain" label="Cancel" onPress={reset} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Send</Title>
      <Field label="Lightning invoice" value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} multiline />
      <ErrorText error={error} />
      <Button label="Continue" busy={busy} disabled={!input.trim()} onPress={() => run(async () => setTarget(await wallet.parseTarget(input)))} />
    </Screen>
  );
}

/** PIN-03: sending moves money, so it sits behind the PIN. */
export default function Send() {
  return (
    <AdminGate>
      <SendInner />
    </AdminGate>
  );
}
