// Breez SDK (Spark) adapter for Android, on the React Native (uniffi) binding. Same WalletAdapter as
// web (ARC-03); this file maps the binding's tagged unions and bigints to the adapter's types.
import {
  connect as breezConnect,
  defaultConfig,
  BreezSdkInterface,
  ConnectRequest,
  ConversionType,
  FeePolicy,
  InputType,
  InputType_Tags,
  Network,
  PaymentDetails_Tags,
  PaymentRequest,
  PaymentStatus,
  PaymentType,
  ReceivePaymentMethod,
  SdkEvent,
  SdkEvent_Tags,
  Seed,
  SendPaymentMethod_Tags,
  StableBalanceActiveLabel,
  StableBalanceConversionKind,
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
const KIND: Record<StableBalanceConversionKind, "perReceive" | "autoConvert" | "deactivation"> = {
  [StableBalanceConversionKind.PerReceive]: "perReceive",
  [StableBalanceConversionKind.AutoConvert]: "autoConvert",
  [StableBalanceConversionKind.Deactivation]: "deactivation",
};

function toWalletPayment(p: Payment): WalletPayment {
  const out: WalletPayment = {
    id: p.id,
    direction: p.paymentType === PaymentType.Send ? "send" : "receive",
    status: STATUS[p.status],
    amountSats: Number(p.amount),
    feesSats: Number(p.fees),
    timestamp: Number(p.timestamp),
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

  const need = (): BreezSdkInterface => {
    if (!sdk) throw new NotConnectedError();
    return sdk;
  };

  return {
    async connect({ mnemonic, apiKey, storageDir, stable }: ConnectOptions) {
      if (!apiKey) throw new MissingApiKeyError();
      if (sdk) return;
      const config = defaultConfig(Network.Mainnet);
      lnurlDomain = config.lnurlDomain;
      config.apiKey = apiKey;
      if (stable) {
        stableTokenId = stable.tokenIdentifier;
        config.stableBalanceConfig = {
          tokens: [{ label: stable.sdkLabel, tokenIdentifier: stable.tokenIdentifier }],
          defaultActiveLabel: stable.activeByDefault ? stable.sdkLabel : undefined,
          thresholdSats: stable.thresholdSats !== undefined ? BigInt(stable.thresholdSats) : undefined,
          maxSlippageBps: stable.maxSlippageBps,
        };
      }
      sdk = await breezConnect(
        ConnectRequest.create({ config, seed: Seed.Mnemonic.new({ mnemonic, passphrase: undefined }), storageDir: storagePath(storageDir) }),
      );
    },

    async disconnect() {
      if (!sdk) return;
      const s = sdk;
      sdk = null;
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

    async prepareSend(target, amountSats): Promise<PreparedSend> {
      // CA-04: the recipient gets exactly the amount; the fee is paid on top.
      const feePolicy = FeePolicy.FeesExcluded;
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
          conversionOptions: undefined,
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
        conversionOptions: undefined,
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

    async stableMinSats(tokenIdentifier) {
      const limits = await need().fetchConversionLimits({ conversionType: ConversionType.FromBitcoin.new(), tokenIdentifier });
      return limits.minFromAmount === undefined ? undefined : Number(limits.minFromAmount);
    },

    async stableActive() {
      return (await need().getUserSettings()).stableBalanceActiveLabel !== undefined;
    },

    async setStableActive(active, sdkLabel) {
      await need().updateUserSettings({
        sparkPrivateModeEnabled: undefined,
        stableBalanceActiveLabel: active ? StableBalanceActiveLabel.Set.new({ label: sdkLabel }) : StableBalanceActiveLabel.Unset.new(),
        sparkMasterIdentityPublicKey: undefined,
      });
    },

    async onEvent(listener: (e: WalletEvent) => void) {
      const s = need();
      const id = await s.addEventListener({
        onEvent: async (e: SdkEvent) => {
          if (e.tag === SdkEvent_Tags.Synced) listener({ kind: "synced" });
          else if (e.tag === SdkEvent_Tags.StableBalanceConversionFailed) {
            const ev: WalletEvent = { kind: "stableConversionFailed", conversion: KIND[e.inner.conversion], error: e.inner.error };
            if (e.inner.retryInSecs !== undefined) ev.retryInSecs = Number(e.inner.retryInSecs);
            listener(ev);
          } else if (e.tag === SdkEvent_Tags.PaymentSucceeded || e.tag === SdkEvent_Tags.PaymentPending || e.tag === SdkEvent_Tags.PaymentFailed) {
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
