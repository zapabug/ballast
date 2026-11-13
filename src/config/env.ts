// Build-time settings (ARC-09). The Breez API key is not a user secret; it ships in the bundle.
export const BREEZ_API_KEY = process.env.EXPO_PUBLIC_BREEZ_API_KEY ?? "";
/** ARC-08: the SDK's own storage name. */
export const BREEZ_STORAGE_DIR = "bacon-wallet";
