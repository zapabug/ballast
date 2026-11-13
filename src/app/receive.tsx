// M1 receive: an invoice for a sats amount. The EUR POS comes in M2 (docs/03).
import { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { INVOICE_EXPIRY_SECS } from "@/config/numbers";
import { InvoiceQr } from "@/ui/InvoiceQr";
import { useNow } from "@/ui/useNow";
import type { CreatedInvoice } from "@/wallet/adapter";
import { Big, Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function Receive() {
  const guard = useReadyGuard();
  const { wallet, subscribe } = useWallet();
  const [amount, setAmount] = useState("");
  const [invoice, setInvoice] = useState<CreatedInvoice | null>(null);
  const now = useNow();
  const [paid, setPaid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoice) return;
    const off = subscribe((e) => {
      if (e.kind === "payment" && e.payment.direction === "receive" && e.payment.status === "completed" && e.payment.paymentHash === invoice.paymentHash) {
        setPaid(true);
      }
    });
    return () => {
      off();
    };
  }, [invoice, subscribe]);

  if (guard) return <Redirect href={guard} />;

  const sats = Number.parseInt(amount, 10);
  const make = async () => {
    setBusy(true);
    setError(null);
    try {
      const inv = await wallet.createInvoice({ amountSats: sats, description: "", expirySecs: INVOICE_EXPIRY_SECS });
      setInvoice(inv);
      setPaid(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (invoice) {
    const left = Math.max(0, Math.round(invoice.expiresAt - now / 1000));
    return (
      <Screen>
        {paid ? (
          <>
            <Title>Received</Title>
            <Big>{sats.toLocaleString("en")} sats</Big>
          </>
        ) : left === 0 ? (
          <Title>Invoice expired</Title>
        ) : (
          <>
            <Title>{sats.toLocaleString("en")} sats</Title>
            <InvoiceQr bolt11={invoice.bolt11} />
            <Body tone="muted">{`Expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</Body>
          </>
        )}
        <Button kind="plain" label="New invoice" onPress={() => setInvoice(null)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title>Receive</Title>
      <Field label="Amount (sats)" value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ""))} keyboardType="number-pad" />
      <ErrorText error={error} />
      <Button label="Create invoice" onPress={make} disabled={!(sats > 0)} busy={busy} />
    </Screen>
  );
}
