// feat-auto-withdraw AW-02..AW-09: while the app is open, once Breez has synced, all the sats go
// on-chain to the merchant's address when they are worth the threshold. It sits inside
// LedgerProvider so each send is recorded as a withdrawal (AW-06). No tap: zapa, "fully automatic".
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import * as Crypto from "expo-crypto";
import { useWallet } from "./WalletContext";
import { useLedger } from "./LedgerContext";
import { onAutoWithdraw, readAutoWithdraw } from "@/settings/autoWithdraw";
import { autoWithdrawDue, autoWithdrawLabel, feePercent, feeTooHigh, type AutoWithdrawSetting } from "@/autowithdraw/rules";
import { sendingCashout } from "@/cashout/rules";
import { satsToEurCents } from "@/pos/convert";
import { retryDelaySecs } from "@/stack/rules";
import { payWhenLeavesFree } from "@/wallet/leaves";
import { errorMessage } from "@/errors";
import { t } from "@/i18n";

export type AutoWithdrawStatus =
  | { kind: "idle" }
  | { kind: "waiting-fee"; feeSats: number; percent: number }
  | { kind: "sending"; sats: number }
  | { kind: "sent"; sats: number; atMs: number }
  | { kind: "failed"; error: string };

interface AutoWithdrawState {
  setting: AutoWithdrawSetting | null;
  status: AutoWithdrawStatus;
}

const Ctx = createContext<AutoWithdrawState>({ setting: null, status: { kind: "idle" } });

export function AutoWithdrawProvider({ children }: { children: ReactNode }) {
  const { wallet, connected, balances, stack, holdConversions, refreshBalances } = useWallet();
  const { cashouts, startCashout, settleCashout } = useLedger();
  const [setting, setSetting] = useState<AutoWithdrawSetting | null>(null);
  const [status, setStatus] = useState<AutoWithdrawStatus>({ kind: "idle" });
  const [tick, setTick] = useState(0);
  const running = useRef(false);
  const failures = useRef(0);
  const retryAt = useRef(0);

  useEffect(() => {
    let live = true;
    void readAutoWithdraw().then((s) => live && setSetting(s));
    // A change in Settings starts afresh: no wait left over from an old fee or failure.
    const off = onAutoWithdraw((s) => {
      failures.current = 0;
      retryAt.current = 0;
      setStatus({ kind: "idle" });
      setSetting(s);
    });
    return () => {
      live = false;
      off();
    };
  }, []);

  /** AW-04/AW-08: try again after the NUM-18 waits. */
  const later = () => {
    failures.current += 1;
    retryAt.current = Date.now() + retryDelaySecs(failures.current) * 1000;
  };

  const run = useCallback(
    async (s: AutoWithdrawSetting) => {
      running.current = true;
      let release: (() => void) | null = null;
      try {
        // AW-02: a rate fetched just now, so no older than NUM-04.
        const eurPerBtc = await wallet.fiatRate("EUR");
        if (!autoWithdrawDue({ setting: s, satsBalance: (await wallet.getBalances()).sats, eurPerBtc })) return;
        // AW-05: hold conversions (waits for one already running, STK-17), then read the sats again.
        release = await holdConversions();
        const sats = (await wallet.getBalances()).sats;
        if (!autoWithdrawDue({ setting: s, satsBalance: sats, eurPerBtc })) return;
        const prepared = await wallet.prepareOnchainAll(s.address, sats);
        if (feeTooHigh(prepared.feeSats, prepared.amountSats)) {
          later();
          setStatus({ kind: "waiting-fee", feeSats: prepared.feeSats, percent: feePercent(prepared.feeSats, prepared.amountSats) });
          return;
        }
        setStatus({ kind: "sending", sats: prepared.amountSats });
        const cashoutId = Crypto.randomUUID();
        const record = sendingCashout({
          cashoutId,
          nowMs: Date.now(),
          kind: "onchain",
          label: autoWithdrawLabel(s.address),
          amountSats: prepared.amountSats,
          amountEurCents: satsToEurCents(prepared.amountSats, eurPerBtc),
          eurPerBtc,
          feeSats: prepared.feeSats,
          stableConvertedUsdCents: 0,
          paymentHash: "",
        });
        await startCashout(record);
        try {
          // STK-16: waits out Breez's leaves; a retry asks for a fresh fee quote for the same sats.
          const payment = await payWhenLeavesFree(wallet, async (retry) =>
            wallet.sendOnchain(retry ? await wallet.prepareOnchainAll(s.address, prepared.amountSats) : prepared),
          );
          const feeSats = payment.feesSats || prepared.feeSats;
          // AW-06: the record holds Breez's payment id, so a send still pending settles from its event.
          await startCashout({ ...record, payment_hash: payment.id, fee_sats: feeSats });
          await settleCashout(cashoutId, { status: payment.status, feeSats });
          if (payment.status === "failed") throw new Error(t().errors.onchainFailed);
        } catch (e) {
          await settleCashout(cashoutId, { status: "failed", error: errorMessage(e) });
          throw e;
        }
        failures.current = 0;
        retryAt.current = 0;
        setStatus({ kind: "sent", sats: prepared.amountSats, atMs: Date.now() });
        await refreshBalances();
      } catch (e) {
        later();
        setStatus({ kind: "failed", error: errorMessage(e) });
      } finally {
        release?.();
        running.current = false;
        // A wait was set: wake the check below so it can time the next try.
        if (retryAt.current > Date.now()) setTick((n) => n + 1);
      }
    },
    [wallet, holdConversions, startCashout, settleCashout, refreshBalances],
  );

  // AW-02: check after each change of the sats (a payment, a sync), and when a wait is over.
  const sats = balances?.sats ?? 0;
  const synced = stack !== null; // STK-05: the stack is set up only after Breez's first sync
  const sending = cashouts.some((c) => c.status === "sending"); // AW-05: one payment out at a time
  useEffect(() => {
    if (!connected || !synced || !setting?.on || sats <= 0 || sending || running.current) return;
    const wait = retryAt.current - Date.now();
    if (wait > 0) {
      const t = setTimeout(() => setTick((n) => n + 1), wait);
      return () => clearTimeout(t);
    }
    void run(setting);
  }, [connected, synced, setting, sats, sending, tick, run]);

  return <Ctx.Provider value={{ setting, status }}>{children}</Ctx.Provider>;
}

export function useAutoWithdraw(): AutoWithdrawState {
  return useContext(Ctx);
}
