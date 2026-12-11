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
import { maxQuoteSats, scaleTokens, tokensForSats } from "../stack/rules.ts";
import { createLeavesGate } from "./leaves.ts";
import { CONVERSION_QUOTE_TRIES } from "../config/numbers.ts";

export function createWallet(): WalletAdapter {
  let sdk: BreezSdk | null = null;
  let lnurlDomain: string | undefined;
  let stableTokenId: string | null = null;
  let slippageBps = 0;
  let ownAddress: string | null = null;
  let decimals: number | null = null;
  const leaves = createLeavesGate(); // STK-16

  const need = (): BreezSdk => {
    if (!sdk) throw new NotConnectedError();
    return sdk;
  };
  const token = (): string => {
    if (!stableTokenId) throw new NotConnectedError();
    return stableTokenId;
  };
  /** STK-06: the wallet's own Spark address; a send to it with a conversion stays in the wallet. */
  const sparkAddress = async (): Promise<string> => {
    ownAddress ??= (await need().receivePayment({ paymentMethod: { type: "sparkAddress" } })).paymentRequest;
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
  const toSats = () => ({ conversionType: { type: "toBitcoin" as const, fromTokenIdentifier: token() }, maxSlippageBps: slippageBps });

  return {
    async connect({ mnemonic, apiKey, storageDir, stableTokenId: tokenId, maxSlippageBps }: ConnectOptions) {
      if (!apiKey) throw new MissingApiKeyError();
      if (sdk) return;
      const breez = await loadBreez();
      const config = breez.defaultConfig("mainnet");
      lnurlDomain = config.lnurlDomain;
      config.apiKey = apiKey;
      // STK-01: no stableBalanceConfig. Breez then converts nothing by itself, and a USD balance
      // held from before stays as it is (only turning Breez's Stable off converts it back).
      stableTokenId = tokenId;
      slippageBps = maxSlippageBps;
      sdk = await breez.connect({ config, seed: { type: "mnemonic", mnemonic }, storageDir });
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

    async prepareSend(target, amountSats, from = "sats"): Promise<PreparedSend> {
      // CA-04: the recipient gets exactly the amount; the fee is paid on top.
      const feePolicy = "feesExcluded" as const;
      // STK-09: paying from USD asks the SDK to convert what the payment needs; sats are left alone.
      const conversion = from === "stable" ? { conversionOptions: toSats() } : {};
      if (target.kind === "lnurl") {
        if (!amountSats) throw new Error("Enter an amount.");
        if (amountSats < target.minSats || amountSats > target.maxSats) {
          throw new Error(`This address takes ${target.minSats.toLocaleString("en")} to ${target.maxSats.toLocaleString("en")} sats.`);
        }
        const prepared = await need().prepareLnurlPay({
          amount: BigInt(amountSats),
          payRequest: target.handle as LnurlPayRequestDetails,
          feePolicy,
          ...conversion,
        });
        const out: PreparedSend = {
          target,
          amountSats: prepared.amountSats,
          feeSats: prepared.feeSats,
          paymentHash: prepared.invoiceDetails.paymentHash,
          handle: { kind: "lnurl", prepared },
        };
        const quote = toConversionQuote(prepared.conversionEstimate);
        if (quote) out.conversion = quote;
        return out;
      }
      if (target.kind !== "bolt11") throw new Error(`Can't pay a ${target.type}`);
      const req: Parameters<BreezSdk["prepareSendPayment"]>[0] = {
        paymentRequest: { type: "input", input: target.bolt11 },
        feePolicy,
        ...conversion,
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
      const quote = toConversionQuote(prepared.conversionEstimate);
      if (quote) out.conversion = quote;
      return out;
    },

    async send(prepared) {
      const h = prepared.handle as { kind: "send"; prepared: PrepareSendPaymentResponse } | { kind: "lnurl"; prepared: PrepareLnurlPayResponse };
      if (h.kind === "lnurl") return toWalletPayment((await need().lnurlPay({ prepareResponse: h.prepared })).payment);
      return toWalletPayment((await need().sendPayment({ prepareResponse: h.prepared })).payment);
    },

    async sendOnchain(prepared) {
      const res = await need().sendPayment({
        prepareResponse: prepared.handle as PrepareSendPaymentResponse,
        options: { type: "bitcoinAddress", confirmationSpeed: "slow" },
      });
      return toWalletPayment(res.payment);
    },

    async parseBitcoinAddress(input) {
      const raw = input.trim();
      if (!raw) return null;
      try {
        const p = await need().parse(raw);
        return p.type === "bitcoinAddress" && p.network === "bitcoin" ? p.address : null;
      } catch {
        return null;
      }
    },

    async prepareOnchainAll(address, amountSats) {
      const prepared = await need().prepareSendPayment({
        paymentRequest: { type: "input", input: address },
        amount: BigInt(amountSats),
        feePolicy: "feesIncluded",
      });
      const m = prepared.paymentMethod;
      if (m.type !== "bitcoinAddress") throw new Error(`SDK prepared a ${m.type}, not an on-chain send`);
      const slow = m.feeQuote.speedSlow;
      return { address, amountSats: Number(prepared.amount), feeSats: slow.userFeeSat + slow.l1BroadcastFeeSat, handle: prepared };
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

    async conversionMins() {
      const s = need();
      const [to, from] = await Promise.all([
        s.fetchConversionLimits({ conversionType: { type: "fromBitcoin" }, tokenIdentifier: token() }),
        s.fetchConversionLimits({ conversionType: { type: "toBitcoin", fromTokenIdentifier: token() } }),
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
          paymentRequest: { type: "input", input },
          amount: tokens,
          tokenIdentifier: token(),
          conversionOptions: { conversionType: { type: "fromBitcoin" }, maxSlippageBps: slippageBps },
        });
        const est = prepared.conversionEstimate;
        if (!est) throw new Error("Breez gave no conversion quote.");
        const satsIn = Number(est.amountIn); // FromBitcoin: the sats the conversion takes
        if (satsIn <= allowed) {
          await s.sendPayment({ prepareResponse: prepared });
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
        paymentRequest: { type: "input", input: await sparkAddress() },
        amount: held,
        tokenIdentifier: token(),
        conversionOptions: toSats(),
      });
      await s.sendPayment({ prepareResponse: prepared });
      return { tokensIn: held, satsOut: Number(prepared.amount) };
    },

    leavesBusy: () => leaves.busy(),
    waitForLeaves: (maxMs) => leaves.wait(maxMs),

    async onEvent(listener: (e: WalletEvent) => void) {
      const s = need();
      const id = await s.addEventListener({
        onEvent: (e) => {
          if (e.type === "autoOptimization" && leaves.onStep(e.optimizationEvent.type)) listener({ kind: "leaves-free" });
          if (e.type === "synced") listener({ kind: "synced" });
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
