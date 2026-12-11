// Cash-out (docs/05): pay any Lightning invoice or Lightning address from the merchant's own offramp.
// Paste → amount (EUR or sats, or All less the NUM-16 reserve) → confirm with fee and stable conversion → send → record + batch.
// feat-stack: USD first (STK-09); when the USD isn't enough, all of it becomes sats first and the
// rest comes from the stack, with a warning (STK-10). Conversions are held from Continue to the result.
// feat-design-pass: back goes one step (DES-12), Paste (DES-17), and the Sent animation (DES-10).
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Redirect, usePreventRemove } from "expo-router";
import * as Clipboard from "expo-clipboard";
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
import { cashoutSource, stackUsed, usdCentsToSats } from "@/stack/rules";
import type { PaySource, PreparedSend, SendTarget, WalletPayment } from "@/wallet/adapter";
import { CASHOUT_ALL_RESERVE_PERCENT, STABLE_DISPLAY_LABEL } from "@/config/numbers";
import { useNow } from "@/ui/useNow";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { convertAllToSatsWhenLeavesFree, sendWhenLeavesFree } from "@/wallet/leaves";
import { AdminGate } from "@/ui/AdminGate";
import { ScanButton } from "@/ui/ScanButton";
import { useConversionHold } from "@/ui/useConversionHold";
import { SentView } from "@/ui/PaymentMotion";
import { cashoutBack, type CashoutStep } from "@/ui/backRules";
import { Big, Body, Button, ErrorText, Field, Screen, Title, errorMessage, usePalette } from "@/ui/kit";

type Payable = Exclude<SendTarget, { kind: "unsupported" }>;

/** CA-02: the unit last used on this device. */
const UNIT_KEY = "cashout-unit";

function CashOutInner() {
  const guard = useReadyGuard();
  const { wallet, balances, refreshBalances, stack } = useWallet();
  const { hold, unhold } = useConversionHold(); // STK-06/STK-17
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
  /** STK-10: USD isn't enough; this much USD is turned into sats first, the rest comes from the stack. */
  const [both, setBoth] = useState<{ usdCents: number; stackSats: number; amountSats: number | undefined } | null>(null);
  /** STK-10: USD cents already turned into sats for this cash-out (counted in the record). */
  const [preConvertedUsd, setPreConvertedUsd] = useState(0);
  /** STK-16: waiting for Breez to finish reorganizing the wallet before paying. */
  const [waiting, setWaiting] = useState(false);
  const [result, setResult] = useState<{ payment: WalletPayment | null; cashoutId: string } | null>(null);
  const [nameToSave, setNameToSave] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // DES-12: back (gesture, button or arrow) goes one step; while a payment runs, nothing.
  const step: CashoutStep = result ? "result" : prepared ? "confirm" : both ? "both" : target ? "amount" : "target";
  const backTo = cashoutBack(step, busy);
  usePreventRemove(backTo !== "leave", () => {
    if (backTo === "amount") {
      unhold();
      setPrepared(null);
      setBoth(null);
      setPreConvertedUsd(0);
      setError(null);
    } else if (backTo === "target") {
      setTarget(null);
      setSavedName(undefined);
      setAmountText("");
      setAll(false);
      setError(null);
    }
  });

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
    unhold();
    setBoth(null);
    setPreConvertedUsd(0);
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
    const saveAndDone = (
      <>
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
      </>
    );
    if (rec?.status === "sent") {
      return (
        <Screen>
          <SentView amount={`€${formatEur(rec.amount_eur_cents)}`} detail={`${rec.amount_sats.toLocaleString("en")} sats to ${rec.target_label}`}>
            <Body tone="muted">Your offramp converts it and sends EUR to your bank.</Body>
            {saveAndDone}
          </SentView>
        </Screen>
      );
    }
    return (
      <Screen>
        <Title>{rec?.status === "failed" ? "Withdrawal failed" : "Withdrawal pending"}</Title>
        {rec ? <Big>{`€${formatEur(rec.amount_eur_cents)}`}</Big> : null}
        {rec ? <Body tone="muted">{`${rec.amount_sats.toLocaleString("en")} sats to ${rec.target_label}`}</Body> : null}
        {rec?.status === "failed" ? <ErrorText error={rec.error} /> : null}
        {saveAndDone}
      </Screen>
    );
  }

  // --- confirm (CSH-03) ---
  if (prepared && rate && prepared.target.kind !== "unsupported") {
    const pt: Payable = prepared.target;
    const usdIn = prepared.conversion ? tokenToUsdCents(prepared.conversion.tokenIn, decimals) : 0;
    const convFee = prepared.conversion ? tokenToUsdCents(prepared.conversion.fee, decimals) : 0;
    // STK-10: a sats-paid cash-out that reaches past the free sats takes from the stack.
    const fromStack = prepared.conversion
      ? 0
      : stackUsed({ amountSats: prepared.amountSats, feeSats: prepared.feeSats, satsBalance: balances?.sats ?? 0, stackSats: stack?.stackSats ?? 0 });
    const send = () =>
      run(async () => {
        const p = prepared;
        const cashoutId = Crypto.randomUUID();
        const kind = pt.kind === "bolt11" ? "bolt11" : pt.via;
        const record = sendingCashout({
          cashoutId,
          nowMs: Date.now(),
          kind,
          label: targetLabel(pt.kind === "bolt11" ? { kind: "bolt11", bolt11: pt.bolt11 } : { kind: "lnurl", display: pt.display }, savedName),
          amountSats: p.amountSats,
          amountEurCents: satsToEurCents(p.amountSats, rate.eurPerBtc),
          eurPerBtc: rate.eurPerBtc,
          feeSats: p.feeSats,
          stableConvertedUsdCents: usdIn + preConvertedUsd,
          paymentHash: p.paymentHash,
        });
        await startCashout(record);
        try {
          // STK-16/STK-17. A retry to a Lightning address pays a new invoice: the record follows it.
          const payment = await sendWhenLeavesFree(wallet, p, {
            onWaiting: setWaiting,
            onRetryPrepared: (fresh) => startCashout({ ...record, amount_sats: fresh.amountSats, fee_sats: fresh.feeSats, payment_hash: fresh.paymentHash }),
          });
          await settleCashout(cashoutId, { status: payment.status, feeSats: payment.feesSats });
          setResult({ payment, cashoutId });
        } catch (e) {
          await settleCashout(cashoutId, { status: "failed", error: errorMessage(e) });
          setResult({ payment: null, cashoutId });
        }
        await refreshBalances();
        unhold();
      });
    return (
      <Screen>
        <Title>Confirm withdrawal</Title>
        <Big>{`€${formatEur(satsToEurCents(prepared.amountSats, rate.eurPerBtc))}`}</Big>
        <Body>{`${prepared.amountSats.toLocaleString("en")} sats to ${pt.kind === "lnurl" ? pt.display : targetLabel({ kind: "bolt11", bolt11: pt.bolt11 }, savedName)}`}</Body>
        <Body>{`Network fee: ${prepared.feeSats.toLocaleString("en")} sats (≈ €${formatEur(satsToEurCents(prepared.feeSats, rate.eurPerBtc))})`}</Body>
        {prepared.conversion ? (
          <>
            <Body>{`From your ${STABLE_DISPLAY_LABEL} balance: ${STABLE_DISPLAY_LABEL} ${formatEur(usdIn)} converted to about ${Number(prepared.conversion.satsOut).toLocaleString("en")} sats`}</Body>
            <Body tone="muted">{`Conversion fee: ${STABLE_DISPLAY_LABEL} ${formatEur(convFee)}. The final sats can differ slightly with the price.`}</Body>
          </>
        ) : fromStack > 0 ? (
          <Body tone="warn">{`Uses ${fromStack.toLocaleString("en")} sats from your stack.`}</Body>
        ) : (
          <Body tone="muted">No conversion: paid from your bitcoin balance.</Body>
        )}
        {preConvertedUsd > 0 ? <Body tone="muted">{`${STABLE_DISPLAY_LABEL} ${formatEur(preConvertedUsd)} was turned into sats for this.`}</Body> : null}
        <ErrorText error={error} />
        {waiting ? <Body tone="muted">Finishing the last payment…</Body> : null}
        <Button label="Send" onPress={send} busy={busy} />
        <Button kind="plain" label="Cancel" onPress={reset} />
      </Screen>
    );
  }

  // --- not enough USD (STK-10) ---
  if (both && target) {
    const eurOfUsd = rate?.usdPerBtc ? ` (≈ €${formatEur(Math.round((both.usdCents * rate.eurPerBtc) / rate.usdPerBtc))})` : "";
    const go = () =>
      run(async () => {
        // Conversions are held, so the runner won't turn these back yet. STK-16/STK-17.
        await convertAllToSatsWhenLeavesFree(wallet, { onWaiting: setWaiting });
        setPreConvertedUsd(both.usdCents);
        await refreshBalances();
        setPrepared(await wallet.prepareSend(target, both.amountSats, "sats"));
        setBoth(null);
      });
    return (
      <Screen>
        <Title>{`Not enough ${STABLE_DISPLAY_LABEL}`}</Title>
        <Body>
          {`Your ${STABLE_DISPLAY_LABEL} (${STABLE_DISPLAY_LABEL} ${formatEur(both.usdCents)}${eurOfUsd}) isn't enough. Ballast turns all of it into sats first, then pays the rest from ${
            both.stackSats > 0 ? `your stack (about ${both.stackSats.toLocaleString("en")} sats)` : "your sats"
          }.`}
        </Body>
        <Body tone="muted">{`If you cancel after this, the extra sats go back to ${STABLE_DISPLAY_LABEL} at the next conversion, which costs a conversion fee.`}</Body>
        <ErrorText error={error} />
        {waiting ? <Body tone="muted">Finishing the last payment…</Body> : null}
        <Button label={`Turn ${STABLE_DISPLAY_LABEL} into sats and continue`} onPress={go} busy={busy} />
        <Button kind="plain" label="Cancel" onPress={reset} disabled={busy} />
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
        <Title>Withdraw</Title>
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
          onPress={() =>
            run(async () => {
              const amount = fixed === undefined ? sats : undefined;
              const plan = cashoutSource({ amountSats: sats, satsBalance: balances?.sats ?? 0, stackSats: stack?.stackSats ?? 0, stableUsdCents, usdPerBtc: rate?.usdPerBtc });
              await hold(); // waits for a conversion already running
              try {
                if (plan.kind === "both") {
                  setBoth({ usdCents: plan.usdCents, stackSats: plan.stackSats, amountSats: amount });
                  return;
                }
                const from: PaySource = plan.kind === "stable" ? "stable" : "sats";
                try {
                  setPrepared(await wallet.prepareSend(target, amount, from));
                } catch (e) {
                  // STK-10: the USD looked enough but can't cover the fee and conversion: turn it all into sats first.
                  if (from !== "stable") throw e;
                  const free = Math.max(0, (balances?.sats ?? 0) - (stack?.stackSats ?? 0));
                  setBoth({ usdCents: stableUsdCents, stackSats: Math.max(0, sats - usdCentsToSats(stableUsdCents, rate?.usdPerBtc) - free), amountSats: amount });
                }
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

  // --- target (CSH-01, CSH-06, CSH-07) ---
  const choose = (text: string, name?: string, scanned = false) =>
    run(async () => {
      const t = await wallet.parseTarget(text);
      if (t.kind === "unsupported")
        throw new Error(scanned ? "That code isn't a Lightning invoice or address." : "Paste a Lightning invoice or a Lightning address.");
      setSavedName(name);
      setTarget(t);
    });

  return (
    <Screen>
      <Title>Withdraw</Title>
      <Body tone="muted">Get a Lightning invoice or Lightning address from your own exchange or offramp account, then paste it or scan its QR code.</Body>
      <Field label="Lightning invoice or address" value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} multiline />
      {/* DES-17 Paste and DES-30 Scan, side by side. A scan goes straight on, as Continue does. */}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Button
            kind="plain"
            label="Paste"
            onPress={async () => {
              const text = (await Clipboard.getStringAsync()).trim();
              if (text) setInput(text);
            }}
          />
        </View>
        <View style={{ flex: 1 }}>
          <ScanButton
            disabled={busy}
            onError={setError}
            onScan={(text) => {
              setInput(text);
              void choose(text, undefined, true);
            }}
          />
        </View>
      </View>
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
