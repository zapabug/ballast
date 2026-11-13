// ARC-03: every wallet call goes through this interface. Screens never import a Breez package.
// It grows per milestone: M1 = connect, balances, receive, send; later milestones add stable and LNURL.

export interface ConnectOptions {
  mnemonic: string;
  apiKey: string;
  /** Storage name for the SDK's own data (ARC-08). */
  storageDir: string;
}

export interface Balances {
  sats: number;
  lastSyncedAt?: number;
  syncError?: string;
}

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
}

export type SendTarget =
  | { kind: "bolt11"; bolt11: string; amountSats?: number; description?: string; paymentHash: string; expiresAt: number }
  | { kind: "unsupported"; type: string };

export interface PreparedSend {
  target: SendTarget;
  amountSats: number;
  feeSats: number;
  /** Adapter-private prepared request; screens pass it back to send() untouched. */
  handle: unknown;
}

export type WalletEvent =
  | { kind: "payment"; payment: WalletPayment }
  | { kind: "synced" };

export interface WalletAdapter {
  connect(options: ConnectOptions): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  getBalances(): Promise<Balances>;
  createInvoice(req: { amountSats: number; description: string; expirySecs: number }): Promise<CreatedInvoice>;
  parseTarget(input: string): Promise<SendTarget>;
  prepareSend(target: SendTarget, amountSats?: number): Promise<PreparedSend>;
  send(prepared: PreparedSend): Promise<WalletPayment>;
  listPayments(limit: number): Promise<WalletPayment[]>;
  /** NUM-01: price of 1 BTC in `currency` (e.g. "EUR") from the wallet's rate source. */
  fiatRate(currency: string): Promise<number>;
  onEvent(listener: (event: WalletEvent) => void): Promise<() => Promise<void>>;
}

export class MissingApiKeyError extends Error {
  constructor() {
    super("This build has no Breez API key (EXPO_PUBLIC_BREEZ_API_KEY).");
  }
}

export class NotConnectedError extends Error {
  constructor() {
    super("Wallet is not connected.");
  }
}
