// Types for `./store`; small per-device settings (web: localStorage, Android: M6).
export declare function readSetting<T>(key: string): Promise<T | null>;
export declare function writeSetting<T>(key: string, value: T): Promise<void>;
