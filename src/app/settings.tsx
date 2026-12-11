// Settings (PIN-03: behind the PIN): Stable on/off and the monthly stack (feat-stack STK-02,
// STK-03), the USDB note (STB-07), the business name and its Lightning address (DES-22), backup words
// (KEY-04 / PIN-07), the Breez API key (feat-first-run FR-07), the on-chain recovery note (KEY-07)
// and the danger zone (STK-12..STK-15).
import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";
import { Redirect, router, useFocusEffect, usePreventRemove } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { BREEZ_KEY_FORM, resolveApiKey, saveApiKey, type ApiKeySource } from "@/settings/breezKey";
import { cleanApiKey } from "@/settings/apiKey";
import { readAddressAsked, writeAddressAsked, writeSavedAddress } from "@/settings/lightningAddress";
import { addressName } from "@/settings/addressName";
import { businessName } from "@/ui/businessName";
import type { LightningAddress } from "@/wallet/adapter";
import { formatEur, satsToEurCents } from "@/pos/convert";
import { tokenToUsdCents, usdCentsToEurCents } from "@/stable/math";
import { useEurRate } from "@/rates/useEurRate";
import { STABLE_DISPLAY_LABEL } from "@/config/numbers";
import { settingsBack } from "@/ui/backRules";
import { Body, Button, ErrorText, Field, Screen, Section, Title, errorMessage } from "@/ui/kit";
import { stackLine } from "@/ui/walletText";
import { AutoWithdrawSection } from "@/ui/AutoWithdrawSection";
import { NoScreenshots } from "@/ui/NoScreenshots";

const EXIT_DOCS = "https://sdk-doc-spark.breez.technology/guide/recover_funds.html";

function SettingsInner() {
  const guard = useReadyGuard();
  const { wallet, connected, revealWords, applySettings, balances, stack, updateStack, convertAllToSats, convertAllToStable } = useWallet();
  const { rate } = useEurRate();
  const [words, setWords] = useState<string | null>(null);
  /** STK-12: the danger-zone action waiting for its red confirm. */
  const [danger, setDanger] = useState<"toSats" | "toStable" | null>(null);
  const [dangerBusy, setDangerBusy] = useState(false);
  const [dangerError, setDangerError] = useState<string | null>(null);
  const [dangerDone, setDangerDone] = useState<string | null>(null);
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
  const [advancedOpen, setAdvancedOpen] = useState(false);
  // DES-12: an open danger-zone confirm closes first; while it runs, back waits.
  const backTo = settingsBack(danger !== null, dangerBusy);
  usePreventRemove(backTo !== "leave", () => {
    if (backTo === "close") setDanger(null);
  });

  useFocusEffect(
    useCallback(() => {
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

  if (guard) return <Redirect href={guard} />;

  // STK-02: on/off never converts what is already held.
  const setStable = async (on: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await updateStack({ stableOn: on });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // STK-13 / STK-14: run the confirmed danger-zone conversion; the SDK's minimum is checked first.
  const runDanger = async () => {
    setDangerBusy(true);
    setDangerError(null);
    try {
      const mins = await wallet.conversionMins();
      if (danger === "toSats") {
        const held = balances?.stable?.amount ?? 0n;
        if (mins.toSatsTokens !== undefined && held < mins.toSatsTokens) {
          throw new Error(`Too small to convert: the minimum is ${STABLE_DISPLAY_LABEL} ${formatEur(tokenToUsdCents(mins.toSatsTokens, balances?.stable?.decimals ?? 0))}.`);
        }
        await convertAllToSats();
        setDangerDone(`Your ${STABLE_DISPLAY_LABEL} is now sats. Stable is off.`);
      } else if (danger === "toStable") {
        const sats = balances?.sats ?? 0;
        if (mins.toStableSats !== undefined && sats < mins.toStableSats) {
          throw new Error(`Too small to convert: the minimum is ${mins.toStableSats.toLocaleString("en")} sats.`);
        }
        await convertAllToStable();
        setDangerDone(`Your sats are being converted to ${STABLE_DISPLAY_LABEL}. Stable is on.`);
      }
      setDanger(null);
    } catch (e) {
      setDangerError(errorMessage(e));
    } finally {
      setDangerBusy(false);
    }
  };

  const usdCents = balances?.stable ? tokenToUsdCents(balances.stable.amount, balances.stable.decimals) : 0;
  const usdEur = rate?.usdPerBtc ? ` (≈ €${formatEur(usdCentsToEurCents(usdCents, rate.eurPerBtc, rate.usdPerBtc))})` : "";
  const sats = balances?.sats ?? 0;
  const satsEur = rate ? ` ≈ €${formatEur(satsToEurCents(sats, rate.eurPerBtc))}` : "";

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

  // DES-22: the business name becomes the address's name (LUD-16 characters only); a taken
  // name says so and they pick another.
  const registerAddress = async () => {
    const name = addressName(username);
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
      <Section title="Money">
        <Title>Stable</Title>
        {!connected ? (
          <Body tone="muted">Connect to change this.</Body>
        ) : !stack ? (
          <Body tone="muted">Loading…</Body>
        ) : stack.stableOn ? (
          <>
            <Body>{`On: once this month's stack is full, payments come in as ${STABLE_DISPLAY_LABEL}.`}</Body>
            <Button kind="plain" label="Turn off" onPress={() => setStable(false)} busy={busy} />
          </>
        ) : (
          <>
            <Body>{`Off: every payment stays sats. Your ${STABLE_DISPLAY_LABEL} stays ${STABLE_DISPLAY_LABEL}.`}</Body>
            <Button label="Turn on" onPress={() => setStable(true)} busy={busy} />
          </>
        )}
        {stack ? (
          <>
            <Body tone="muted">
              {stack.targetEurCents > 0
                ? `Monthly stack: €${formatEur(stack.targetEurCents)} kept as bitcoin each month. This month so far: €${formatEur(stack.monthEurCents)}.`
                : "Monthly stack: €0, so every payment comes in as " + STABLE_DISPLAY_LABEL + "."}
            </Body>
            <Body>{stackLine(Math.min(stack.stackSats, sats), rate?.eurPerBtc)}</Body>
          </>
        ) : null}
        <Button kind="plain" label="Change monthly stack" onPress={() => router.push("/setup/stack?from=settings")} disabled={!connected} />
        <Body tone="muted">Held as USDB, a dollar token issued by Brale. Swaps run through Flashnet.</Body>
        <ErrorText error={error} />
      </Section>

      <AutoWithdrawSection />

      <Section title="Business name">
        {addr ? (
          <>
            <Body>{businessName(addr.address) ?? addr.address}</Body>
            <Body tone="muted">{addr.address}</Body>
            <Button
              kind="plain"
              label={copied ? "Copied" : "Copy address"}
              onPress={async () => {
                await Clipboard.setStringAsync(addr.address);
                setCopied(true);
              }}
            />
            <Body tone="muted">Customers can pay this address from any Lightning wallet. Breez hosts it; payments go into this wallet.</Body>
          </>
        ) : !addrAsked ? (
          <>
            <Body tone="muted">
              Your business name becomes your wallet’s Lightning address, so customers can pay you from any Lightning wallet, even away from the counter. It shows at the top of the POS.
            </Body>
            <Button
              kind="plain"
              label="Enter business name"
              disabled={!connected || addrAsked === null}
              onPress={async () => {
                await writeAddressAsked();
                setAddrAsked(true);
              }}
            />
          </>
        ) : !connected ? (
          <Body tone="muted">Connect to set your business name.</Body>
        ) : addr === undefined ? (
          addrError ? null : <Body tone="muted">Loading…</Body>
        ) : (
          <>
            <Field label="Business name" value={username} onChangeText={setUsername} autoCorrect={false} />
            {wallet.lightningAddressDomain() ? (
              <Body tone="muted">{`Your wallet address will be ${addressName(username) || "name"}@${wallet.lightningAddressDomain()}`}</Body>
            ) : null}
            <Button kind="plain" label="Save" onPress={registerAddress} busy={addrBusy} disabled={!addressName(username)} />
            <Body tone="muted">Breez hosts this address. Payments to it go into this wallet.</Body>
          </>
        )}
        <ErrorText error={addrError} />
      </Section>

      <Section title="Backup words">
        {words ? (
          <>
            <NoScreenshots />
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

      </Section>

      {/* DES-19: the developer-only key and the recovery note sit under Advanced, closed unless a key is missing. */}
      <Section title="Advanced">
        {advancedOpen || keySource === "none" ? (
          <>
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
          </>
        ) : (
          <Button kind="plain" label="Show Breez API key and recovery" onPress={() => setAdvancedOpen(true)} />
        )}
      </Section>

      <Section title="Danger zone" tone="bad">
        {danger === "toSats" ? (
          <>
            <Body tone="bad">{`All your ${STABLE_DISPLAY_LABEL} (${STABLE_DISPLAY_LABEL} ${formatEur(usdCents)}${usdEur}) becomes sats. New payments stay sats until you turn Stable on again.`}</Body>
            <Button kind="danger" label={`Convert all ${STABLE_DISPLAY_LABEL} to sats`} onPress={runDanger} busy={dangerBusy} />
            <Button kind="plain" label="Cancel" onPress={() => setDanger(null)} disabled={dangerBusy} />
          </>
        ) : danger === "toStable" ? (
          <>
            <Body tone="bad">{`All your sats (${sats.toLocaleString("en")}${satsEur}), your stack included, become ${STABLE_DISPLAY_LABEL}.`}</Body>
            <Button kind="danger" label={`Convert all sats to ${STABLE_DISPLAY_LABEL}`} onPress={runDanger} busy={dangerBusy} />
            <Button kind="plain" label="Cancel" onPress={() => setDanger(null)} disabled={dangerBusy} />
          </>
        ) : (
          <>
            <Button
              kind="dangerPlain"
              label={`Convert all ${STABLE_DISPLAY_LABEL} to sats`}
              onPress={() => {
                setDangerDone(null);
                setDangerError(null);
                setDanger("toSats");
              }}
              disabled={!connected || usdCents <= 0}
            />
            <Button
              kind="dangerPlain"
              label={`Convert all sats to ${STABLE_DISPLAY_LABEL}`}
              onPress={() => {
                setDangerDone(null);
                setDangerError(null);
                setDanger("toStable");
              }}
              disabled={!connected || sats <= 0}
            />
            <Button kind="dangerPlain" label="Log out" onPress={() => router.push("/logout")} />
          </>
        )}
        {dangerDone ? <Body tone="good">{dangerDone}</Body> : null}
        <ErrorText error={dangerError} />
      </Section>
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
