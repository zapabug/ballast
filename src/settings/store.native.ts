// Per-device settings on Android, in SQLite.
import * as SQLite from "expo-sqlite";

let dbp: Promise<SQLite.SQLiteDatabase> | null = null;

function db(): Promise<SQLite.SQLiteDatabase> {
  dbp ??= (async () => {
    const d = await SQLite.openDatabaseAsync("ballast-settings.db");
    await d.execAsync("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);");
    return d;
  })();
  return dbp;
}

export async function readSetting<T>(key: string): Promise<T | null> {
  const row = await (await db()).getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", key);
  return row ? (JSON.parse(row.value) as T) : null;
}

export async function writeSetting<T>(key: string, value: T): Promise<void> {
  await (await db()).runAsync("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", key, JSON.stringify(value));
}

/** STK-15: Log out closes the database before deleting it. */
export async function closeSettingsStore(): Promise<void> {
  const p = dbp;
  dbp = null;
  if (p) await (await p).closeAsync();
}
