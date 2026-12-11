// Keeps the ledger in step with the wallet: records sales, marks them paid only from wallet
// payments (BEH-04), expires them (BEH-05) and catches late payments (BEH-07), app-wide.
import { t } from "@/i18n";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import * as Crypto from "expo-crypto";
import { useWallet } from "./WalletContext";
import { loadCashouts, loadSales, saveCashout, saveSale } from "@/ledger/store";
import { batchSales, failedCashout, sentCashout } from "@/cashout/rules";
import { cancelled, draftSale, expireIfDue, invoiced, paid, type NewSaleInput } from "@/ledger/rules";
import type { Cashout, SaleRow } from "@/ledger/types";
import type { WalletPayment } from "@/wallet/adapter";
import { INVOICE_EXPIRY_SECS, LEDGER_SWEEP_SECS, RECONCILE_PAYMENT_LIMIT, RESTORE_PAGE_SIZE } from "@/config/numbers";
import { restoredSale } from "@/ledger/restore";
import { invoiceDescription } from "@/pos/convert";

interface LedgerState {
  sales: SaleRow[];
  cashouts: Cashout[];
  loaded: boolean;
  /** CSH-05: save a cash-out at `sending` before the payment goes out. */
  startCashout(c: Cashout): Promise<void>;
  /** Settles a cash-out from the wallet's answer; `sent` batches the sales (BEH-08). */
  settleCashout(cashoutId: string, outcome: { status: "completed" | "pending" | "failed"; feeSats?: number; error?: string }): Promise<void>;
  /** Draft → invoice → invoiced; returns the sale and its BOLT11 invoice. */
  charge(input: Omit<NewSaleInput, "saleId" | "nowMs">): Promise<{ sale: SaleRow; bolt11: string }>;
  cancel(saleId: string): Promise<void>;
  sweep(): Promise<void>;
}

const Ctx = createContext<LedgerState | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const { wallet, connected, subscribe } = useWallet();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [cashouts, setCashouts] = useState<Cashout[]>([]);
  const [loaded, setLoaded] = useState(false);
  const byId = useRef(new Map<string, SaleRow>());
  const cashoutsById = useRef(new Map<string, Cashout>());

  const putCashout = useCallback(async (c: Cashout) => {
    await saveCashout(c);
    cashoutsById.current.set(c.cashout_id, c);
    setCashouts([...cashoutsById.current.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  }, []);

  const put = useCallback(async (sale: SaleRow) => {
    await saveSale(sale);
    byId.current.set(sale.sale_id, sale);
    setSales([...byId.current.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  }, []);

  useEffect(() => {
    Promise.all([loadSales(), loadCashouts()]).then(([rows, outs]) => {
      rows.forEach((r) => byId.current.set(r.sale_id, r));
      outs.forEach((c) => cashoutsById.current.set(c.cashout_id, c));
      setSales(rows.sort((a, b) => b.created_at.localeCompare(a.created_at)));
      setCashouts(outs.sort((a, b) => b.created_at.localeCompare(a.created_at)));
      setLoaded(true);
    });
  }, []);

  const settleCashout = useCallback(
    async (cashoutId: string, o: { status: "completed" | "pending" | "failed"; feeSats?: number; error?: string }) => {
      const c = cashoutsById.current.get(cashoutId);
      if (!c || c.status !== "sending" || o.status === "pending") return;
      if (o.status === "failed") {
        await putCashout(failedCashout(c, o.error ?? t().errors.paymentFailed));
        return;
      }
      const done = sentCashout(c, o.feeSats ?? c.fee_sats);
      await putCashout(done);
      for (const s of batchSales([...byId.current.values()], done)) await put(s);
    },
    [put, putCashout],
  );

  const applyPayment = useCallback(
    async (p: WalletPayment) => {
      if (p.direction === "send") {
        // A cash-out that was still pending when send() returned. An on-chain auto-withdraw has no
        // Lightning hash: its record holds Breez's payment id instead (feat-auto-withdraw AW-06).
        for (const c of cashoutsById.current.values()) {
          const mine = c.target_kind === "onchain" ? c.payment_hash === p.id : !!p.paymentHash && c.payment_hash === p.paymentHash;
          if (mine && c.status === "sending") await settleCashout(c.cashout_id, { status: p.status, feeSats: p.feesSats });
        }
        return;
      }
      if (p.direction !== "receive" || p.status !== "completed" || !p.paymentHash) return;
      for (const s of byId.current.values()) {
        if (s.payment_hash === p.paymentHash && s.status !== "paid") await put(paid(s, p.timestamp * 1000));
      }
    },
    [put, settleCashout],
  );

  const sweep = useCallback(async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const s of byId.current.values()) {
      const next = expireIfDue(s, nowSec);
      if (next !== s) await put(next);
    }
    if (!wallet.isConnected()) return;
    // Payments that arrived while the app was closed or the event was missed.
    const open =
      [...byId.current.values()].some((s) => s.payment_hash && s.status !== "paid") ||
      [...cashoutsById.current.values()].some((c) => c.status === "sending");
    if (!open) return;
    for (const p of await wallet.listPayments(RECONCILE_PAYMENT_LIMIT)) await applyPayment(p);
  }, [wallet, put, applyPayment]);

  // LED-09: once per connection, add paid sales found in the wallet's history but not in this
  // device's ledger (a restore, or another device), using the POS-05 invoice description.
  const rebuilt = useRef(false);
  useEffect(() => {
    if (!loaded || !connected || rebuilt.current) return;
    rebuilt.current = true;
    void (async () => {
      const known = new Set([...byId.current.values()].map((s) => s.payment_hash).filter(Boolean));
      for (let offset = 0; ; offset += RESTORE_PAGE_SIZE) {
        const page = await wallet.listPayments(RESTORE_PAGE_SIZE, offset);
        for (const p of page) {
          if (p.paymentHash && known.has(p.paymentHash)) continue;
          const sale = restoredSale(p, Crypto.randomUUID());
          if (sale) {
            known.add(sale.payment_hash);
            await put(sale);
          }
        }
        if (page.length < RESTORE_PAGE_SIZE) break;
      }
    })();
  }, [loaded, connected, wallet, put]);

  useEffect(() => {
    if (!loaded) return;
    const off = subscribe((e) => {
      if (e.kind === "payment") void applyPayment(e.payment);
      if (e.kind === "synced") void sweep();
    });
    void sweep();
    const t = setInterval(() => void sweep(), LEDGER_SWEEP_SECS * 1000);
    return () => {
      off();
      clearInterval(t);
    };
  }, [loaded, connected, subscribe, applyPayment, sweep]);

  const state: LedgerState = {
    sales,
    cashouts,
    loaded,
    startCashout: putCashout,
    settleCashout,
    async charge(input) {
      const draft = draftSale({ ...input, saleId: Crypto.randomUUID(), nowMs: Date.now() });
      await put(draft);
      const inv = await wallet.createInvoice({
        amountSats: draft.sats,
        description: invoiceDescription(draft.label, draft.amount_eur_cents),
        expirySecs: INVOICE_EXPIRY_SECS,
      });
      const sale = invoiced(draft, inv.paymentHash, inv.expiresAt);
      await put(sale);
      return { sale, bolt11: inv.bolt11 };
    },
    async cancel(saleId) {
      const s = byId.current.get(saleId);
      if (s) await put(cancelled(s));
    },
    sweep,
  };

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useLedger(): LedgerState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLedger outside LedgerProvider");
  return v;
}
