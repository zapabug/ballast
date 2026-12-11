// STK-03: the monthly stack, in EUR, prefilled €0 (NUM-17). Used in setup (then → POS) and from
// Settings (?from=settings, then back). It replaced the Stable Balance threshold (STB-02).
import { useEffect, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { readSetupTarget, writeSetupTarget } from "@/settings/stack";
import { parseEurCents } from "@/cashout/rules";
import { STACK_DEFAULT_EUR_CENTS } from "@/config/numbers";
import { t } from "@/i18n";
import * as fmt from "@/i18n/format";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function MonthlyStackScreen() {
  const guard = useReadyGuard();
  const m = t();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromSettings = from === "settings";
  const { connected, connectError, stack, updateStack } = useWallet();
  const [typed, setText] = useState<string | null>(null);
  const [savedTarget, setSavedTarget] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void readSetupTarget().then((t) => live && setSavedTarget(t ?? STACK_DEFAULT_EUR_CENTS));
    return () => {
      live = false;
    };
  }, []);

  // Prefilled: the current target, else the one picked earlier at setup, else NUM-17.
  const prefill = stack ? stack.targetEurCents : savedTarget;
  const text = typed ?? (prefill === null ? null : fmt.eurField(prefill));

  if (guard) return <Redirect href={guard} />;

  // DES-12: after setup the setup screens are gone, so the POS is the bottom screen (no back arrow).
  const done = () => {
    if (fromSettings) return router.back();
    if (router.canDismiss()) router.dismissAll();
    router.replace("/pos");
  };
  const cents = parseEurCents(text ?? "");

  const save = async () => {
    if (cents === null) return;
    setBusy(true);
    setError(null);
    try {
      await writeSetupTarget(cents);
      if (connected) await updateStack({ targetEurCents: cents });
      done();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>{m.setup.stackTitle}</Title>
      <Body>{m.setup.stackBody}</Body>
      <Body tone="muted">{m.setup.stackZero(fmt.eurShort(0))}</Body>
      <Field label={m.setup.eachMonth} value={text ?? ""} onChangeText={setText} keyboardType="decimal-pad" />
      {fromSettings && !connected ? <ErrorText error={connectError ? m.common.cantConnect(connectError) : m.common.connectToChange} /> : null}
      <ErrorText error={error} />
      <Button label={m.common.save} onPress={save} busy={busy} disabled={cents === null || (fromSettings && !connected)} />
    </Screen>
  );
}
