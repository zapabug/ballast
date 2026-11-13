// Metro aliases from metro.config.js; these are the same files as @breeztech/breez-sdk-spark/web.
declare module "breez-sdk-web/glue" {
  export * from "@breeztech/breez-sdk-spark/web";
  export default function init(options?: { module_or_path: string }): Promise<unknown>;
}
declare module "breez-sdk-web/storage" {
  export function createDefaultStorage(dbName: string, logger?: unknown): Promise<unknown>;
}
declare module "breez-sdk-web/tree-store" {
  export function createWebTreeStore(dbName: string, logger?: unknown): Promise<unknown>;
}
