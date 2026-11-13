// Copies the Breez SDK web WASM into public/ so the Expo web build serves it as a static file
// (Metro can't resolve `new URL(..., import.meta.url)` assets). See docs/01 ARC-02.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/@breeztech/breez-sdk-spark/web/breez_sdk_spark_wasm_bg.wasm");
const dest = join(root, "public/breez_sdk_spark_wasm_bg.wasm");

if (!existsSync(src)) {
  console.log("copy-breez-wasm: Breez SDK not installed yet, skipping");
} else {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log("copy-breez-wasm: copied to public/");
}
