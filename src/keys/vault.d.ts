// Types for `./vault`; Metro picks vault.web.ts or vault.native.ts (M6). ARC-04, KEY-02.
export type WalletStage = "none" | "backup-pending" | "ready";
export declare function readStage(): Promise<WalletStage>;
export declare function setStage(stage: Exclude<WalletStage, "none">): Promise<void>;
export declare function storeSeed(mnemonic: string, pin: string): Promise<void>;
export declare function openSeed(pin: string): Promise<string>;
export declare function forgetWallet(): Promise<void>;
/** KEY-05: true when the browser promised not to evict our storage (always true on native). */
export declare function requestPersistentStorage(): Promise<boolean>;
/** KEY-04: device unlock before showing the words (Android); always true on web, where the PIN is the check. */
export declare function confirmDeviceUnlock(): Promise<boolean>;
