// KEY-03: the backup check asks for randomly chosen word positions.
import { BACKUP_CHECK_WORDS } from "../config/numbers.ts";

/** Picks distinct 0-based positions using crypto randomness, sorted ascending. */
export function pickCheckPositions(wordCount: number, count = BACKUP_CHECK_WORDS): number[] {
  if (count > wordCount) throw new Error("more checks than words");
  const picked = new Set<number>();
  const buf = new Uint32Array(1);
  while (picked.size < count) {
    globalThis.crypto.getRandomValues(buf);
    picked.add((buf[0] as number) % wordCount);
  }
  return [...picked].sort((a, b) => a - b);
}

/** True when every asked position matches the mnemonic word (case and spaces ignored). */
export function checkBackupAnswers(mnemonic: string, answers: Record<number, string>): boolean {
  const words = mnemonic.trim().split(/\s+/);
  const positions = Object.keys(answers).map(Number);
  if (positions.length === 0) return false;
  return positions.every((p) => (answers[p] ?? "").trim().toLowerCase() === words[p]);
}
