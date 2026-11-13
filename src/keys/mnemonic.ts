// KEY-01: the seed is made on this device, never by a server.
import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { BACKUP_WORD_COUNT } from "../config/numbers.ts";

const STRENGTH_BITS: Record<number, number> = { 12: 128, 24: 256 };

export function newMnemonic(): string {
  const bits = STRENGTH_BITS[BACKUP_WORD_COUNT];
  if (!bits) throw new Error(`unsupported word count ${BACKUP_WORD_COUNT}`);
  return generateMnemonic(wordlist, bits);
}

/** Lower-cases, trims and single-spaces typed words. */
export function normalizeMnemonic(input: string): string {
  return input.trim().toLowerCase().split(/\s+/).join(" ");
}

export function isValidMnemonic(input: string): boolean {
  const words = normalizeMnemonic(input);
  return words.split(" ").length === BACKUP_WORD_COUNT && validateMnemonic(words, wordlist);
}
