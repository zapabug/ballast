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
import { formatEur, satsToEurCents } from "@/pos/convert";
import { tokenToUsdCents, usdCentsToEurCents } from "@/stable/math";
import type { ConversionState } from "@/wallet/adapter";
import { CONVERSION_STATUS_LOOKBACK, STABLE_DISPLAY_LABEL } from "@/config/numbers";
import { useNow } from "@/ui/useNow";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { useAutoWithdraw } from "@/state/AutoWithdrawContext";
import { shortAddress } from "@/autowithdraw/rules";
import { Big, Body, Button, ErrorText, Screen, Title } from "@/ui/kit";

const CONVERSION_TEXT: Record<ConversionState, string> = {
  pending: "Converting to dollars…",
  completed: "Converted to dollars",
  failed: "Conversion failed",
  refundNeeded: "Conversion failed; a refund is needed",
  refunded: "Conversion failed; refunded",
};

function HomeView() {
  const guard = useReadyGuard();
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
      <Title>Balances</Title>
      {connected && balances ? (
        <>
          <Big>{`${STABLE_DISPLAY_LABEL} ${formatEur(usdCents)}`}</Big>
          {rate?.usdPerBtc ? <Body tone="muted">{`≈ €${formatEur(usdCentsToEurCents(usdCents, rate.eurPerBtc, rate.usdPerBtc))}`}</Body> : null}
          {/* The sats line only when it isn't the same as the stack (zapa: no line twice). */}
          {stackSats === null || balances.sats !== stackSats ? (
            <Body>{`${balances.sats.toLocaleString("en")} sats${rate ? ` ≈ €${formatEur(satsToEurCents(balances.sats, rate.eurPerBtc))}` : ""}`}</Body>
          ) : null}
          {stack && stackSats !== null ? (
            <>
              {/* zapa: the stack gets a honey pot (Unicode has no piggy bank). */}
              <Body>{`🍯 ${stackLine(stackSats, rate?.eurPerBtc)}`}</Body>
              {!stack.stableOn ? (
                <Body tone="muted">Stable is off: every payment stays sats.</Body>
              ) : stack.targetEurCents > 0 ? (
                <Body tone="muted">{`This month €${formatEur(stack.monthEurCents)} of €${formatEur(stack.targetEurCents)} kept as bitcoin.`}</Body>
              ) : null}
            </>
          ) : null}
          {rate ? <Body tone="muted">{`Rate ${rate.eurPerBtc.toLocaleString("en")} €/BTC, ${timeOfDay(rate.fetchedAtMs)}`}</Body> : null}
          {lastConversion ? <Body tone={lastConversion === "completed" ? "good" : lastConversion === "pending" ? "muted" : "bad"}>{CONVERSION_TEXT[lastConversion]}</Body> : null}
          {stackStatus.converting ? <Body tone="muted">{`Converting sats above the stack to ${STABLE_DISPLAY_LABEL}…`}</Body> : null}
          {failure ? <ErrorText error={`Conversion failed: ${failure.error}${retryIn !== null ? ` (next try in ${retryIn} s)` : ""}`} /> : null}
          {/* feat-auto-withdraw AW-09 */}
          {auto.setting?.on ? <Body tone="muted">{`Auto-withdraw at €${formatEur(auto.setting.thresholdEurCents)} to ${shortAddress(auto.setting.address)}`}</Body> : null}
          {auto.setting?.on && auto.status.kind === "waiting-fee" ? (
            <Body tone="warn">{`Auto-withdraw is waiting: the network fee is ${auto.status.feeSats.toLocaleString("en")} sats (${auto.status.percent}%).`}</Body>
          ) : null}
          {auto.status.kind === "sending" ? <Body tone="muted">{`Sending ${auto.status.sats.toLocaleString("en")} sats on-chain…`}</Body> : null}
          {auto.status.kind === "sent" ? <Body tone="good">{`Sent ${auto.status.sats.toLocaleString("en")} sats on-chain at ${timeOfDay(auto.status.atMs)}`}</Body> : null}
          {auto.setting?.on && auto.status.kind === "failed" ? <ErrorText error={`Auto-withdraw failed: ${auto.status.error}`} /> : null}
          <ErrorText error={balances.syncError} />
        </>
      ) : connectError ? (
        <>
          <ErrorText error={`Can't connect: ${connectError}`} />
          <Button kind="plain" label="Try again" onPress={reconnect} />
        </>
      ) : (
        <Body tone="muted">Connecting…</Body>
      )}
      <Body>{`Today: ${today.count} paid sale${today.count === 1 ? "" : "s"}, €${formatEur(today.eurCents)}`}</Body>
      <Button label="Withdraw" onPress={() => router.push("/cashout")} disabled={!connected} />
      <Button kind="plain" label="History" onPress={() => router.push("/ledger")} />
      <Button kind="plain" label="Settings" onPress={() => router.push("/settings")} />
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
