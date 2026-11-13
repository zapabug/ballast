// STB-02: the merchant sets the Stable Balance threshold in EUR; stored as sats at today's rate.
// Used in setup (then → POS) and from settings (?from=settings, then back).
import { useEffect, useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { useEurRate } from "@/rates/useEurRate";
import { readStableThreshold, writeStableThreshold } from "@/settings/stable";
import { prefillThresholdEurCents, thresholdEurToSats } from "@/stable/math";
import { formatEur, satsToEurCents } from "@/pos/convert";
import { isoInZone } from "@/ledger/time";
import { STABLE_DISPLAY_LABEL, STABLE_TOKEN_ID } from "@/config/numbers";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

function parseEur(text: string): number | null {
  const m = /^\s*(\d+)(?:[.,](\d{1,2}))?\s*$/.exec(text);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}

export default function StableThresholdScreen() {
  const guard = useReadyGuard();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { wallet, connected, connectError, applyStableSettings } = useWallet();
  const { rate, error: rateError } = useEurRate();
  const [minSats, setMinSats] = useState<number | undefined>(undefined);
  const [minError, setMinError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!connected) return;
    let live = true;
    wallet
      .stableMinSats(STABLE_TOKEN_ID)
      .then((m) => live && setMinSats(m))
      .catch((e) => live && setMinError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [connected, wallet]);

  // Prefill once: the saved threshold, else the protocol minimum rounded up to a whole euro.
  useEffect(() => {
    if (text || !rate) return;
    let live = true;
    readStableThreshold().then((saved) => {
      if (!live) return;
      if (saved) setText(formatEur(saved.eurCents));
      else if (minSats !== undefined) setText(formatEur(prefillThresholdEurCents(minSats, rate.eurPerBtc)));
    });
    return () => {
      live = false;
    };
  }, [rate, minSats, text]);

  if (guard) return <Redirect href={guard} />;

  const done = () => (from === "settings" ? router.back() : router.replace("/pos"));
  const cents = parseEur(text);
  const sats = cents && rate ? thresholdEurToSats(cents, rate.eurPerBtc) : null;
  const belowMin = sats !== null && minSats !== undefined && sats < minSats;

  const save = async () => {
    if (!cents || !rate || sats === null) return;
    setBusy(true);
    setError(null);
    try {
      await writeStableThreshold({ eurCents: cents, sats, setAt: isoInZone(rate.fetchedAtMs) });
      await applyStableSettings();
      done();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>When to switch to dollars</Title>
      <Body>
        {`Once your bitcoin balance reaches this amount, the wallet converts all of it to a ${STABLE_DISPLAY_LABEL} balance, so its value stops moving with the bitcoin price.`}
      </Body>
      {!connected ? (
        <>
          <ErrorText error={connectError ? `Can't connect: ${connectError}` : "Connecting…"} />
          <Body tone="muted">The threshold needs a connection to read today’s rate and the minimum.</Body>
          <Button kind="plain" label="Continue with the minimum for now" onPress={done} />
        </>
      ) : (
        <>
          <Field label="Threshold (EUR)" value={text} onChangeText={setText} keyboardType="decimal-pad" />
          {sats !== null ? <Body tone="muted">{`= ${sats.toLocaleString("en")} sats at today’s rate`}</Body> : null}
          {minSats !== undefined && rate ? (
            <Body tone="muted">{`Minimum: ${minSats.toLocaleString("en")} sats (≈ €${formatEur(satsToEurCents(minSats, rate.eurPerBtc))})`}</Body>
          ) : null}
          {belowMin ? <Body tone="warn">This is below the minimum, so the minimum will be used.</Body> : null}
          <ErrorText error={rateError ?? minError} />
          <ErrorText error={error} />
          <Button label="Save" onPress={save} busy={busy} disabled={!sats} />
        </>
      )}
    </Screen>
  );
}
