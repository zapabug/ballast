// Keeps the ledger in step with the wallet: records sales, marks them paid only from wallet
// payments (BEH-04), expires them (BEH-05) and catches late payments (BEH-07), app-wide.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import * as Crypto from "expo-crypto";
import { useWallet } from "./WalletContext";
import { loadSales, saveSale } from "@/ledger/store";
import { cancelled, draftSale, expireIfDue, invoiced, paid, type NewSaleInput } from "@/ledger/rules";
import type { SaleRow } from "@/ledger/types";
import type { WalletPayment } from "@/wallet/adapter";
import { INVOICE_EXPIRY_SECS, LEDGER_SWEEP_SECS, RECONCILE_PAYMENT_LIMIT } from "@/config/numbers";
import { invoiceDescription } from "@/pos/convert";

interface LedgerState {
  sales: SaleRow[];
  loaded: boolean;
  /** Draft → invoice → invoiced; returns the sale and its BOLT11 invoice. */
  charge(input: Omit<NewSaleInput, "saleId" | "nowMs">): Promise<{ sale: SaleRow; bolt11: string }>;
  cancel(saleId: string): Promise<void>;
  sweep(): Promise<void>;
}

const Ctx = createContext<LedgerState | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const { wallet, connected, subscribe } = useWallet();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const byId = useRef(new Map<string, SaleRow>());

  const put = useCallback(async (sale: SaleRow) => {
    await saveSale(sale);
    byId.current.set(sale.sale_id, sale);
    setSales([...byId.current.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  }, []);

  useEffect(() => {
    loadSales().then((rows) => {
      rows.forEach((r) => byId.current.set(r.sale_id, r));
      setSales(rows.sort((a, b) => b.created_at.localeCompare(a.created_at)));
      setLoaded(true);
    });
  }, []);

  const applyPayment = useCallback(
    async (p: WalletPayment) => {
      if (p.direction !== "receive" || p.status !== "completed" || !p.paymentHash) return;
      for (const s of byId.current.values()) {
        if (s.payment_hash === p.paymentHash && s.status !== "paid") await put(paid(s, p.timestamp * 1000));
      }
    },
    [put],
  );

  const sweep = useCallback(async () => {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const s of byId.current.values()) {
      const next = expireIfDue(s, nowSec);
      if (next !== s) await put(next);
    }
    if (!wallet.isConnected()) return;
    // Payments that arrived while the app was closed or the event was missed.
    const open = [...byId.current.values()].some((s) => s.payment_hash && s.status !== "paid");
    if (!open) return;
    for (const p of await wallet.listPayments(RECONCILE_PAYMENT_LIMIT)) await applyPayment(p);
  }, [wallet, put, applyPayment]);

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
    loaded,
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
