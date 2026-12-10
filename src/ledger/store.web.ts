// ARC-07 (web): ledger in IndexedDB. LED-01: records are put (insert or status update), never deleted.
import type { Cashout, SaleRow } from "./types.ts";

const DB = "ballast-ledger";
const VERSION = 1;
let dbp: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains("sales")) d.createObjectStore("sales", { keyPath: "sale_id" });
      if (!d.objectStoreNames.contains("cashouts")) d.createObjectStore("cashouts", { keyPath: "cashout_id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function all<T>(store: string): Promise<T[]> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = d.transaction(store, "readonly").objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function put(store: string, value: unknown): Promise<void> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, "readwrite");
    tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const loadSales = () => all<SaleRow>("sales");
export const saveSale = (sale: SaleRow) => put("sales", sale);
export const loadCashouts = () => all<Cashout>("cashouts");
export const saveCashout = (cashout: Cashout) => put("cashouts", cashout);

/** STK-15: Log out closes the database (web deletes it after a reload). */
export async function closeLedgerStore(): Promise<void> {
  const p = dbp;
  dbp = null;
  if (p) (await p).close();
}
