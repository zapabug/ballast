// LED-07: per cash-out, the paid sales it batched vs what was sent; rate drift shown, never hidden.
import type { Cashout, SaleRow } from "./types.ts";

export interface CashoutCheck {
  cashoutId: string;
  salesCount: number;
  salesEurCents: number;
  cashoutEurCents: number;
  /** cash-out EUR − sales EUR (negative: less went out than the sales were worth at sale time). */
  driftEurCents: number;
}

export function cashoutCheck(cashout: Cashout, sales: SaleRow[]): CashoutCheck {
  const mine = sales.filter((s) => s.status === "paid" && s.cashout_id === cashout.cashout_id);
  const salesEurCents = mine.reduce((a, s) => a + s.amount_eur_cents, 0);
  return {
    cashoutId: cashout.cashout_id,
    salesCount: mine.length,
    salesEurCents,
    cashoutEurCents: cashout.amount_eur_cents,
    driftEurCents: cashout.amount_eur_cents - salesEurCents,
  };
}
