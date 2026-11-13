// Settings: Stable Balance on/off (STB-03), threshold, the USDB note (STB-07), backup words (KEY-04),
// and the on-chain recovery note (KEY-07).
import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { readStableThreshold, type StableThreshold } from "@/settings/stable";
import { formatEur } from "@/pos/convert";
import { PIN_LENGTH, STABLE_DISPLAY_LABEL, STABLE_SDK_LABEL } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

const EXIT_DOCS = "https://sdk-doc-spark.breez.technology/guide/recover_funds.html";

export default function Settings() {
  const guard = useReadyGuard();
  const { wallet, connected, revealWords } = useWallet();
  const [active, setActive] = useState<boolean | null>(null);
  const [threshold, setThreshold] = useState<StableThreshold | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const [pin, setPin] = useState("");
  const [words, setWords] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void readStableThreshold().then(setThreshold);
    }, []),
  );

  useEffect(() => {
    if (!connected) return;
    let live = true;
    wallet.stableActive().then((a) => live && setActive(a)).catch((e) => live && setError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [connected, wallet]);

  if (guard) return <Redirect href={guard} />;

  const setStable = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await wallet.setStableActive(on, STABLE_SDK_LABEL);
      setActive(on);
      setConfirmOff(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Title>Stable balance</Title>
      {!connected ? (
        <Body tone="muted">Connect to change this.</Body>
      ) : active === null ? (
        <Body tone="muted">Loading…</Body>
      ) : active ? (
        <>
          <Body>{`On: bitcoin you receive turns into a ${STABLE_DISPLAY_LABEL} balance.`}</Body>
          {confirmOff ? (
            <>
              <Body tone="warn">Your dollar balance will be converted back to bitcoin.</Body>
              <Button label="Turn off" onPress={() => setStable(false)} busy={busy} />
              <Button kind="plain" label="Keep it on" onPress={() => setConfirmOff(false)} />
            </>
          ) : (
            <Button kind="plain" label="Turn off" onPress={() => setConfirmOff(true)} />
          )}
        </>
      ) : (
        <>
          <Body>Off: the wallet holds bitcoin.</Body>
          <Button label="Turn on" onPress={() => setStable(true)} busy={busy} />
        </>
      )}
      <Body tone="muted">
        {threshold ? `Threshold: €${formatEur(threshold.eurCents)} (${threshold.sats.toLocaleString("en")} sats)` : "Threshold: the minimum"}
      </Body>
      <Button kind="plain" label="Change threshold" onPress={() => router.push("/setup/stable?from=settings")} disabled={!connected} />
      <Body tone="muted">Held as USDB, a dollar token issued by Brale. Swaps run through Flashnet.</Body>
      <ErrorText error={error} />

      <Title>Backup words</Title>
      {words ? (
        <>
          <Body>{words}</Body>
          <Button kind="plain" label="Hide" onPress={() => setWords(null)} />
        </>
      ) : (
        <View style={{ gap: 8 }}>
          <Field label="PIN" value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={PIN_LENGTH} />
          <Button
            kind="plain"
            label="Show backup words"
            disabled={!isValidPin(pin, PIN_LENGTH)}
            onPress={async () => {
              try {
                setWords(await revealWords(pin));
                setPin("");
              } catch (e) {
                setError(errorMessage(e));
              }
            }}
          />
        </View>
      )}

      <Title>Recovery</Title>
      <Body tone="muted">Your 12 words can also recover your funds on-chain, without the Spark operators, through the Breez SDK’s unilateral exit.</Body>
      <Button kind="plain" label="How unilateral exit works" onPress={() => void Linking.openURL(EXIT_DOCS)} />
    </Screen>
  );
}
