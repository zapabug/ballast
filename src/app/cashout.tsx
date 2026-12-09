// Cash-out (docs/05): pay any Lightning invoice or Lightning address from the merchant's own offramp.
// Paste → amount (EUR or sats, or All less the NUM-16 reserve) → confirm with fee and stable conversion → send → record + batch.
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect } from "expo-router";
import * as Crypto from "expo-crypto";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { useEurRate } from "@/rates/useEurRate";
import { rateIsFresh } from "@/rates/fresh";
import { eurCentsToSats, formatEur, satsToEurCents } from "@/pos/convert";
import { tokenToUsdCents } from "@/stable/math";
import { allAmountSats, parseEurCents, parseSats, sendingCashout, targetLabel, type AmountUnit } from "@/cashout/rules";
import { readSavedTargets, saveTarget, type SavedTarget } from "@/cashout/targets";
import { readSetting, writeSetting } from "@/settings/store";
import type { PreparedSend, SendTarget, WalletPayment } from "@/wallet/adapter";
import { CASHOUT_ALL_RESERVE_PERCENT, STABLE_DISPLAY_LABEL } from "@/config/numbers";
import { useNow } from "@/ui/useNow";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { Big, Body, Button, ErrorText, Field, Screen, Title, errorMessage, usePalette } from "@/ui/kit";

type Payable = Exclude<SendTarget, { kind: "unsupported" }>;

/** CA-02: the unit last used on this device. */
const UNIT_KEY = "cashout-unit";

function CashOutInner() {
  const guard = useReadyGuard();
  const { wallet, balances, refreshBalances } = useWallet();
  const { startCashout, settleCashout, cashouts } = useLedger();
  const { rate } = useEurRate();
  const now = useNow();
  const c = usePalette();
  const [saved, setSaved] = useState<SavedTarget[]>([]);
  const [input, setInput] = useState("");
  const [savedName, setSavedName] = useState<string | undefined>(undefined);
  const [target, setTarget] = useState<Payable | null>(null);
  const [amountText, setAmountText] = useState("");
  const [unit, setUnit] = useState<AmountUnit>("eur");
  const [all, setAll] = useState(false);
  const [prepared, setPrepared] = useState<PreparedSend | null>(null);
  const [result, setResult] = useState<{ payment: WalletPayment | null; cashoutId: string } | null>(null);
  const [nameToSave, setNameToSave] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void readSavedTargets().then(setSaved);
    void readSetting<AmountUnit>(UNIT_KEY).then((u) => {
      if (u === "eur" || u === "sats") setUnit(u);
    });
  }, []);

  if (guard) return <Redirect href={guard} />;

  const fresh = rateIsFresh(rate, now);
  const decimals = balances?.stable?.decimals ?? 0;
  const stableUsdCents = balances?.stable ? tokenToUsdCents(balances.stable.amount, decimals) : 0;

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
    setInput("");
    setSavedName(undefined);
    setTarget(null);
    setAmountText("");
    setAll(false);
    setPrepared(null);
    setResult(null);
    setNameToSave("");
    setError(null);
  };

  // --- result ---
  if (result) {
    const rec = cashouts.find((x) => x.cashout_id === result.cashoutId);
    const isAddress = prepared?.target.kind === "lnurl";
    const alreadySaved = saved.some((s) => s.input === input.trim());
    return (
      <Screen>
        <Title>{rec?.status === "sent" ? "Cash-out sent" : rec?.status === "failed" ? "Cash-out failed" : "Cash-out pending"}</Title>
        {rec ? <Big>{`€${formatEur(rec.amount_eur_cents)}`}</Big> : null}
        {rec ? <Body tone="muted">{`${rec.amount_sats.toLocaleString("en")} sats to ${rec.target_label}`}</Body> : null}
        {rec?.status === "failed" ? <ErrorText error={rec.error} /> : null}
        {rec?.status === "sent" ? <Body>Your offramp converts it and sends EUR to your bank.</Body> : null}
        {isAddress && !alreadySaved && rec?.status !== "failed" ? (
          <View style={{ gap: 8 }}>
            <Field label="Save this address as (optional)" value={nameToSave} onChangeText={setNameToSave} />
            <Button
              kind="plain"
              label="Save address"
              disabled={!nameToSave.trim()}
              onPress={async () => setSaved(await saveTarget({ name: nameToSave, input }))}
            />
          </View>
        ) : null}
        <Button label="Done" onPress={reset} />
      </Screen>
    );
  }

  // --- confirm (CSH-03) ---
  if (prepared && rate && prepared.target.kind !== "unsupported") {
    const pt: Payable = prepared.target;
    const usdIn = prepared.conversion ? tokenToUsdCents(prepared.conversion.tokenIn, decimals) : 0;
    const convFee = prepared.conversion ? tokenToUsdCents(prepared.conversion.fee, decimals) : 0;
    const send = () =>
      run(async () => {
        const p = prepared;
        const cashoutId = Crypto.randomUUID();
        const kind = pt.kind === "bolt11" ? "bolt11" : pt.via;
        await startCashout(
          sendingCashout({
            cashoutId,
            nowMs: Date.now(),
            kind,
            label: targetLabel(pt.kind === "bolt11" ? { kind: "bolt11", bolt11: pt.bolt11 } : { kind: "lnurl", display: pt.display }, savedName),
            amountSats: p.amountSats,
            amountEurCents: satsToEurCents(p.amountSats, rate.eurPerBtc),
            eurPerBtc: rate.eurPerBtc,
            feeSats: p.feeSats,
            stableConvertedUsdCents: usdIn,
            paymentHash: p.paymentHash,
          }),
        );
        try {
          const payment = await wallet.send(p);
          await settleCashout(cashoutId, { status: payment.status, feeSats: payment.feesSats });
          setResult({ payment, cashoutId });
        } catch (e) {
          await settleCashout(cashoutId, { status: "failed", error: errorMessage(e) });
          setResult({ payment: null, cashoutId });
        }
        await refreshBalances();
      });
    return (
      <Screen>
        <Title>Confirm cash-out</Title>
        <Big>{`€${formatEur(satsToEurCents(prepared.amountSats, rate.eurPerBtc))}`}</Big>
        <Body>{`${prepared.amountSats.toLocaleString("en")} sats to ${pt.kind === "lnurl" ? pt.display : targetLabel({ kind: "bolt11", bolt11: pt.bolt11 }, savedName)}`}</Body>
        <Body>{`Network fee: ${prepared.feeSats.toLocaleString("en")} sats (≈ €${formatEur(satsToEurCents(prepared.feeSats, rate.eurPerBtc))})`}</Body>
        {prepared.conversion ? (
          <>
            <Body>{`From your ${STABLE_DISPLAY_LABEL} balance: ${STABLE_DISPLAY_LABEL} ${formatEur(usdIn)} converted to about ${Number(prepared.conversion.satsOut).toLocaleString("en")} sats`}</Body>
            <Body tone="muted">{`Conversion fee: ${STABLE_DISPLAY_LABEL} ${formatEur(convFee)}. The final sats can differ slightly with the price.`}</Body>
          </>
        ) : (
          <Body tone="muted">No conversion: paid from your bitcoin balance.</Body>
        )}
        <ErrorText error={error} />
        <Button label="Send" onPress={send} busy={busy} />
        <Button kind="plain" label="Cancel" onPress={reset} />
      </Screen>
    );
  }

  // --- amount (CA-01..CA-05; replaces CSH-02) ---
  if (target) {
    const fixed = target.kind === "bolt11" ? target.amountSats : undefined;
    const expired = target.kind === "bolt11" && target.expiresAt * 1000 < now;
    const maxSats = target.kind === "lnurl" ? target.maxSats : undefined;
    const allSats = allAmountSats(balances?.sats ?? 0, stableUsdCents, rate?.usdPerBtc, CASHOUT_ALL_RESERVE_PERCENT, maxSats);
    const typedCents = unit === "eur" ? parseEurCents(amountText) : null;
    const typedSats = unit === "sats" ? parseSats(amountText) : null;
    const sats = fixed ?? (all ? allSats : typedSats ?? (typedCents && fresh ? eurCentsToSats(typedCents, rate.eurPerBtc) : 0));
    const switchUnit = (u: AmountUnit) => {
      if (u === unit) return;
      setUnit(u);
      setAmountText(""); // CA-02: switching clears what was typed; All stays selected
      void writeSetting(UNIT_KEY, u);
    };
    const allText = unit === "sats" ? String(allSats) : fresh ? formatEur(satsToEurCents(allSats, rate.eurPerBtc)) : "";
    return (
      <Screen>
        <Title>Cash out</Title>
        <Body>{target.kind === "lnurl" ? target.display : targetLabel({ kind: "bolt11", bolt11: target.bolt11 }, savedName)}</Body>
        {fixed !== undefined ? (
          <>
            <Big>{`${fixed.toLocaleString("en")} sats`}</Big>
            {fresh ? <Body tone="muted">{`≈ €${formatEur(satsToEurCents(fixed, rate.eurPerBtc))}`}</Body> : null}
          </>
        ) : (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button kind={unit === "eur" ? "primary" : "plain"} label="EUR" onPress={() => switchUnit("eur")} />
              </View>
              <View style={{ flex: 1 }}>
                <Button kind={unit === "sats" ? "primary" : "plain"} label="sats" onPress={() => switchUnit("sats")} />
              </View>
            </View>
            <Field
              label={unit === "eur" ? "Amount (EUR)" : "Amount (sats)"}
              value={all ? allText : amountText}
              onChangeText={(t) => {
                setAll(false);
                setAmountText(t);
              }}
              keyboardType={unit === "eur" ? "decimal-pad" : "number-pad"}
            />
            <Button kind="plain" label="All" onPress={() => setAll(true)} />
            {all ? <Body tone="muted">{`Keeps about ${CASHOUT_ALL_RESERVE_PERCENT}% back for fees. What isn't used stays in your wallet.`}</Body> : null}
            {sats > 0 && unit === "eur" ? <Body tone="muted">{`= ${sats.toLocaleString("en")} sats`}</Body> : null}
            {sats > 0 && unit === "sats" && fresh ? <Body tone="muted">{`≈ €${formatEur(satsToEurCents(sats, rate.eurPerBtc))}`}</Body> : null}
            {target.kind === "lnurl" ? (
              <Body tone="muted">{`This address takes ${target.minSats.toLocaleString("en")} to ${target.maxSats.toLocaleString("en")} sats.`}</Body>
            ) : null}
          </>
        )}
        {!fresh ? <ErrorText error="No current rate" /> : null}
        {expired ? <ErrorText error="This invoice has expired." /> : null}
        <ErrorText error={error} />
        <Button
          label="Continue"
          busy={busy}
          disabled={expired || !fresh || !(sats > 0)}
          onPress={() => run(async () => setPrepared(await wallet.prepareSend(target, fixed === undefined ? sats : undefined)))}
        />
        <Button kind="plain" label="Cancel" onPress={reset} />
      </Screen>
    );
  }

  // --- target (CSH-01, CSH-06, CSH-07) ---
  const choose = (text: string, name?: string) =>
    run(async () => {
      const t = await wallet.parseTarget(text);
      if (t.kind === "unsupported") throw new Error("Paste a Lightning invoice or a Lightning address.");
      setSavedName(name);
      setTarget(t);
    });

  return (
    <Screen>
      <Title>Cash out</Title>
      <Body tone="muted">Get a Lightning invoice or Lightning address from your own exchange or offramp account, and paste it here.</Body>
      <Field label="Lightning invoice or address" value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} multiline />
      <ErrorText error={error} />
      <Button label="Continue" busy={busy} disabled={!input.trim()} onPress={() => choose(input)} />
      {saved.length ? <Title>Saved</Title> : null}
      {saved.map((s) => (
        <Pressable
          key={s.input}
          accessibilityRole="button"
          onPress={() => {
            setInput(s.input);
            void choose(s.input, s.name);
          }}
          style={{ borderWidth: 1, borderColor: c.line, borderRadius: 8, padding: 12 }}
        >
          <Body>{s.name}</Body>
          <Body tone="muted">{s.input}</Body>
        </Pressable>
      ))}
    </Screen>
  );
}

/** PIN-03: cashing out moves money, so it sits behind the PIN. */
export default function CashOut() {
  return (
    <AdminGate>
      <CashOutInner />
    </AdminGate>
  );
}
