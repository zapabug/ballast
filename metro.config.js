const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Breez SDK web files that its package `exports` map hides. We load them directly so the
// WASM can be fetched from public/ instead of `new URL(..., import.meta.url)` (docs/01 ARC-02).
const breezWeb = path.join(__dirname, "node_modules/@breeztech/breez-sdk-spark/web");
const aliases = {
  "breez-sdk-web/glue": path.join(breezWeb, "breez_sdk_spark_wasm.js"),
  "breez-sdk-web/storage": path.join(breezWeb, "storage/index.js"),
  "breez-sdk-web/tree-store": path.join(breezWeb, "tree-store/index.js"),
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (aliases[moduleName]) {
    return { type: "sourceFile", filePath: aliases[moduleName] };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
