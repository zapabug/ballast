// KEY-02 (web): the seed lives only in this browser, sealed with the merchant's PIN.
import { openSecret, sealSecret, type SealedSecret } from "./vaultCrypto.ts";

type WalletStage = "none" | "backup-pending" | "ready";

const VAULT_KEY = "ballast:vault";
const STAGE_KEY = "ballast:stage";

export async function readStage(): Promise<WalletStage> {
  if (!localStorage.getItem(VAULT_KEY)) return "none";
  return localStorage.getItem(STAGE_KEY) === "ready" ? "ready" : "backup-pending";
}

export async function setStage(stage: Exclude<WalletStage, "none">): Promise<void> {
  localStorage.setItem(STAGE_KEY, stage);
}

export async function storeSeed(mnemonic: string, pin: string): Promise<void> {
  const sealed = await sealSecret(mnemonic, pin);
  localStorage.setItem(VAULT_KEY, JSON.stringify(sealed));
}

export async function openSeed(pin: string): Promise<string> {
  const raw = localStorage.getItem(VAULT_KEY);
  if (!raw) throw new Error("No wallet on this device.");
  return openSecret(JSON.parse(raw) as SealedSecret, pin);
}

export async function forgetWallet(): Promise<void> {
  localStorage.removeItem(VAULT_KEY);
  localStorage.removeItem(STAGE_KEY);
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

/** KEY-04 on web: the PIN is the check (there is no device unlock to ask for). */
export async function confirmDeviceUnlock(): Promise<boolean> {
  return true;
}
