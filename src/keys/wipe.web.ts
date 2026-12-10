// STK-15 on web: the seed and PIN go first (forgetWallet), then every "ballast:" key. The
// databases (the ledger and Breez's wallet data) are deleted after a reload, before anything
// opens them again, because a database with an open connection can't be deleted.
import { forgetWallet } from "./vault";

const PREFIX = "ballast:";
const WIPE_PENDING = "ballast-wipe-pending";

export async function wipeDevice(): Promise<void> {
  await forgetWallet();
  for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  localStorage.setItem(WIPE_PENDING, "1");
  window.location.replace("/");
  await new Promise<never>(() => {}); // the page is reloading
}

function deleteDb(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

export async function finishWipe(): Promise<void> {
  if (!localStorage.getItem(WIPE_PENDING)) return;
  // This origin is Ballast's own: every database on it is the ledger or Breez's wallet data.
  const dbs = typeof indexedDB.databases === "function" ? await indexedDB.databases() : [{ name: "ballast-ledger" }];
  await Promise.all(dbs.map((d) => (d.name ? deleteDb(d.name) : Promise.resolve())));
  localStorage.removeItem(WIPE_PENDING);
}
