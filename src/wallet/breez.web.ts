// Breez SDK (Spark) adapter for the web build, on the WASM package (docs/01).
import type { BreezSdk, LnurlPayRequestDetails, PrepareLnurlPayResponse, PrepareSendPaymentResponse } from "@breeztech/breez-sdk-spark/web";
import { loadBreez } from "./breez-loader.web";
import {
  MissingApiKeyError,
  NotConnectedError,
  type Balances,
  type ConnectOptions,
  type PreparedSend,
  type SendTarget,
  type WalletAdapter,
  type WalletEvent,
} from "./adapter.ts";
import { toConversionQuote, toSendTarget, toWalletPayment } from "./breezMap.ts";

export function createWallet(): WalletAdapter {
  let sdk: BreezSdk | null = null;
  let lnurlDomain: string | undefined;
  let stableTokenId: string | null = null;

  const need = (): BreezSdk => {
    if (!sdk) throw new NotConnectedError();
    return sdk;
  };

  return {
    async connect({ mnemonic, apiKey, storageDir, stable }: ConnectOptions) {
      if (!apiKey) throw new MissingApiKeyError();
      if (sdk) return;
      const breez = await loadBreez();
      const config = breez.defaultConfig("mainnet");
      lnurlDomain = config.lnurlDomain;
      config.apiKey = apiKey;
      if (stable) {
        stableTokenId = stable.tokenIdentifier;
        config.stableBalanceConfig = {
          tokens: [{ label: stable.sdkLabel, tokenIdentifier: stable.tokenIdentifier }],
          maxSlippageBps: stable.maxSlippageBps,
          ...(stable.activeByDefault ? { defaultActiveLabel: stable.sdkLabel } : {}),
          ...(stable.thresholdSats !== undefined ? { thresholdSats: stable.thresholdSats } : {}),
        };
      }
      sdk = await breez.connect({ config, seed: { type: "mnemonic", mnemonic }, storageDir });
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
      const out: Balances = { sats: info.balanceSats };
      const token = stableTokenId ? info.tokenBalances.get(stableTokenId) : undefined;
      if (token && stableTokenId) {
        out.stable = {
          tokenIdentifier: stableTokenId,
          ticker: token.tokenMetadata.ticker,
          decimals: token.tokenMetadata.decimals,
          amount: token.balance,
        };
      }
      if (info.lastSyncedAt !== undefined) out.lastSyncedAt = info.lastSyncedAt;
      if (info.lastSyncError) out.syncError = info.lastSyncError.message;
      return out;
    },

    async createInvoice({ amountSats, description, expirySecs }) {
      const s = need();
      const res = await s.receivePayment({
        paymentMethod: { type: "bolt11Invoice", description, amountSats, expirySecs },
      });
      const parsed = await s.parse(res.paymentRequest);
      if (parsed.type !== "bolt11Invoice") throw new Error(`SDK returned a ${parsed.type}, not a BOLT11 invoice`);
      return {
        bolt11: res.paymentRequest,
        paymentHash: parsed.paymentHash,
        feeSats: Number(res.fee),
        expiresAt: parsed.timestamp + parsed.expiry,
      };
    },

    async parseTarget(input: string): Promise<SendTarget> {
      const raw = input.trim();
      return toSendTarget(await need().parse(raw), raw);
    },

    async prepareSend(target, amountSats): Promise<PreparedSend> {
      // CA-04: the recipient gets exactly the amount; the fee is paid on top.
      const feePolicy = "feesExcluded" as const;
      if (target.kind === "lnurl") {
        if (!amountSats) throw new Error("Enter an amount.");
        if (amountSats < target.minSats || amountSats > target.maxSats) {
          throw new Error(`This address takes ${target.minSats.toLocaleString("en")} to ${target.maxSats.toLocaleString("en")} sats.`);
        }
        // No conversionOptions: the SDK adds the Stable Balance conversion itself (docs/04, CSH-04).
        const prepared = await need().prepareLnurlPay({
          amount: BigInt(amountSats),
          payRequest: target.handle as LnurlPayRequestDetails,
          feePolicy,
        });
        const out: PreparedSend = {
          target,
          amountSats: prepared.amountSats,
          feeSats: prepared.feeSats,
          paymentHash: prepared.invoiceDetails.paymentHash,
          handle: { kind: "lnurl", prepared },
        };
        const conversion = toConversionQuote(prepared.conversionEstimate);
        if (conversion) out.conversion = conversion;
        return out;
      }
      if (target.kind !== "bolt11") throw new Error(`Can't pay a ${target.type}`);
      const req: Parameters<BreezSdk["prepareSendPayment"]>[0] = {
        paymentRequest: { type: "input", input: target.bolt11 },
        feePolicy,
      };
      if (target.amountSats === undefined) {
        if (!amountSats) throw new Error("This invoice has no amount; enter one.");
        req.amount = BigInt(amountSats);
      }
      const prepared = await need().prepareSendPayment(req);
      const m = prepared.paymentMethod;
      const feeSats = m.type === "bolt11Invoice" ? m.lightningFeeSats + (m.sparkTransferFeeSats ?? 0) : 0;
      const out: PreparedSend = {
        target,
        amountSats: Number(prepared.amount),
        feeSats,
        paymentHash: target.paymentHash,
        handle: { kind: "send", prepared },
      };
      const conversion = toConversionQuote(prepared.conversionEstimate);
      if (conversion) out.conversion = conversion;
      return out;
    },

    async send(prepared) {
      const h = prepared.handle as { kind: "send"; prepared: PrepareSendPaymentResponse } | { kind: "lnurl"; prepared: PrepareLnurlPayResponse };
      if (h.kind === "lnurl") return toWalletPayment((await need().lnurlPay({ prepareResponse: h.prepared })).payment);
      return toWalletPayment((await need().sendPayment({ prepareResponse: h.prepared })).payment);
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
      const info = await need().registerLightningAddress({ username });
      return { address: info.lightningAddress, username: info.username };
    },

    async listPayments(limit, offset) {
      const res = await need().listPayments({ limit, ...(offset ? { offset } : {}) });
      return res.payments.map(toWalletPayment);
    },

    async fiatRate(currency) {
      const { rates } = await need().listFiatRates();
      const rate = rates.find((r) => r.coin === currency);
      if (!rate || !(rate.value > 0)) throw new Error(`No ${currency} rate from Breez`);
      return rate.value;
    },

    async stableMinSats(tokenIdentifier) {
      const limits = await need().fetchConversionLimits({ conversionType: { type: "fromBitcoin" }, tokenIdentifier });
      return limits.minFromAmount === undefined ? undefined : Number(limits.minFromAmount);
    },

    async stableActive() {
      return (await need().getUserSettings()).stableBalanceActiveLabel !== undefined;
    },

    async setStableActive(active, sdkLabel) {
      await need().updateUserSettings({
        stableBalanceActiveLabel: active ? { type: "set", label: sdkLabel } : { type: "unset" },
      });
    },

    async onEvent(listener: (e: WalletEvent) => void) {
      const s = need();
      const id = await s.addEventListener({
        onEvent: (e) => {
          if (e.type === "synced") listener({ kind: "synced" });
          else if (e.type === "stableBalanceConversionFailed") {
            const ev: WalletEvent = { kind: "stableConversionFailed", conversion: e.conversion, error: e.error };
            if (e.retryInSecs !== undefined) ev.retryInSecs = e.retryInSecs;
            listener(ev);
          }
          else if (e.type === "paymentSucceeded" || e.type === "paymentPending" || e.type === "paymentFailed") {
            listener({ kind: "payment", payment: toWalletPayment(e.payment) });
          }
        },
      });
      return async () => {
        await s.removeEventListener(id);
      };
    },
  };
}
