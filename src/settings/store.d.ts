// Types for `./store`; small per-device settings (web: localStorage, Android: M6).
export declare function readSetting<T>(key: string): Promise<T | null>;
export declare function writeSetting<T>(key: string, value: T): Promise<void>;
/** STK-15: closes the settings database before Log out deletes it. */
export declare function closeSettingsStore(): Promise<void>;
