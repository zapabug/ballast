// Loads the Breez SDK WASM in the browser. Does what the package's web/index.js does, but
// fetches the .wasm from public/ (copied by scripts/copy-breez-wasm.mjs). docs/01 ARC-02.
import wasmInit, * as glue from "breez-sdk-web/glue";

export type BreezWeb = typeof glue;

const WASM_PATH = "/breez_sdk_spark_wasm_bg.wasm";
let loading: Promise<BreezWeb> | null = null;

export function loadBreez(): Promise<BreezWeb> {
  loading ??= (async () => {
    const g = globalThis as Record<string, unknown>;
    const { createDefaultStorage } = await import("breez-sdk-web/storage");
    g.createDefaultStorage = createDefaultStorage;
    const { createWebTreeStore } = await import("breez-sdk-web/tree-store");
    g.createDefaultTreeStore = (dbName: string, logger: unknown) => createWebTreeStore(`${dbName}-tree`, logger);
    await wasmInit({ module_or_path: WASM_PATH });
    return glue;
  })();
  return loading;
}
