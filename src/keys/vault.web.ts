// KEY-02 (web) + PIN-05: the seed lives only in this browser, sealed with a device key kept
// beside it; the PIN is a sealed verifier for the admin gate (PIN-03), not a lock on opening.
import { openSecret, sealSecret, type SealedSecret } from "./vaultCrypto.ts";
import { t } from "../i18n/index.ts";

type WalletStage = "none" | "backup-pending" | "ready";

const VAULT_KEY = "ballast:vault";
const STAGE_KEY = "ballast:stage";
const DEVICE_KEY = "ballast:deviceKey";
const PIN_CHECK_KEY = "ballast:pinCheck";
const PIN_OK = "ballast-pin-ok";

/** PIN-08: a vault sealed with the PIN before this change; openSeed(pin) migrates it. */
export class NeedsPinError extends Error {
  constructor() {
    super(t().errors.needsPinOnce);
  }
}

function randomHex(bytes: number): string {
  const buf = globalThis.crypto.getRandomValues(new Uint8Array(bytes));
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function readStage(): Promise<WalletStage> {
  if (!localStorage.getItem(VAULT_KEY)) return "none";
  return localStorage.getItem(STAGE_KEY) === "ready" ? "ready" : "backup-pending";
}

export async function setStage(stage: Exclude<WalletStage, "none">): Promise<void> {
  localStorage.setItem(STAGE_KEY, stage);
}

export async function storeSeed(mnemonic: string, pin: string): Promise<void> {
  const deviceKey = randomHex(32);
  localStorage.setItem(DEVICE_KEY, deviceKey);
  localStorage.setItem(VAULT_KEY, JSON.stringify(await sealSecret(mnemonic, deviceKey)));
  localStorage.setItem(PIN_CHECK_KEY, JSON.stringify(await sealSecret(PIN_OK, pin)));
}

export async function openSeed(pin?: string): Promise<string> {
  const raw = localStorage.getItem(VAULT_KEY);
  if (!raw) throw new Error(t().errors.noWallet);
  const sealed = JSON.parse(raw) as SealedSecret;
  const deviceKey = localStorage.getItem(DEVICE_KEY);
  if (deviceKey) return openSecret(sealed, deviceKey);
  if (!pin) throw new NeedsPinError();
  // PIN-08: re-seal an old PIN-sealed vault with a device key and keep a PIN verifier.
  const words = await openSecret(sealed, pin);
  const key = randomHex(32);
  localStorage.setItem(DEVICE_KEY, key);
  localStorage.setItem(VAULT_KEY, JSON.stringify(await sealSecret(words, key)));
  localStorage.setItem(PIN_CHECK_KEY, JSON.stringify(await sealSecret(PIN_OK, pin)));
  return words;
}

export async function verifyPin(pin: string): Promise<boolean> {
  const raw = localStorage.getItem(PIN_CHECK_KEY);
  if (!raw) return false;
  try {
    return (await openSecret(JSON.parse(raw) as SealedSecret, pin)) === PIN_OK;
  } catch {
    return false;
  }
}

export async function forgetWallet(): Promise<void> {
  localStorage.removeItem(VAULT_KEY);
  localStorage.removeItem(STAGE_KEY);
  localStorage.removeItem(DEVICE_KEY);
  localStorage.removeItem(PIN_CHECK_KEY);
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

/** KEY-04 on web: the gate already checked the PIN (there is no device unlock to ask for). */
export async function confirmDeviceUnlock(): Promise<boolean> {
  return true;
}
