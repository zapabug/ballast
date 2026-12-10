// The POS (docs/03): EUR keypad → invoice QR → paid. Shows no balance (POS-10). The keypad screen
// also shows the merchant's Lightning address, if any (JW-02a).
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { Redirect, router, useFocusEffect } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { useEurRate } from "@/rates/useEurRate";
import { rateIsFresh } from "@/rates/fresh";
import { eurCentsToSats, formatEur, keypadToCents } from "@/pos/convert";
import { LABEL_MAX_CHARS, MIN_CHARGE_EUR_CENTS, PAID_VIBRATION_MS } from "@/config/numbers";
import { readSavedAddress } from "@/settings/lightningAddress";
import { Keypad } from "@/ui/Keypad";
import { InvoiceQr } from "@/ui/InvoiceQr";
import { useNow } from "@/ui/useNow";
import { Big, Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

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
  const [address, setAddress] = useState<string | null>(null);

  // JW-02a: the device's saved copy, re-read on return from Settings; never a call to Breez.
  useFocusEffect(
    useCallback(() => {
      void readSavedAddress().then(setAddress);
    }, []),
  );

  const sale = open ? sales.find((s) => s.sale_id === open.saleId) : undefined;

  // POS-06 (PROPOSED): a short vibration when paid, where the device supports it.
  const isPaid = sale?.status === "paid";
  useEffect(() => {
    if (isPaid && Platform.OS === "web" && typeof navigator !== "undefined") navigator.vibrate?.(PAID_VIBRATION_MS);
  }, [isPaid]);

  if (guard) return <Redirect href={guard} />;

  const cents = keypadToCents(digits);
  const fresh = rateIsFresh(rate, now);

  const newSale = () => {
    setOpen(null);
    setDigits("");
    setLabel("");
    setError(null);
  };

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
          <Title>Paid</Title>
          <Big>{`€${formatEur(sale.amount_eur_cents)}`}</Big>
          {sale.label ? <Body>{sale.label}</Body> : null}
          <Button label="New sale" onPress={newSale} />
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
      <Big>{`€${formatEur(cents)}`}</Big>
      {/* Always takes its line, so the keypad doesn't move under the finger on the first digit. */}
      <Body tone="muted">{fresh && cents > 0 ? `${eurCentsToSats(cents, rate.eurPerBtc).toLocaleString("en")} sats` : "\u00a0"}</Body>
      <Keypad digits={digits} onChange={setDigits} />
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
      <Button
        label="Charge"
        onPress={doCharge}
        busy={busy}
        disabled={!connected || !fresh || cents < MIN_CHARGE_EUR_CENTS}
      />
      {cents > 0 && cents < MIN_CHARGE_EUR_CENTS ? <Body tone="muted">{`Smallest charge is €${formatEur(MIN_CHARGE_EUR_CENTS)}.`}</Body> : null}
      {address ? <Body tone="muted">{`Lightning address: ${address}`}</Body> : null}
      <Button kind="plain" label="Wallet" onPress={() => router.push("/home")} />
    </Screen>
  );
}
