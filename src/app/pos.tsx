// The POS (docs/03): EUR keypad → invoice QR → paid. Shows no balance (POS-10). The till's look,
// the Paid animation and back on each view are feat-design-pass (DES-04, DES-09, DES-12); the
// business name sits in the header (DES-07, which replaces JW-02a's line on this screen).
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Vibration } from "react-native";
import { Redirect, router, useIsFocused } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { useEurRate } from "@/rates/useEurRate";
import { rateIsFresh } from "@/rates/fresh";
import { eurCentsToSats, formatEur, keypadToCents } from "@/pos/convert";
import { LABEL_MAX_CHARS, MIN_CHARGE_EUR_CENTS, PAID_VIBRATION_MS } from "@/config/numbers";
import { Till } from "@/ui/Till";
import { PaidView } from "@/ui/PaymentMotion";
import { InvoiceQr } from "@/ui/InvoiceQr";
import { posBack, type PosView } from "@/ui/backRules";
import { useNow } from "@/ui/useNow";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function Pos() {
  const guard = useReadyGuard();
  const { connected, connectError } = useWallet();
  const { sales, charge, cancel } = useLedger();
  const { rate, error: rateError, refresh } = useEurRate();
  const now = useNow();
  const [digits, setDigits] = useState("");
  const [label, setLabel] = useState("");
  const [open, setOpen] = useState<{ saleId: string; bolt11: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sale = open ? sales.find((s) => s.sale_id === open.saleId) : undefined;
  const view: PosView = !open || !sale ? "keypad" : sale.status === "invoiced" ? "invoice" : "done";

  // POS-06 / DES-09: a vibration when paid, on Android too (React Native's Vibration is
  // navigator.vibrate on the web).
  const isPaid = sale?.status === "paid";
  useEffect(() => {
    if (isPaid) Vibration.vibrate(PAID_VIBRATION_MS);
  }, [isPaid]);

  const newSale = useCallback(() => {
    setOpen(null);
    setDigits("");
    setLabel("");
    setError(null);
  }, []);

  // DES-12: Android's back goes one step: an open invoice is cancelled (POS-07), a finished
  // sale starts a new one, and from the keypad back leaves Ballast as usual.
  const saleId = sale?.sale_id;
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      const step = posBack(view);
      if (step === "cancel" && saleId) void cancel(saleId);
      else if (step === "new-sale") newSale();
      return step !== "leave";
    });
    return () => sub.remove();
  }, [focused, view, saleId, cancel, newSale]);

  if (guard) return <Redirect href={guard} />;

  const cents = keypadToCents(digits);
  const fresh = rateIsFresh(rate, now);

  const doCharge = async () => {
    setBusy(true);
    setError(null);
    try {
      // POS-03: use a rate no older than NUM-04; refresh first if it has gone stale.
      const r = rateIsFresh(rate, now) ? rate : await refresh(); // refresh() returns a just-fetched rate
      if (!r) throw new Error("No current rate");
      const sats = eurCentsToSats(cents, r.eurPerBtc);
      const res = await charge({ label, amountEurCents: cents, sats, eurPerBtc: r.eurPerBtc, rateFetchedAtMs: r.fetchedAtMs });
      setOpen({ saleId: res.sale.sale_id, bolt11: res.bolt11 });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (open && sale) {
    const title = sale.label ? `${sale.label} · €${formatEur(sale.amount_eur_cents)}` : `€${formatEur(sale.amount_eur_cents)}`;
    if (sale.status === "paid") {
      return (
        <Screen>
          <PaidView amount={`€${formatEur(sale.amount_eur_cents)}`} detail={sale.label || null}>
            <Button label="New sale" onPress={newSale} />
          </PaidView>
        </Screen>
      );
    }
    if (sale.status === "expired" || sale.status === "cancelled") {
      return (
        <Screen>
          <Title>{sale.status === "expired" ? "Invoice expired" : "Cancelled"}</Title>
          <Body tone="muted">{title}</Body>
          <Button label="New sale" onPress={newSale} />
        </Screen>
      );
    }
    const left = Math.max(0, sale.expires_at - Math.floor(now / 1000));
    return (
      <Screen>
        <Title>{title}</Title>
        <Body tone="muted">{`${sale.sats.toLocaleString("en")} sats`}</Body>
        <InvoiceQr bolt11={open.bolt11} />
        <Body tone="muted">{`Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</Body>
        <Button kind="plain" label="Cancel" onPress={() => void cancel(sale.sale_id)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Till
        amount={`€${formatEur(cents)}`}
        satsLine={fresh && cents > 0 ? `${eurCentsToSats(cents, rate.eurPerBtc).toLocaleString("en")} sats` : ""}
        digits={digits}
        onDigits={setDigits}
        chargeLabel={cents > 0 ? `Charge €${formatEur(cents)}` : "Charge"}
        onCharge={doCharge}
        chargeBusy={busy}
        chargeDisabled={!connected || !fresh || cents < MIN_CHARGE_EUR_CENTS}
      />
      {cents > 0 && cents < MIN_CHARGE_EUR_CENTS ? <Body tone="muted">{`Smallest charge is €${formatEur(MIN_CHARGE_EUR_CENTS)}.`}</Body> : null}
      <Field label="Item (optional)" value={label} onChangeText={(t) => setLabel(t.slice(0, LABEL_MAX_CHARS))} maxLength={LABEL_MAX_CHARS} />
      {!connected ? (
        <ErrorText error={connectError ? `Can't connect: ${connectError}` : "Connecting…"} />
      ) : !fresh ? (
        <>
          <ErrorText error={`No current rate${rateError ? ` (${rateError})` : ""}`} />
          <Button kind="plain" label="Retry rate" onPress={() => void refresh()} />
        </>
      ) : null}
      <ErrorText error={error} />
      <Button kind="plain" label="Wallet" onPress={() => router.push("/home")} />
    </Screen>
  );
}
