// STK-15 on Android: the seed and PIN go first (forgetWallet), then the ledger and settings
// databases and Breez's wallet folder. The caller has disconnected the SDK and remounts the app.
import * as SQLite from "expo-sqlite";
import { Directory, Paths } from "expo-file-system";
import { forgetWallet } from "./vault";
import { closeLedgerStore } from "@/ledger/store";
import { closeSettingsStore } from "@/settings/store";
import { BREEZ_STORAGE_DIR } from "@/config/env";

export async function wipeDevice(): Promise<void> {
  await forgetWallet();
  await closeLedgerStore();
  await SQLite.deleteDatabaseAsync("ballast-ledger.db");
  await closeSettingsStore();
  await SQLite.deleteDatabaseAsync("ballast-settings.db");
  const dir = new Directory(Paths.document, BREEZ_STORAGE_DIR);
  if (dir.exists) dir.delete();
}

export async function finishWipe(): Promise<void> {}
