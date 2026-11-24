// Settings: Stable Balance on/off (STB-03), threshold, the USDB note (STB-07), backup words (KEY-04),
// the Breez API key (feat-first-run FR-07) and the on-chain recovery note (KEY-07).
import { useCallback, useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { readStableThreshold, type StableThreshold } from "@/settings/stable";
import { BREEZ_KEY_FORM, resolveApiKey, saveApiKey, type ApiKeySource } from "@/settings/breezKey";
import { cleanApiKey } from "@/settings/apiKey";
import { formatEur } from "@/pos/convert";
import { PIN_LENGTH, STABLE_DISPLAY_LABEL, STABLE_SDK_LABEL } from "@/config/numbers";
import { isValidPin } from "@/keys/vaultCrypto";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

const EXIT_DOCS = "https://sdk-doc-spark.breez.technology/guide/recover_funds.html";

export default function Settings() {
  const guard = useReadyGuard();
  const { wallet, connected, revealWords, applySettings } = useWallet();
  const [active, setActive] = useState<boolean | null>(null);
  const [threshold, setThreshold] = useState<StableThreshold | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const [pin, setPin] = useState("");
  const [words, setWords] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keySource, setKeySource] = useState<ApiKeySource | null>(null);
  const [newKey, setNewKey] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void readStableThreshold().then(setThreshold);
      void resolveApiKey().then((r) => setKeySource(r.source));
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

  // FR-07: save, then reconnect so the new key is used right away. The field clears; the key isn't shown again.
  const saveKey = async () => {
    setKeyBusy(true);
    setKeyError(null);
    try {
      await saveApiKey(newKey);
      setNewKey("");
      setKeySource("saved");
      await applySettings();
    } catch (e) {
      setKeyError(errorMessage(e));
    } finally {
      setKeyBusy(false);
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

      <Title>Breez API key</Title>
      <Body tone={keySource === "none" ? "warn" : "muted"}>
        {keySource === "saved"
          ? "Using the key you saved on this device."
          : keySource === "built-in"
            ? "Using the key built into this app."
            : keySource === "none"
              ? "No key yet. The wallet can’t connect without one."
              : "Loading…"}
      </Body>
      <Field label={keySource === "none" ? "Your Breez API key" : "New Breez API key"} value={newKey} onChangeText={setNewKey} autoCapitalize="none" autoCorrect={false} />
      <Button kind="plain" label="Save key" onPress={saveKey} busy={keyBusy} disabled={!cleanApiKey(newKey)} />
      <Button kind="plain" label="Get a free key from Breez" onPress={() => void Linking.openURL(BREEZ_KEY_FORM)} />
      <ErrorText error={keyError} />

      <Title>Recovery</Title>
      <Body tone="muted">Your 12 words can also recover your funds on-chain, without the Spark operators, through the Breez SDK’s unilateral exit.</Body>
      <Button kind="plain" label="How unilateral exit works" onPress={() => void Linking.openURL(EXIT_DOCS)} />
    </Screen>
  );
}
