// The Balances screen (behind the gear on the POS; zapa 2026-12-11: "Wallet" reads Balances):
// balances (STB-04), the stack (feat-stack, DES-16), conversion status (STB-05, STK-07), today's
// sales, and the way to Withdraw, History and Settings
// (zapa 2026-12-11: "Cash out" reads Withdraw and "Ledger" reads History on screen).
// Home is the POS (DES-14): no Charge button here; back returns to it. Send and Receive sats are
// gone (zapa): Cash out pays any invoice, and the POS receives.
import { useEffect, useState } from "react";
import { Redirect, router } from "expo-router";
import { stackLine, timeOfDay } from "@/ui/walletText";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { useEurRate } from "@/rates/useEurRate";
import { dayTotal } from "@/ledger/rules";
import { isoInZone, dayOf } from "@/ledger/time";
import { satsToEurCents } from "@/pos/convert";
import { t } from "@/i18n";
import * as fmt from "@/i18n/format";
import { tokenToUsdCents, usdCentsToEurCents } from "@/stable/math";
import type { ConversionState } from "@/wallet/adapter";
import { CONVERSION_STATUS_LOOKBACK } from "@/config/numbers";
import { useNow } from "@/ui/useNow";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { useAutoWithdraw } from "@/state/AutoWithdrawContext";
import { shortAddress } from "@/autowithdraw/rules";
import { Big, Body, Button, ErrorText, Screen, Title } from "@/ui/kit";

function HomeView() {
  const guard = useReadyGuard();
  const m = t();
  const { wallet, connected, connectError, balances, reconnect, stack, stackStatus, subscribe } = useWallet();
  const { sales } = useLedger();
  const { rate } = useEurRate();
  const now = useNow();
  const [lastConversion, setLastConversion] = useState<ConversionState | null>(null);
  const auto = useAutoWithdraw();

  // STB-05: the latest conversion status from the payment list, kept current by payment events.
  useEffect(() => {
    if (!connected) return;
    let live = true;
    wallet.listPayments(CONVERSION_STATUS_LOOKBACK).then((ps) => {
      const p = ps.find((x) => x.conversion);
      if (live && p?.conversion) setLastConversion(p.conversion);
    });
    const off = subscribe((e) => {
      if (e.kind === "payment" && e.payment.conversion) setLastConversion(e.payment.conversion);
    });
    return () => {
      live = false;
      off();
    };
  }, [connected, wallet, subscribe]);

  if (guard) return <Redirect href={guard} />;
  const today = dayTotal(sales, dayOf(isoInZone(now)));
  const usdCents = balances?.stable ? tokenToUsdCents(balances.stable.amount, balances.stable.decimals) : 0;
  const failure = stackStatus.failure;
  const retryIn = failure ? Math.max(0, Math.round((failure.retryAtMs - now) / 1000)) : null;
  const stackSats = stack ? Math.min(stack.stackSats, balances?.sats ?? 0) : null;

  return (
    <Screen>
      <Title>{m.home.title}</Title>
      {connected && balances ? (
        <>
          <Big>{fmt.usd(usdCents)}</Big>
          {rate?.usdPerBtc ? <Body tone="muted">{`≈ ${fmt.eur(usdCentsToEurCents(usdCents, rate.eurPerBtc, rate.usdPerBtc))}`}</Body> : null}
          {/* The sats line only when it isn't the same as the stack (zapa: no line twice). */}
          {stackSats === null || balances.sats !== stackSats ? (
            <Body>{`${fmt.sats(balances.sats)}${rate ? ` ≈ ${fmt.eur(satsToEurCents(balances.sats, rate.eurPerBtc))}` : ""}`}</Body>
          ) : null}
          {stack && stackSats !== null ? (
            <>
              {/* zapa 2026-12-11: no honey pot any more, and ⚡ for sats on this line (Settings keeps "sats"). */}
              <Body>{stackLine(stackSats, rate?.eurPerBtc, "bolt")}</Body>
              {!stack.stableOn ? (
                <Body tone="muted">{m.home.stableOff}</Body>
              ) : stack.targetEurCents > 0 ? (
                <Body tone="muted">{m.home.monthKept(fmt.eur(stack.monthEurCents), fmt.eur(stack.targetEurCents))}</Body>
              ) : null}
            </>
          ) : null}
          {rate ? <Body tone="muted">{m.home.rate(fmt.num(rate.eurPerBtc), timeOfDay(rate.fetchedAtMs))}</Body> : null}
          {lastConversion ? <Body tone={lastConversion === "completed" ? "good" : lastConversion === "pending" ? "muted" : "bad"}>{m.home.conversion[lastConversion]}</Body> : null}
          {stackStatus.converting ? <Body tone="muted">{m.home.convertingAbove}</Body> : null}
          {failure ? <ErrorText error={m.home.conversionFailed(failure.error, retryIn)} /> : null}
          {/* feat-auto-withdraw AW-09 */}
          {auto.setting?.on ? <Body tone="muted">{m.home.autoAt(fmt.eur(auto.setting.thresholdEurCents), shortAddress(auto.setting.address))}</Body> : null}
          {auto.setting?.on && auto.status.kind === "waiting-fee" ? (
            <Body tone="warn">{m.home.autoWaiting(fmt.sats(auto.status.feeSats), fmt.num(auto.status.percent))}</Body>
          ) : null}
          {auto.status.kind === "sending" ? <Body tone="muted">{m.home.autoSending(fmt.sats(auto.status.sats))}</Body> : null}
          {auto.status.kind === "sent" ? <Body tone="good">{m.home.autoSent(fmt.sats(auto.status.sats), timeOfDay(auto.status.atMs))}</Body> : null}
          {auto.setting?.on && auto.status.kind === "failed" ? <ErrorText error={m.home.autoFailed(auto.status.error)} /> : null}
          <ErrorText error={balances.syncError} />
        </>
      ) : connectError ? (
        <>
          <ErrorText error={m.common.cantConnect(connectError)} />
          <Button kind="plain" label={m.common.tryAgain} onPress={reconnect} />
        </>
      ) : (
        <Body tone="muted">{m.common.connecting}</Body>
      )}
      <Body>{m.home.today(today.count, fmt.eur(today.eurCents))}</Body>
      <Button label={m.home.withdraw} onPress={() => router.push("/cashout")} disabled={!connected} />
      <Button kind="plain" label={m.home.history} onPress={() => router.push("/ledger")} />
      <Button kind="plain" label={m.home.settings} onPress={() => router.push("/settings")} />
    </Screen>
  );
}

/** PIN-03: the balance and the way to every admin screen sit behind the PIN. */
export default function Home() {
  return (
    <AdminGate>
      <HomeView />
    </AdminGate>
  );
}
