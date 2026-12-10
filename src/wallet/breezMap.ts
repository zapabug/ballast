// Maps Breez SDK objects to adapter types. Shared by the web and native Breez adapters.
import type { ConversionEstimate, Payment, InputType } from "@breeztech/breez-sdk-spark/web";
import type { ConversionQuote, SendTarget, WalletPayment } from "./adapter.ts";

export function toWalletPayment(p: Payment): WalletPayment {
  const out: WalletPayment = {
    id: p.id,
    direction: p.paymentType,
    status: p.status,
    amountSats: Number(p.amount),
    feesSats: Number(p.fees),
    timestamp: p.timestamp,
    method: p.method === "lightning" || p.method === "spark" || p.method === "token" ? p.method : "other",
  };
  if (p.conversionDetails) out.conversion = p.conversionDetails.status;
  const d = p.details;
  if (d?.type === "lightning") {
    out.paymentHash = d.htlcDetails.paymentHash;
    if (d.description !== undefined) out.description = d.description;
  } else if (d?.type === "spark" && d.htlcDetails) {
    out.paymentHash = d.htlcDetails.paymentHash;
  }
  return out;
}

export function toSendTarget(input: InputType, raw: string): SendTarget {
  if (input.type === "bolt11Invoice") {
    const target: SendTarget = {
      kind: "bolt11",
      bolt11: raw.trim().replace(/^lightning:/i, ""),
      paymentHash: input.paymentHash,
      expiresAt: input.timestamp + input.expiry,
    };
    if (input.amountMsat !== undefined) target.amountSats = Math.floor(input.amountMsat / 1000);
    if (input.description !== undefined) target.description = input.description;
    return target;
  }
  if (input.type === "lightningAddress") {
    return {
      kind: "lnurl",
      via: "lightning_address",
      display: input.address,
      minSats: Math.ceil(input.payRequest.minSendable / 1000),
      maxSats: Math.floor(input.payRequest.maxSendable / 1000),
      handle: input.payRequest,
    };
  }
  if (input.type === "lnurlPay") {
    return {
      kind: "lnurl",
      via: "lnurl",
      display: input.address ?? input.domain,
      minSats: Math.ceil(input.minSendable / 1000),
      maxSats: Math.floor(input.maxSendable / 1000),
      handle: input,
    };
  }
  return { kind: "unsupported", type: input.type };
}

export function toConversionQuote(e: ConversionEstimate | undefined): ConversionQuote | undefined {
  if (!e || e.options.conversionType.type !== "toBitcoin") return undefined;
  return { tokenIn: e.amountIn, satsOut: e.amountOut, fee: e.fee };
}
