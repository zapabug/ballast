// Types for `./store`; Metro picks store.web.ts (IndexedDB) or store.native.ts (SQLite, M6). ARC-07.
import type { Cashout, SaleRow } from "./types.ts";
export declare function loadSales(): Promise<SaleRow[]>;
export declare function saveSale(sale: SaleRow): Promise<void>;
export declare function loadCashouts(): Promise<Cashout[]>;
export declare function saveCashout(cashout: Cashout): Promise<void>;
/** STK-15: closes the ledger database before Log out deletes it. */
export declare function closeLedgerStore(): Promise<void>;
