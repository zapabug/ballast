// Types for `./vault`; Metro picks vault.web.ts or vault.native.ts (M6). ARC-04, KEY-02, PIN-01.
export type WalletStage = "none" | "backup-pending" | "ready";
export declare function readStage(): Promise<WalletStage>;
export declare function setStage(stage: Exclude<WalletStage, "none">): Promise<void>;
export declare function storeSeed(mnemonic: string, pin: string): Promise<void>;
/**
 * PIN-01: opens the seed with no PIN, so the app can start straight into the POS.
 * PIN-08: a web vault sealed before this change throws NeedsPinError once; pass the PIN
 * to openSeed(pin) to migrate it, then it never asks again.
 */
export declare function openSeed(pin?: string): Promise<string>;
/** PIN-03/PIN-04: the admin gate's check (a wrong PIN is a false, not a throw). */
export declare function verifyPin(pin: string): Promise<boolean>;
export declare class NeedsPinError extends Error {}
export declare function forgetWallet(): Promise<void>;
/** KEY-05: true when the browser promised not to evict our storage (always true on native). */
export declare function requestPersistentStorage(): Promise<boolean>;
/** KEY-04: device unlock before showing the words (Android); always true on web, where the gate is the check. */
export declare function confirmDeviceUnlock(): Promise<boolean>;
