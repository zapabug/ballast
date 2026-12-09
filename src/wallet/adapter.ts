// ARC-03: every wallet call goes through this interface. Screens never import a Breez package.
// It grows per milestone: M1 = connect, balances, receive, send; later milestones add stable and LNURL.

export interface StableConfig {
  tokenIdentifier: string;
  /** The SDK's key for the token. */
  sdkLabel: string;
  /** STB-01: active for a new wallet; the merchant's later choice (setStableActive) overrides it. */
  activeByDefault: boolean;
  thresholdSats?: number;
  maxSlippageBps: number;
}

export interface ConnectOptions {
  mnemonic: string;
  apiKey: string;
  /** Storage name for the SDK's own data (ARC-08). */
  storageDir: string;
  stable?: StableConfig;
}

export interface TokenHolding {
  tokenIdentifier: string;
  ticker: string;
  decimals: number;
  amount: bigint;
}

export interface Balances {
  sats: number;
  /** The configured stable token, if the wallet holds any. */
  stable?: TokenHolding;
  lastSyncedAt?: number;
  syncError?: string;
}

/** STB-05: the SDK's conversion statuses. */
export type ConversionState = "pending" | "completed" | "failed" | "refundNeeded" | "refunded";

export interface CreatedInvoice {
  bolt11: string;
  paymentHash: string;
  feeSats: number;
  /** Unix seconds, read from the invoice. */
  expiresAt: number;
}

export interface WalletPayment {
  id: string;
  direction: "send" | "receive";
  status: "completed" | "pending" | "failed";
  amountSats: number;
  feesSats: number;
  /** Unix seconds. */
  timestamp: number;
  paymentHash?: string;
  description?: string;
  /** Set when this payment involved a stable conversion. */
  conversion?: ConversionState;
}

export type SendTarget =
  | { kind: "bolt11"; bolt11: string; amountSats?: number; description?: string; paymentHash: string; expiresAt: number }
  | {
      kind: "lnurl";
      /** CSH-01: a Lightning address (name@domain) or a bare LNURL-pay. */
      via: "lightning_address" | "lnurl";
      /** The address, or the LNURL's domain when there is no address. */
      display: string;
      minSats: number;
      maxSats: number;
      /** Adapter-private pay request. */
      handle: unknown;
    }
  | { kind: "unsupported"; type: string };

/** CSH-03: what the SDK will convert from the stable balance to make this payment. */
export interface ConversionQuote {
  /** Token base units taken from the stable balance. */
  tokenIn: bigint;
  /** Sats the conversion yields. */
  satsOut: bigint;
  /** Conversion fee, in the token's base units. */
  fee: bigint;
}

export interface PreparedSend {
  target: SendTarget;
  amountSats: number;
  feeSats: number;
  paymentHash: string;
  conversion?: ConversionQuote;
  /** Adapter-private prepared request; screens pass it back to send() untouched. */
  handle: unknown;
}

/** JW-01: the wallet's Lightning address, hosted on Breez's LNURL server (JW-04). Public, not a secret. */
export interface LightningAddress {
  address: string;
  username: string;
}

export type WalletEvent =
  | { kind: "payment"; payment: WalletPayment }
  | { kind: "synced" }
  | { kind: "stableConversionFailed"; conversion: "perReceive" | "autoConvert" | "deactivation"; error: string; retryInSecs?: number };

export interface WalletAdapter {
  connect(options: ConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  getBalances(): Promise<Balances>;
  createInvoice(req: { amountSats: number; description: string; expirySecs: number }): Promise<CreatedInvoice>;
  parseTarget(input: string): Promise<SendTarget>;
  /** CSH-04: the SDK's prepare step. Fees are always on top of the amount (CA-04: "All" keeps NUM-16 back to pay them). */
  prepareSend(target: SendTarget, amountSats?: number): Promise<PreparedSend>;
  send(prepared: PreparedSend): Promise<WalletPayment>;
  /** Newest first. */
  listPayments(limit: number, offset?: number): Promise<WalletPayment[]>;
  /** NUM-01: price of 1 BTC in `currency` (e.g. "EUR") from the wallet's rate source. */
  fiatRate(currency: string): Promise<number>;
  /** STB-02: the conversion protocol's minimum, in sats, for converting to the token. */
  stableMinSats(tokenIdentifier: string): Promise<number | undefined>;
  /** STB-03: whether Stable Balance is active now (SDK user setting). */
  stableActive(): Promise<boolean>;
  /** STB-03: turn it on or off; off converts the token balance back to sats (SDK). */
  setStableActive(active: boolean, sdkLabel: string): Promise<void>;
  /** JW-01: the Lightning address registered for this wallet, if any. Asks Breez's LNURL server (JW-03: only after the merchant opted in). */
  lightningAddress(): Promise<LightningAddress | undefined>;
  /** JW-03: the domain an address gets (the SDK's LNURL domain), known once connected. */
  lightningAddressDomain(): string | undefined;
  /** JW-03: whether `username` is still free on Breez's LNURL server. */
  lightningAddressAvailable(username: string): Promise<boolean>;
  /** JW-01: register `username` as this wallet's Lightning address. */
  registerLightningAddress(username: string): Promise<LightningAddress>;
  onEvent(listener: (event: WalletEvent) => void): Promise<() => Promise<void>>;
}

export class MissingApiKeyError extends Error {
  constructor() {
    super("This wallet has no Breez API key yet. Add one in Settings."); // FR-08
  }
}

export class NotConnectedError extends Error {
  constructor() {
    super("Wallet is not connected.");
  }
}
