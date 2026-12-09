// Settings (PIN-03: behind the PIN): Stable Balance on/off (STB-03), threshold, the USDB note
// (STB-07), the Lightning address for Just Works (JW-01..04), backup words (KEY-04 / PIN-07),
// the Breez API key (feat-first-run FR-07) and the on-chain recovery note (KEY-07).
import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { readStableThreshold, type StableThreshold } from "@/settings/stable";
import { BREEZ_KEY_FORM, resolveApiKey, saveApiKey, type ApiKeySource } from "@/settings/breezKey";
import { cleanApiKey } from "@/settings/apiKey";
import { readAddressAsked, writeAddressAsked, writeSavedAddress } from "@/settings/lightningAddress";
import type { LightningAddress } from "@/wallet/adapter";
import { formatEur } from "@/pos/convert";
import { STABLE_DISPLAY_LABEL, STABLE_SDK_LABEL } from "@/config/numbers";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

const EXIT_DOCS = "https://sdk-doc-spark.breez.technology/guide/recover_funds.html";

function SettingsInner() {
  const guard = useReadyGuard();
  const { wallet, connected, revealWords, applySettings } = useWallet();
  const [active, setActive] = useState<boolean | null>(null);
  const [threshold, setThreshold] = useState<StableThreshold | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const [words, setWords] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keySource, setKeySource] = useState<ApiKeySource | null>(null);
  const [newKey, setNewKey] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [addrAsked, setAddrAsked] = useState<boolean | null>(null);
  /** undefined = not loaded yet, null = this wallet has none. */
  const [addr, setAddr] = useState<LightningAddress | null | undefined>(undefined);
  const [username, setUsername] = useState("");
  const [addrBusy, setAddrBusy] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void readStableThreshold().then(setThreshold);
      void resolveApiKey().then((r) => setKeySource(r.source));
      void readAddressAsked().then(setAddrAsked);
    }, []),
  );

  // JW-03: Breez's LNURL server is asked only once the merchant opted in on this device.
  useEffect(() => {
    if (!connected || !addrAsked) return;
    let live = true;
    wallet
      .lightningAddress()
      .then(async (a) => {
        await writeSavedAddress(a?.address ?? null); // JW-02a: the POS shows this copy
        if (live) setAddr(a ?? null);
      })
      .catch((e) => live && setAddrError(errorMessage(e)));
    return () => {
      live = false;
    };
  }, [connected, addrAsked, wallet]);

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

  // JW-03: the merchant picks the name; a taken name says so and they pick another.
  const registerAddress = async () => {
    const name = username.trim();
    setAddrBusy(true);
    setAddrError(null);
    try {
      if (!(await wallet.lightningAddressAvailable(name))) throw new Error("That name is taken. Pick another.");
      const registered = await wallet.registerLightningAddress(name);
      await writeSavedAddress(registered.address); // JW-02a
      setAddr(registered);
      setUsername("");
    } catch (e) {
      setAddrError(errorMessage(e));
    } finally {
      setAddrBusy(false);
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

      <Title>Lightning address</Title>
      {addr ? (
        <>
          <Body>{addr.address}</Body>
          <Button
            kind="plain"
            label={copied ? "Copied" : "Copy"}
            onPress={async () => {
              await Clipboard.setStringAsync(addr.address);
              setCopied(true);
            }}
          />
          <Body tone="muted">{"Paste this in Just Works: Admin > Payments > Lightning address."}</Body>
          <Body tone="muted">Breez hosts this address. Payments to it go into this wallet.</Body>
        </>
      ) : !addrAsked ? (
        <>
          <Body tone="muted">For Just Works bills: an address guests can pay that goes into this wallet. Breez hosts it.</Body>
          <Button
            kind="plain"
            label="Get a Lightning address"
            disabled={!connected || addrAsked === null}
            onPress={async () => {
              await writeAddressAsked();
              setAddrAsked(true);
            }}
          />
        </>
      ) : !connected ? (
        <Body tone="muted">Connect to get your address.</Body>
      ) : addr === undefined ? (
        addrError ? null : <Body tone="muted">Loading…</Body>
      ) : (
        <>
          <Field label="Pick a name for your address" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
          {wallet.lightningAddressDomain() ? (
            <Body tone="muted">{`Your address will be ${username.trim() || "name"}@${wallet.lightningAddressDomain()}`}</Body>
          ) : null}
          <Button kind="plain" label="Get this address" onPress={registerAddress} busy={addrBusy} disabled={!username.trim()} />
          <Body tone="muted">Breez hosts this address. Payments to it go into this wallet.</Body>
        </>
      )}
      <ErrorText error={addrError} />

      <Title>Backup words</Title>
      {words ? (
        <>
          <Body>{words}</Body>
          <Button kind="plain" label="Hide" onPress={() => setWords(null)} />
        </>
      ) : (
        // PIN-07: the gate already checked the PIN; Android still asks for device unlock here.
        <Button
          kind="plain"
          label="Show backup words"
          onPress={async () => {
            try {
              setWords(await revealWords());
            } catch (e) {
              setError(errorMessage(e));
            }
          }}
        />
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

/** PIN-03: settings is an admin screen, so it sits behind the PIN. */
export default function Settings() {
  return (
    <AdminGate>
      <SettingsInner />
    </AdminGate>
  );
}
