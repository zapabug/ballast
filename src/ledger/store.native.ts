// ARC-07 (Android): ledger in SQLite. Rows are JSON per record; LED-01: insert or update, never delete.
import * as SQLite from "expo-sqlite";
import type { Cashout, SaleRow } from "./types";

let dbp: Promise<SQLite.SQLiteDatabase> | null = null;

function db(): Promise<SQLite.SQLiteDatabase> {
  dbp ??= (async () => {
    const d = await SQLite.openDatabaseAsync("ballast-ledger.db");
    await d.execAsync(
      "CREATE TABLE IF NOT EXISTS sales (sale_id TEXT PRIMARY KEY NOT NULL, row TEXT NOT NULL);" +
        "CREATE TABLE IF NOT EXISTS cashouts (cashout_id TEXT PRIMARY KEY NOT NULL, row TEXT NOT NULL);",
    );
    return d;
  })();
  return dbp;
}

async function all<T>(table: "sales" | "cashouts"): Promise<T[]> {
  const rows = await (await db()).getAllAsync<{ row: string }>(`SELECT row FROM ${table}`);
  return rows.map((r) => JSON.parse(r.row) as T);
}

export const loadSales = () => all<SaleRow>("sales");
export const loadCashouts = () => all<Cashout>("cashouts");

export async function saveSale(sale: SaleRow): Promise<void> {
  await (await db()).runAsync("INSERT OR REPLACE INTO sales (sale_id, row) VALUES (?, ?)", sale.sale_id, JSON.stringify(sale));
}

export async function saveCashout(c: Cashout): Promise<void> {
  await (await db()).runAsync("INSERT OR REPLACE INTO cashouts (cashout_id, row) VALUES (?, ?)", c.cashout_id, JSON.stringify(c));
}

/** STK-15: Log out closes the database before deleting it. */
export async function closeLedgerStore(): Promise<void> {
  const p = dbp;
  dbp = null;
  if (p) await (await p).closeAsync();
}
