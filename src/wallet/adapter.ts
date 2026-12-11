// ARC-03: every wallet call goes through this interface. Screens never import a Breez package.
// It grows per milestone: M1 = connect, balances, receive, send; later milestones add stable and LNURL.

export interface ConnectOptions {
  mnemonic: string;
  apiKey: string;
  /** Storage name for the SDK's own data (ARC-08). */
  storageDir: string;
  /**
   * STB-06: the stable token. STK-01: the SDK is started with no Stable Balance config, so it
   * never converts by itself; Ballast converts (convertToStable / convertAllToSats).
   */
  stableTokenId: string;
  /** NUM-10: slippage for every conversion Ballast asks for. */
  maxSlippageBps: number;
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
  /** STK-04: only Lightning receives are sorted into the stack. */
  method: "lightning" | "spark" | "token" | "other";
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

/** feat-auto-withdraw AW-03: an on-chain send of all the sats, ready to go. */
export interface PreparedOnchain {
  address: string;
  /** What leaves the wallet; the address gets this less `feeSats` ("fees included"). */
  amountSats: number;
  /** The slow speed's fee. */
  feeSats: number;
  /** Adapter-private prepared request. */
  handle: unknown;
}

/** JW-01: the wallet's Lightning address, hosted on Breez's LNURL server (JW-04). Public, not a secret. */
export interface LightningAddress {
  address: string;
  username: string;
}

/** "leaves-free": Breez finished reorganizing the wallet's leaves (STK-16). */
export type WalletEvent = { kind: "payment"; payment: WalletPayment } | { kind: "synced" } | { kind: "leaves-free" };

/** STK-09/STK-11: which balance a payment is paid from. "stable" asks the SDK to convert the USD it needs. */
export type PaySource = "sats" | "stable";

/** STK-06: the SDK's conversion minimums. */
export interface ConversionMins {
  /** Smallest sats amount that can be converted to the stable token. */
  toStableSats?: number;
  /** Smallest stable token amount (base units) that can be converted to sats. */
  toSatsTokens?: bigint;
}

export interface WalletAdapter {
  connect(options: ConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  getBalances(): Promise<Balances>;
  createInvoice(req: { amountSats: number; description: string; expirySecs: number }): Promise<CreatedInvoice>;
  parseTarget(input: string): Promise<SendTarget>;
  /**
   * CSH-04: the SDK's prepare step. Fees are always on top of the amount (CA-04: "All" keeps NUM-16 back to pay them).
   * `from` "stable" (STK-09) pays from the USD balance: the SDK converts what the payment needs.
   */
  prepareSend(target: SendTarget, amountSats?: number, from?: PaySource): Promise<PreparedSend>;
  send(prepared: PreparedSend): Promise<WalletPayment>;
  /** AW-01: the input as a bitcoin address on the main network, or null if it is anything else. */
  parseBitcoinAddress(input: string): Promise<string | null>;
  /** AW-03: all of `amountSats` to `address` on-chain, the fee taken out of it ("fees included"). */
  prepareOnchainAll(address: string, amountSats: number): Promise<PreparedOnchain>;
  /** AW-03: sends it at the slow, cheapest speed (zapa). */
  sendOnchain(prepared: PreparedOnchain): Promise<WalletPayment>;
  /** Newest first. */
  listPayments(limit: number, offset?: number): Promise<WalletPayment[]>;
  /** NUM-01: price of 1 BTC in `currency` (e.g. "EUR") from the wallet's rate source. */
  fiatRate(currency: string): Promise<number>;
  /** STK-06: the SDK's minimums for converting either way. */
  conversionMins(): Promise<ConversionMins>;
  /** The stable token's decimals (from its metadata, cached). */
  stableDecimals(): Promise<number>;
  /**
   * STK-06: converts sats to the stable token inside the wallet (a self-transfer). Reads the
   * SDK's quote first and never spends more than `maxSats` less the slippage.
   */
  convertToStable(maxSats: number, usdPerBtc: number): Promise<{ satsIn: number; tokensOut: bigint }>;
  /** STK-10/STK-13: converts the whole stable balance to sats inside the wallet. */
  convertAllToSats(): Promise<{ tokensIn: bigint; satsOut: number }>;
  /** STK-16: Breez is reorganizing the wallet's leaves (it does after every payment). */
  leavesBusy(): boolean;
  /** STK-16: resolves when Breez is done reorganizing, or after maxMs. */
  waitForLeaves(maxMs: number): Promise<void>;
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
