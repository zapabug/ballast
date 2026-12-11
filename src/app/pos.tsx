// The POS (docs/03): EUR keypad → invoice QR → paid. Shows no balance (POS-10). The till's look,
// the Paid animation and back on each view are feat-design-pass (DES-04, DES-09, DES-12). The POS
// has no header: on a phone the till is the whole screen, and the business name and the gear to
// the Wallet sit in its display (DES-07, zapa 2026-12-11).
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Vibration, View } from "react-native";
import { Redirect, router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { useEurRate } from "@/rates/useEurRate";
import { rateIsFresh } from "@/rates/fresh";
import { eurCentsToSats, keypadToCents } from "@/pos/convert";
import { t } from "@/i18n";
import * as fmt from "@/i18n/format";
import { LABEL_MAX_CHARS, MIN_CHARGE_EUR_CENTS, PAID_VIBRATION_MS } from "@/config/numbers";
import { Till, type StatusTone } from "@/ui/Till";
import { PaidView } from "@/ui/PaymentMotion";
import { InvoiceQr } from "@/ui/InvoiceQr";
import { posBack, type PosView } from "@/ui/backRules";
import { useNow } from "@/ui/useNow";
import { Body, Button, Screen, Title, errorMessage, useFullBleed } from "@/ui/kit";
import { colors } from "@/ui/theme";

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
  const bleed = useFullBleed();
  const insets = useSafeAreaInsets();
  const m = t(); // after the hooks, so the compiler keeps their memoization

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
      if (!r) throw new Error(m.common.noCurrentRate);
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
    const title = sale.label ? `${sale.label} · ${fmt.eur(sale.amount_eur_cents)}` : fmt.eur(sale.amount_eur_cents);
    if (sale.status === "paid") {
      return (
        <Screen>
          <View style={{ height: insets.top }} />
          <PaidView amount={fmt.eur(sale.amount_eur_cents)} detail={sale.label || null}>
            <Button label={m.pos.newSale} onPress={newSale} />
          </PaidView>
        </Screen>
      );
    }
    if (sale.status === "expired" || sale.status === "cancelled") {
      return (
        <Screen>
          <View style={{ height: insets.top }} />
          <Title>{sale.status === "expired" ? m.pos.invoiceExpired : m.pos.cancelled}</Title>
          <Body tone="muted">{title}</Body>
          <Button label={m.pos.newSale} onPress={newSale} />
        </Screen>
      );
    }
    const left = Math.max(0, sale.expires_at - Math.floor(now / 1000));
    return (
      <Screen>
        <View style={{ height: insets.top }} />
        <Title>{title}</Title>
        <Body tone="muted">{fmt.sats(sale.sats)}</Body>
        <InvoiceQr bolt11={open.bolt11} />
        <Body tone="muted">{m.pos.expiresIn(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`)}</Body>
        <Button kind="plain" label={m.common.cancel} onPress={() => void cancel(sale.sale_id)} />
      </Screen>
    );
  }

  // One line in the display: what stops Collect, else the sats.
  const sats = fresh && cents > 0 ? fmt.sats(eurCentsToSats(cents, rate.eurPerBtc)) : "";
  const line: { text: string; tone: StatusTone; retry?: boolean } = !connected
    ? connectError
      ? { text: m.common.cantConnect(connectError), tone: "bad" }
      : { text: m.common.connecting, tone: "muted" }
    : !fresh
      ? { text: m.pos.noRate(rateError ?? null), tone: "bad", retry: true }
      : error
        ? { text: error, tone: "bad" }
        : cents > 0 && cents < MIN_CHARGE_EUR_CENTS
          ? { text: m.pos.smallest(fmt.eur(MIN_CHARGE_EUR_CENTS)), tone: "muted" }
          : { text: sats, tone: "muted" };

  const tillView = (
    <Till
      amount={fmt.eur(cents)}
      status={line.text}
      statusTone={line.tone}
      onStatusPress={line.retry ? () => void refresh() : undefined}
      digits={digits}
      onDigits={setDigits}
      description={label}
      onDescription={setLabel}
      descriptionMax={LABEL_MAX_CHARS}
      collectLabel={cents > 0 ? m.pos.collectAmount(fmt.eur(cents)) : m.pos.collect}
      onCollect={doCharge}
      collectBusy={busy}
      collectDisabled={!connected || !fresh || cents < MIN_CHARGE_EUR_CENTS}
      onWallet={() => router.push("/home")}
    />
  );
  // On a phone the till is the whole screen; its top is orange, so the status bar's icons are dark.
  return bleed ? (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {focused ? <StatusBar style="dark" /> : null}
      {tillView}
    </View>
  ) : (
    <Screen>{tillView}</Screen>
  );
}
