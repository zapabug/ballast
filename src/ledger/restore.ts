// LED-09: rebuild paid sales from the wallet's payment history after a restore. Label and EUR come
// from the invoice description (POS-05); the rate becomes EUR ÷ sats and the source "restored".
import type { WalletPayment } from "../wallet/adapter.ts";
import type { SaleRow } from "./types.ts";
import { parseInvoiceDescription } from "../pos/convert.ts";
import { isoInZone } from "./time.ts";

export function restoredSale(p: WalletPayment, saleId: string): SaleRow | null {
  if (p.direction !== "receive" || p.status !== "completed" || !p.paymentHash || !p.description) return null;
  const parsed = parseInvoiceDescription(p.description);
  if (!parsed || p.amountSats <= 0) return null;
  const eurPerBtc = (parsed.amountEurCents / 100) / (p.amountSats / 1e8);
  const at = isoInZone(p.timestamp * 1000);
  return {
    sale_id: saleId,
    created_at: at,
    label: parsed.label,
    amount_eur_cents: parsed.amountEurCents,
    sats: p.amountSats,
    rate_eur_per_btc: eurPerBtc.toFixed(2),
    rate_time: at,
    rate_source: "restored",
    payment_hash: p.paymentHash,
    status: "paid",
    late: false,
    paid_at: at,
    cashout_id: "",
    expires_at: 0,
  };
}
