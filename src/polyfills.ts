// Hermes (Android) has no Web Crypto. @scure/bip39 (through @noble/hashes) and the KEY-03
// backup check call crypto.getRandomValues, so it comes from expo-crypto, which reads the OS's
// secure random source. Browsers already have it, and there this does nothing.
import { getRandomValues } from "expo-crypto";

const g = globalThis as { crypto?: { getRandomValues?: unknown } };
if (typeof g.crypto?.getRandomValues !== "function") {
  g.crypto = Object.assign(g.crypto ?? {}, { getRandomValues });
}
