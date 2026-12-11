// KEY-02 (web): the seed is encrypted with a key derived from the merchant's PIN.
// PBKDF2-SHA256 (PIN_KDF_ITERATIONS) → AES-GCM 256. Uses WebCrypto, so it runs in browsers and Node.
import { t } from "../i18n/index.ts";
import { PIN_KDF_ITERATIONS } from "../config/numbers.ts";

export interface SealedSecret {
  v: 1;
  kdf: "pbkdf2-sha256";
  iterations: number;
  salt: string; // base64
  iv: string; // base64
  data: string; // base64 ciphertext
}

const subtle = () => globalThis.crypto.subtle;

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function deriveKey(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await subtle().importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealSecret(secret: string, pin: string, iterations = PIN_KDF_ITERATIONS): Promise<SealedSecret> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const key = await deriveKey(pin, salt, iterations);
  const data = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(secret)));
  return { v: 1, kdf: "pbkdf2-sha256", iterations, salt: toB64(salt), iv: toB64(iv), data: toB64(data) };
}

export class WrongPinError extends Error {
  constructor() {
    super(t().errors.wrongPin);
  }
}

export async function openSecret(sealed: SealedSecret, pin: string): Promise<string> {
  const key = await deriveKey(pin, fromB64(sealed.salt), sealed.iterations);
  try {
    const plain = await subtle().decrypt({ name: "AES-GCM", iv: fromB64(sealed.iv) }, key, fromB64(sealed.data));
    return new TextDecoder().decode(plain);
  } catch {
    throw new WrongPinError();
  }
}

export function isValidPin(pin: string, length: number): boolean {
  return new RegExp(`^\\d{${length}}$`).test(pin);
}
