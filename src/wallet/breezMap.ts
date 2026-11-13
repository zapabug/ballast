// Maps Breez SDK objects to adapter types. Shared by the web and native Breez adapters.
import type { Payment, InputType } from "@breeztech/breez-sdk-spark/web";
import type { SendTarget, WalletPayment } from "./adapter.ts";

export function toWalletPayment(p: Payment): WalletPayment {
  const out: WalletPayment = {
    id: p.id,
    direction: p.paymentType,
    status: p.status,
    amountSats: Number(p.amount),
    feesSats: Number(p.fees),
    timestamp: p.timestamp,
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
  return { kind: "unsupported", type: input.type };
}
