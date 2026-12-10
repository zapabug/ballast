// LED-04/05/08: two CSV files, docs/06 columns in order, UTF-8, comma, "." decimals, header row,
// EUR written as 12.34 from cents. Never the seed, keys or full invoices (none are stored).
import { CASHOUT_FIELDS, SALE_FIELDS, type Cashout, type Sale } from "./types.ts";
import { dayOf } from "./time.ts";
import { formatEur } from "../pos/convert.ts";

/** Columns holding EUR cents; LED-05 writes them as EUR. */
const EUR_COLUMNS = new Set(["amount_eur_cents"]);

function cell(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv<T extends object>(rows: T[], fields: readonly (keyof T & string)[]): string {
  const lines = [fields.join(",")];
  for (const r of rows) {
    lines.push(fields.map((f) => (EUR_COLUMNS.has(f) ? formatEur(r[f] as number) : cell(r[f]))).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

export function inRange(iso: string, from: string, to: string): boolean {
  const d = dayOf(iso);
  return d >= from && d <= to;
}

export function salesCsv(sales: Sale[], from: string, to: string): { name: string; text: string } {
  const rows = sales.filter((s) => inRange(s.created_at, from, to)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  // Only docs/06 columns: strip anything else a stored row carries (e.g. expires_at).
  const clean = rows.map((r) => Object.fromEntries(SALE_FIELDS.map((f) => [f, r[f]])) as unknown as Sale);
  return { name: `sales-${from}-${to}.csv`, text: toCsv(clean, SALE_FIELDS) };
}

export function cashoutsCsv(cashouts: Cashout[], from: string, to: string): { name: string; text: string } {
  const rows = cashouts.filter((c) => inRange(c.created_at, from, to)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return { name: `cashouts-${from}-${to}.csv`, text: toCsv(rows, CASHOUT_FIELDS) };
}

/** LED-04 default range: the current month, as YYYY-MM-DD days. */
export function currentMonthRange(todayIso: string): { from: string; to: string } {
  const [y, m] = todayIso.slice(0, 7).split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

/** DES-18: last calendar month's first and last day, for the Last month export. */
export function lastMonthRange(todayIso: string): { from: string; to: string } {
  const [y, m] = todayIso.slice(0, 7).split("-").map(Number) as [number, number];
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return currentMonthRange(`${py}-${String(pm).padStart(2, "0")}-01`);
}

/** STK-15: every date in the ledger, from the oldest record to today ("YYYY-MM-DD"). */
export function fullRange(records: { created_at: string }[], todayIso: string): { from: string; to: string } {
  const today = todayIso.slice(0, 10);
  const oldest = records.reduce((m, r) => (r.created_at.slice(0, 10) < m ? r.created_at.slice(0, 10) : m), today);
  return { from: oldest, to: today };
}
