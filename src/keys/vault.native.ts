// KEY-02 (Android): the seed lives in Android Keystore-backed secure storage (expo-secure-store).
// The PIN locks the admin screens (PIN-03); it is checked against a salted hash kept beside the seed.
import { t } from "@/i18n";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";

type WalletStage = "none" | "backup-pending" | "ready";

const SEED_KEY = "ballast.seed";
const PIN_KEY = "ballast.pin";
const STAGE_KEY = "ballast.stage";
const OPTS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** PIN-08 is web-only: an Android vault is never PIN-sealed, so this is never thrown. */
export class NeedsPinError extends Error {}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function pinHash(salt: string, pin: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function readStage(): Promise<WalletStage> {
  if (!(await SecureStore.getItemAsync(SEED_KEY, OPTS))) return "none";
  return (await SecureStore.getItemAsync(STAGE_KEY, OPTS)) === "ready" ? "ready" : "backup-pending";
}

export async function setStage(stage: Exclude<WalletStage, "none">): Promise<void> {
  await SecureStore.setItemAsync(STAGE_KEY, stage, OPTS);
}

export async function storeSeed(mnemonic: string, pin: string): Promise<void> {
  const salt = hex(Crypto.getRandomBytes(16));
  await SecureStore.setItemAsync(PIN_KEY, `${salt}:${await pinHash(salt, pin)}`, OPTS);
  await SecureStore.setItemAsync(SEED_KEY, mnemonic, OPTS);
}

/** PIN-01: the seed opens with no PIN; the Keystore still requires the device to be unlocked. */
export async function openSeed(): Promise<string> {
  const seed = await SecureStore.getItemAsync(SEED_KEY, OPTS);
  if (!seed) throw new Error(t().errors.noWallet);
  return seed;
}

/** PIN-03/PIN-04: the admin gate's check against the salted hash. */
export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await SecureStore.getItemAsync(PIN_KEY, OPTS);
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  return (await pinHash(salt, pin)) === hash;
}

export async function forgetWallet(): Promise<void> {
  await SecureStore.deleteItemAsync(SEED_KEY, OPTS);
  await SecureStore.deleteItemAsync(PIN_KEY, OPTS);
  await SecureStore.deleteItemAsync(STAGE_KEY, OPTS);
}

export async function requestPersistentStorage(): Promise<boolean> {
  return true; // app storage on Android isn't evicted like browser storage (KEY-05 is web-only)
}

/** KEY-04: showing the words needs the device unlock (fingerprint, face or screen lock). */
export async function confirmDeviceUnlock(): Promise<boolean> {
  // No biometrics and no screen lock on this phone: the PIN is the only check left.
  if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return true;
  const res = await LocalAuthentication.authenticateAsync({ promptMessage: t().settings.showWords, disableDeviceFallback: false });
  return res.success;
}
