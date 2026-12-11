// Breez SDK (Spark) adapter for Android, on the React Native (uniffi) binding. Same WalletAdapter as
// web (ARC-03); this file maps the binding's tagged unions and bigints to the adapter's types.
import {
  connect as breezConnect,
  defaultConfig,
  BreezSdkInterface,
  ConnectRequest,
  ConversionType,
  FeePolicy,
  BitcoinNetwork,
  InputType,
  InputType_Tags,
  OnchainConfirmationSpeed,
  Network,
  PaymentDetails_Tags,
  PaymentMethod,
  PaymentRequest,
  PaymentStatus,
  PaymentType,
  ReceivePaymentMethod,
  SdkEvent,
  SdkEvent_Tags,
  Seed,
  SendPaymentMethod_Tags,
  SendPaymentOptions,
  ConversionStatus,
  type ConversionEstimate,
  type LnurlPayRequestDetails,
  type Payment,
  type PrepareLnurlPayResponse,
  type PrepareSendPaymentResponse,
} from "@breeztech/breez-sdk-spark-react-native";
import { Directory, Paths } from "expo-file-system";
import {
  MissingApiKeyError,
  NotConnectedError,
  type Balances,
  type ConnectOptions,
  type ConversionQuote,
  type ConversionState,
  type PreparedSend,
  type SendTarget,
  type WalletAdapter,
  type WalletEvent,
  type WalletPayment,
} from "./adapter";
import { maxQuoteSats, scaleTokens, tokensForSats } from "../stack/rules";
import { createLeavesGate, type OptimizationStep } from "./leaves";
import { CONVERSION_QUOTE_TRIES } from "../config/numbers";

const METHOD: Partial<Record<PaymentMethod, WalletPayment["method"]>> = {
  [PaymentMethod.Lightning]: "lightning",
  [PaymentMethod.Spark]: "spark",
  [PaymentMethod.Token]: "token",
};

const CONVERSION: Record<ConversionStatus, ConversionState> = {
  [ConversionStatus.Pending]: "pending",
  [ConversionStatus.Completed]: "completed",
  [ConversionStatus.Failed]: "failed",
  [ConversionStatus.RefundNeeded]: "refundNeeded",
  [ConversionStatus.Refunded]: "refunded",
};
const STATUS: Record<PaymentStatus, WalletPayment["status"]> = {
  [PaymentStatus.Completed]: "completed",
  [PaymentStatus.Pending]: "pending",
  [PaymentStatus.Failed]: "failed",
};
function toWalletPayment(p: Payment): WalletPayment {
  const out: WalletPayment = {
    id: p.id,
    direction: p.paymentType === PaymentType.Send ? "send" : "receive",
    status: STATUS[p.status],
    amountSats: Number(p.amount),
    feesSats: Number(p.fees),
    timestamp: Number(p.timestamp),
    method: METHOD[p.method] ?? "other",
  };
  if (p.conversionDetails) out.conversion = CONVERSION[p.conversionDetails.status];
  const d = p.details;
  if (d?.tag === PaymentDetails_Tags.Lightning) {
    out.paymentHash = d.inner.htlcDetails.paymentHash;
    if (d.inner.description !== undefined) out.description = d.inner.description;
  } else if (d?.tag === PaymentDetails_Tags.Spark && d.inner.htlcDetails) {
    out.paymentHash = d.inner.htlcDetails.paymentHash;
  }
  return out;
}

function toSendTarget(input: InputType, raw: string): SendTarget {
  if (input.tag === InputType_Tags.Bolt11Invoice) {
    const inv = input.inner[0];
    const t: SendTarget = {
      kind: "bolt11",
      bolt11: raw.trim().replace(/^lightning:/i, ""),
      paymentHash: inv.paymentHash,
      expiresAt: Number(inv.timestamp + inv.expiry),
    };
    if (inv.amountMsat !== undefined) t.amountSats = Math.floor(Number(inv.amountMsat) / 1000);
    if (inv.description !== undefined) t.description = inv.description;
    return t;
  }
  if (input.tag === InputType_Tags.LightningAddress) {
    const a = input.inner[0];
    return {
      kind: "lnurl",
      via: "lightning_address",
      display: a.address,
      minSats: Math.ceil(Number(a.payRequest.minSendable) / 1000),
      maxSats: Math.floor(Number(a.payRequest.maxSendable) / 1000),
      handle: a.payRequest,
    };
  }
  if (input.tag === InputType_Tags.LnurlPay) {
    const r = input.inner[0];
    return {
      kind: "lnurl",
      via: "lnurl",
      display: r.address ?? r.domain,
      minSats: Math.ceil(Number(r.minSendable) / 1000),
      maxSats: Math.floor(Number(r.maxSendable) / 1000),
      handle: r,
    };
  }
  return { kind: "unsupported", type: String(input.tag) };
}

function toQuote(e: ConversionEstimate | undefined): ConversionQuote | undefined {
  if (!e || !ConversionType.ToBitcoin.instanceOf(e.options.conversionType)) return undefined;
  return { tokenIn: e.amountIn, satsOut: e.amountOut, fee: e.fee };
}

/** The SDK wants a filesystem path, not a file:// URI. */
function storagePath(name: string): string {
  const dir = new Directory(Paths.document, name);
  if (!dir.exists) dir.create();
  return decodeURIComponent(dir.uri.replace(/^file:\/\//, "")).replace(/\/$/, "");
}

export function createWallet(): WalletAdapter {
  let sdk: BreezSdkInterface | null = null;
  let lnurlDomain: string | undefined;
  let stableTokenId: string | null = null;
  let slippageBps = 0;
  let ownAddress: string | null = null;
  let decimals: number | null = null;
  const leaves = createLeavesGate(); // STK-16

  const need = (): BreezSdkInterface => {
    if (!sdk) throw new NotConnectedError();
    return sdk;
  };
  const token = (): string => {
    if (!stableTokenId) throw new NotConnectedError();
    return stableTokenId;
  };
  /** STK-06: the wallet's own Spark address; a send to it with a conversion stays in the wallet. */
  const sparkAddress = async (): Promise<string> => {
    ownAddress ??= (await need().receivePayment({ paymentMethod: ReceivePaymentMethod.SparkAddress.new() })).paymentRequest;
    return ownAddress;
  };
  const stableDecimals = async (): Promise<number> => {
    if (decimals !== null) return decimals;
    const { tokensMetadata } = await need().getTokensMetadata({ tokenIdentifiers: [token()] });
    const m = tokensMetadata[0];
    if (!m) throw new Error("Breez has no details for the stable token.");
    decimals = m.decimals;
    return decimals;
  };
  const toSats = () => ({
    conversionType: ConversionType.ToBitcoin.new({ fromTokenIdentifier: token() }),
    maxSlippageBps: slippageBps,
    completionTimeoutSecs: undefined,
  });

  return {
    async connect({ mnemonic, apiKey, storageDir, stableTokenId: tokenId, maxSlippageBps }: ConnectOptions) {
      if (!apiKey) throw new MissingApiKeyError();
      if (sdk) return;
      const config = defaultConfig(Network.Mainnet);
      lnurlDomain = config.lnurlDomain;
      config.apiKey = apiKey;
      // STK-01: no stableBalanceConfig. Breez then converts nothing by itself, and a USD balance
      // held from before stays as it is (only turning Breez's Stable off converts it back).
      stableTokenId = tokenId;
      slippageBps = maxSlippageBps;
      sdk = await breezConnect(
        ConnectRequest.create({ config, seed: Seed.Mnemonic.new({ mnemonic, passphrase: undefined }), storageDir: storagePath(storageDir) }),
      );
    },

    async disconnect() {
      if (!sdk) return;
      const s = sdk;
      sdk = null;
      ownAddress = null;
      leaves.reset();
      await s.disconnect();
    },

    isConnected: () => sdk !== null,

    async getBalances() {
      const info = await need().getInfo({ ensureSynced: false });
      const out: Balances = { sats: Number(info.balanceSats) };
      const token = stableTokenId ? info.tokenBalances.get(stableTokenId) : undefined;
      if (token && stableTokenId) {
        out.stable = { tokenIdentifier: stableTokenId, ticker: token.tokenMetadata.ticker, decimals: token.tokenMetadata.decimals, amount: token.balance };
      }
      if (info.lastSyncedAt !== undefined) out.lastSyncedAt = Number(info.lastSyncedAt);
      if (info.lastSyncError) out.syncError = info.lastSyncError.inner.message;
      return out;
    },

    async createInvoice({ amountSats, description, expirySecs }) {
      const s = need();
      const res = await s.receivePayment({
        paymentMethod: ReceivePaymentMethod.Bolt11Invoice.new({
          description,
          amountSats: BigInt(amountSats),
          expirySecs,
          paymentHash: undefined,
          receiverIdentityPublicKey: undefined,
          preimage: undefined,
        }),
      });
      const parsed = await s.parse(res.paymentRequest, undefined);
      if (parsed.tag !== InputType_Tags.Bolt11Invoice) throw new Error(`SDK returned a ${String(parsed.tag)}, not a BOLT11 invoice`);
      const inv = parsed.inner[0];
      return { bolt11: res.paymentRequest, paymentHash: inv.paymentHash, feeSats: Number(res.fee), expiresAt: Number(inv.timestamp + inv.expiry) };
    },

    async parseTarget(input) {
      const raw = input.trim();
      return toSendTarget(await need().parse(raw, undefined), raw);
    },

    async prepareSend(target, amountSats, from = "sats"): Promise<PreparedSend> {
      // CA-04: the recipient gets exactly the amount; the fee is paid on top.
      const feePolicy = FeePolicy.FeesExcluded;
      // STK-09: paying from USD asks the SDK to convert what the payment needs; sats are left alone.
      const conversionOptions = from === "stable" ? toSats() : undefined;
      if (target.kind === "lnurl") {
        if (!amountSats) throw new Error("Enter an amount.");
        if (amountSats < target.minSats || amountSats > target.maxSats) {
          throw new Error(`This address takes ${target.minSats.toLocaleString("en")} to ${target.maxSats.toLocaleString("en")} sats.`);
        }
        const prepared = await need().prepareLnurlPay({
          amount: BigInt(amountSats),
          payRequest: target.handle as LnurlPayRequestDetails,
          comment: undefined,
          validateSuccessActionUrl: undefined,
          tokenIdentifier: undefined,
          conversionOptions,
          feePolicy,
        });
        const out: PreparedSend = {
          target,
          amountSats: Number(prepared.amountSats),
          feeSats: Number(prepared.feeSats),
          paymentHash: prepared.invoiceDetails.paymentHash,
          handle: { kind: "lnurl", prepared },
        };
        const q = toQuote(prepared.conversionEstimate);
        if (q) out.conversion = q;
        return out;
      }
      if (target.kind !== "bolt11") throw new Error(`Can't pay a ${target.type}`);
      if (target.amountSats === undefined && !amountSats) throw new Error("This invoice has no amount; enter one.");
      const prepared = await need().prepareSendPayment({
        paymentRequest: PaymentRequest.Input.new({ input: target.bolt11 }),
        amount: target.amountSats === undefined ? BigInt(amountSats as number) : undefined,
        tokenIdentifier: undefined,
        conversionOptions,
        feePolicy,
      });
      const m = prepared.paymentMethod;
      const feeSats = m.tag === SendPaymentMethod_Tags.Bolt11Invoice ? Number(m.inner.lightningFeeSats) + Number(m.inner.sparkTransferFeeSats ?? 0) : 0;
      const out: PreparedSend = { target, amountSats: Number(prepared.amount), feeSats, paymentHash: target.paymentHash, handle: { kind: "send", prepared } };
      const q = toQuote(prepared.conversionEstimate);
      if (q) out.conversion = q;
      return out;
    },

    async send(prepared) {
      const h = prepared.handle as { kind: "send"; prepared: PrepareSendPaymentResponse } | { kind: "lnurl"; prepared: PrepareLnurlPayResponse };
      if (h.kind === "lnurl") return toWalletPayment((await need().lnurlPay({ prepareResponse: h.prepared, idempotencyKey: undefined })).payment);
      return toWalletPayment((await need().sendPayment({ prepareResponse: h.prepared, options: undefined, idempotencyKey: undefined })).payment);
    },

    async sendOnchain(prepared) {
      const options = SendPaymentOptions.BitcoinAddress.new({ confirmationSpeed: OnchainConfirmationSpeed.Slow });
      const res = await need().sendPayment({ prepareResponse: prepared.handle as PrepareSendPaymentResponse, options, idempotencyKey: undefined });
      return toWalletPayment(res.payment);
    },

    async parseBitcoinAddress(input) {
      const raw = input.trim();
      if (!raw) return null;
      try {
        const p = await need().parse(raw, undefined);
        if (p.tag !== InputType_Tags.BitcoinAddress) return null;
        const d = p.inner[0];
        return d.network === BitcoinNetwork.Bitcoin ? d.address : null;
      } catch {
        return null;
      }
    },

    async prepareOnchainAll(address, amountSats) {
      const prepared = await need().prepareSendPayment({
        paymentRequest: PaymentRequest.Input.new({ input: address }),
        amount: BigInt(amountSats),
        tokenIdentifier: undefined,
        conversionOptions: undefined,
        feePolicy: FeePolicy.FeesIncluded,
      });
      const m = prepared.paymentMethod;
      if (m.tag !== SendPaymentMethod_Tags.BitcoinAddress) throw new Error(`SDK prepared a ${String(m.tag)}, not an on-chain send`);
      const slow = m.inner.feeQuote.speedSlow;
      return { address, amountSats: Number(prepared.amount), feeSats: Number(slow.userFeeSat) + Number(slow.l1BroadcastFeeSat), handle: prepared };
    },

    async lightningAddress() {
      const info = await need().getLightningAddress();
      return info ? { address: info.lightningAddress, username: info.username } : undefined;
    },

    lightningAddressDomain() {
      return lnurlDomain;
    },

    async lightningAddressAvailable(username) {
      return need().checkLightningAddressAvailable({ username });
    },

    async registerLightningAddress(username) {
      const info = await need().registerLightningAddress({ username, description: undefined });
      return { address: info.lightningAddress, username: info.username };
    },

    async listPayments(limit, offset) {
      const res = await need().listPayments({
        typeFilter: undefined,
        statusFilter: undefined,
        assetFilter: undefined,
        paymentDetailsFilter: undefined,
        fromTimestamp: undefined,
        toTimestamp: undefined,
        offset,
        limit,
        sortAscending: undefined,
      });
      return res.payments.map(toWalletPayment);
    },

    async fiatRate(currency) {
      const { rates } = await need().listFiatRates();
      const rate = rates.find((r) => r.coin === currency);
      if (!rate || !(rate.value > 0)) throw new Error(`No ${currency} rate from Breez`);
      return rate.value;
    },

    async conversionMins() {
      const s = need();
      const [to, from] = await Promise.all([
        s.fetchConversionLimits({ conversionType: ConversionType.FromBitcoin.new(), tokenIdentifier: token() }),
        s.fetchConversionLimits({ conversionType: ConversionType.ToBitcoin.new({ fromTokenIdentifier: token() }), tokenIdentifier: undefined }),
      ]);
      return {
        ...(to.minFromAmount !== undefined ? { toStableSats: Number(to.minFromAmount) } : {}),
        ...(from.minFromAmount !== undefined ? { toSatsTokens: from.minFromAmount } : {}),
      };
    },

    stableDecimals,

    async convertToStable(maxSats, usdPerBtc) {
      const s = need();
      const input = await sparkAddress();
      const allowed = maxQuoteSats(maxSats, slippageBps);
      let tokens = tokensForSats(maxSats, usdPerBtc, await stableDecimals(), slippageBps);
      for (let i = 0; i < CONVERSION_QUOTE_TRIES && tokens > 0n; i++) {
        const prepared = await s.prepareSendPayment({
          paymentRequest: PaymentRequest.Input.new({ input }),
          amount: tokens,
          tokenIdentifier: token(),
          conversionOptions: { conversionType: ConversionType.FromBitcoin.new(), maxSlippageBps: slippageBps, completionTimeoutSecs: undefined },
          feePolicy: undefined,
        });
        const est = prepared.conversionEstimate;
        if (!est) throw new Error("Breez gave no conversion quote.");
        const satsIn = Number(est.amountIn); // FromBitcoin: the sats the conversion takes
        if (satsIn <= allowed) {
          await s.sendPayment({ prepareResponse: prepared, options: undefined, idempotencyKey: undefined });
          return { satsIn, tokensOut: est.amountOut };
        }
        tokens = scaleTokens(tokens, satsIn, allowed);
      }
      throw new Error("The conversion quote needs more sats than are above the stack. Trying again later.");
    },

    async convertAllToSats() {
      const s = need();
      const held = (await s.getInfo({ ensureSynced: false })).tokenBalances.get(token())?.balance ?? 0n;
      if (held <= 0n) throw new Error("There is no USD to convert.");
      const prepared = await s.prepareSendPayment({
        paymentRequest: PaymentRequest.Input.new({ input: await sparkAddress() }),
        amount: held,
        tokenIdentifier: token(),
        conversionOptions: toSats(),
        feePolicy: undefined,
      });
      await s.sendPayment({ prepareResponse: prepared, options: undefined, idempotencyKey: undefined });
      return { tokensIn: held, satsOut: Number(prepared.amount) };
    },

    leavesBusy: () => leaves.busy(),
    waitForLeaves: (maxMs) => leaves.wait(maxMs),

    async onEvent(listener: (e: WalletEvent) => void) {
      const s = need();
      const id = await s.addEventListener({
        onEvent: async (e: SdkEvent) => {
          // Dev builds only: when Breez reorganizes leaves (after every payment), to match
          // against "Failed to select leaves" errors in the Metro log.
          if (e.tag === SdkEvent_Tags.AutoOptimization) {
            const o = e.inner.optimizationEvent;
            if (__DEV__) console.log(`[ballast leaves] ${new Date().toISOString().slice(11, 19)} optimization ${o.tag} ${JSON.stringify("inner" in o ? o.inner : {})}`);
            // "Started" → "started": the web SDK's names (STK-16).
            const step = (o.tag.charAt(0).toLowerCase() + o.tag.slice(1)) as OptimizationStep;
            if (leaves.onStep(step)) listener({ kind: "leaves-free" });
          }
          if (__DEV__ && (e.tag === SdkEvent_Tags.PaymentSucceeded || e.tag === SdkEvent_Tags.PaymentPending || e.tag === SdkEvent_Tags.PaymentFailed)) {
            console.log(`[ballast leaves] ${new Date().toISOString().slice(11, 19)} ${e.tag}`);
          }
          if (e.tag === SdkEvent_Tags.Synced) listener({ kind: "synced" });
          else if (e.tag === SdkEvent_Tags.PaymentSucceeded || e.tag === SdkEvent_Tags.PaymentPending || e.tag === SdkEvent_Tags.PaymentFailed) {
            listener({ kind: "payment", payment: toWalletPayment(e.inner.payment) });
          }
        },
      });
      return async () => {
        await s.removeEventListener(id);
      };
    },
  };
}
