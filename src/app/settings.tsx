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
import { satsToEurCents } from "@/pos/convert";
import { t } from "@/i18n";
import * as fmt from "@/i18n/format";
import { tokenToUsdCents, usdCentsToEurCents } from "@/stable/math";
import { useEurRate } from "@/rates/useEurRate";
import { settingsBack } from "@/ui/backRules";
import { Body, Button, ErrorText, Field, Screen, Section, Title, errorMessage } from "@/ui/kit";
import { stackLine } from "@/ui/walletText";
import { AutoWithdrawSection } from "@/ui/AutoWithdrawSection";
import { NoScreenshots } from "@/ui/NoScreenshots";

const EXIT_DOCS = "https://sdk-doc-spark.breez.technology/guide/recover_funds.html";

function SettingsInner() {
  const guard = useReadyGuard();
  const m = t();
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
          throw new Error(m.settings.tooSmall(fmt.usd(tokenToUsdCents(mins.toSatsTokens, balances?.stable?.decimals ?? 0))));
        }
        await convertAllToSats();
        setDangerDone(m.settings.doneToSats);
      } else if (danger === "toStable") {
        const sats = balances?.sats ?? 0;
        if (mins.toStableSats !== undefined && sats < mins.toStableSats) {
          throw new Error(m.settings.tooSmall(fmt.sats(mins.toStableSats)));
        }
        await convertAllToStable();
        setDangerDone(m.settings.doneToStable);
      }
      setDanger(null);
    } catch (e) {
      setDangerError(errorMessage(e));
    } finally {
      setDangerBusy(false);
    }
  };

  const usdCents = balances?.stable ? tokenToUsdCents(balances.stable.amount, balances.stable.decimals) : 0;
  const usdEur = rate?.usdPerBtc ? ` ≈ ${fmt.eur(usdCentsToEurCents(usdCents, rate.eurPerBtc, rate.usdPerBtc))}` : "";
  const sats = balances?.sats ?? 0;
  const satsEur = rate ? ` ≈ ${fmt.eur(satsToEurCents(sats, rate.eurPerBtc))}` : "";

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
      if (!(await wallet.lightningAddressAvailable(name))) throw new Error(m.settings.nameTaken);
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
      <Section title={m.settings.money}>
        <Title>{m.settings.stable}</Title>
        {!connected ? (
          <Body tone="muted">{m.common.connectToChange}</Body>
        ) : !stack ? (
          <Body tone="muted">{m.common.loading}</Body>
        ) : stack.stableOn ? (
          <>
            <Body>{m.settings.stableOn}</Body>
            <Button kind="plain" label={m.common.turnOff} onPress={() => setStable(false)} busy={busy} />
          </>
        ) : (
          <>
            <Body>{m.settings.stableOff}</Body>
            <Button label={m.common.turnOn} onPress={() => setStable(true)} busy={busy} />
          </>
        )}
        {stack ? (
          <>
            <Body tone="muted">
              {stack.targetEurCents > 0
                ? m.settings.monthlyStack(fmt.eur(stack.targetEurCents), fmt.eur(stack.monthEurCents))
                : m.settings.monthlyStackZero(fmt.eurShort(0))}
            </Body>
            <Body>{stackLine(Math.min(stack.stackSats, sats), rate?.eurPerBtc)}</Body>
          </>
        ) : null}
        <Button kind="plain" label={m.settings.changeStack} onPress={() => router.push("/setup/stack?from=settings")} disabled={!connected} />
        <Body tone="muted">{m.settings.usdbNote}</Body>
        <ErrorText error={error} />
      </Section>

      <AutoWithdrawSection />

      <Section title={m.settings.businessName}>
        {addr ? (
          <>
            <Body>{businessName(addr.address) ?? addr.address}</Body>
            <Body tone="muted">{addr.address}</Body>
            <Button
              kind="plain"
              label={copied ? m.common.copied : m.settings.copyAddress}
              onPress={async () => {
                await Clipboard.setStringAsync(addr.address);
                setCopied(true);
              }}
            />
            <Body tone="muted">{m.settings.addressNote}</Body>
          </>
        ) : !addrAsked ? (
          <>
            <Body tone="muted">{m.settings.addressIntro}</Body>
            <Button
              kind="plain"
              label={m.settings.enterBusinessName}
              disabled={!connected || addrAsked === null}
              onPress={async () => {
                await writeAddressAsked();
                setAddrAsked(true);
              }}
            />
          </>
        ) : !connected ? (
          <Body tone="muted">{m.settings.connectToSetName}</Body>
        ) : addr === undefined ? (
          addrError ? null : <Body tone="muted">{m.common.loading}</Body>
        ) : (
          <>
            <Field label={m.settings.businessName} value={username} onChangeText={setUsername} autoCorrect={false} />
            {wallet.lightningAddressDomain() ? (
              <Body tone="muted">{m.settings.addressWillBe(`${addressName(username) || m.settings.nameFallback}@${wallet.lightningAddressDomain()}`)}</Body>
            ) : null}
            <Button kind="plain" label={m.common.save} onPress={registerAddress} busy={addrBusy} disabled={!addressName(username)} />
            <Body tone="muted">{m.settings.breezHosts}</Body>
          </>
        )}
        <ErrorText error={addrError} />
      </Section>

      <Section title={m.settings.backupWords}>
        {words ? (
          <>
            <NoScreenshots />
            <Body>{words}</Body>
            <Button kind="plain" label={m.settings.hide} onPress={() => setWords(null)} />
          </>
        ) : (
          // PIN-07: the gate already checked the PIN; Android still asks for device unlock here.
          <Button
            kind="plain"
            label={m.settings.showWords}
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
      <Section title={m.settings.advanced}>
        {advancedOpen || keySource === "none" ? (
          <>
            <Title>{m.common.breezKey}</Title>
            <Body tone={keySource === "none" ? "warn" : "muted"}>
              {keySource === "saved"
                ? m.settings.keySaved
                : keySource === "built-in"
                  ? m.settings.keyBuiltIn
                  : keySource === "none"
                    ? m.settings.keyNone
                    : m.common.loading}
            </Body>
            <Field label={keySource === "none" ? m.common.yourBreezKey : m.settings.newKey} value={newKey} onChangeText={setNewKey} autoCapitalize="none" autoCorrect={false} />
            <Button kind="plain" label={m.common.saveKey} onPress={saveKey} busy={keyBusy} disabled={!cleanApiKey(newKey)} />
            <Button kind="plain" label={m.common.getFreeKey} onPress={() => void Linking.openURL(BREEZ_KEY_FORM)} />
            <ErrorText error={keyError} />

            <Title>{m.settings.recovery}</Title>
            <Body tone="muted">{m.settings.recoveryNote}</Body>
            <Button kind="plain" label={m.settings.howExit} onPress={() => void Linking.openURL(EXIT_DOCS)} />
          </>
        ) : (
          <Button kind="plain" label={m.settings.showAdvanced} onPress={() => setAdvancedOpen(true)} />
        )}
      </Section>

      <Section title={m.settings.dangerZone} tone="bad">
        {danger === "toSats" ? (
          <>
            <Body tone="bad">{m.settings.toSatsBody(fmt.usd(usdCents), usdEur)}</Body>
            <Button kind="danger" label={m.settings.convertAllToSats} onPress={runDanger} busy={dangerBusy} />
            <Button kind="plain" label={m.common.cancel} onPress={() => setDanger(null)} disabled={dangerBusy} />
          </>
        ) : danger === "toStable" ? (
          <>
            <Body tone="bad">{m.settings.toStableBody(fmt.num(sats), satsEur)}</Body>
            <Button kind="danger" label={m.settings.convertAllToStable} onPress={runDanger} busy={dangerBusy} />
            <Button kind="plain" label={m.common.cancel} onPress={() => setDanger(null)} disabled={dangerBusy} />
          </>
        ) : (
          <>
            <Button
              kind="dangerPlain"
              label={m.settings.convertAllToSats}
              onPress={() => {
                setDangerDone(null);
                setDangerError(null);
                setDanger("toSats");
              }}
              disabled={!connected || usdCents <= 0}
            />
            <Button
              kind="dangerPlain"
              label={m.settings.convertAllToStable}
              onPress={() => {
                setDangerDone(null);
                setDangerError(null);
                setDanger("toStable");
              }}
              disabled={!connected || sats <= 0}
            />
            <Button kind="dangerPlain" label={m.settings.logOut} onPress={() => router.push("/logout")} />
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
