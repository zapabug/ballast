import { Redirect, router } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { dayTotal } from "@/ledger/rules";
import { isoInZone, dayOf } from "@/ledger/time";
import { formatEur } from "@/pos/convert";
import { useNow } from "@/ui/useNow";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { Big, Body, Button, ErrorText, Screen, Title } from "@/ui/kit";

export default function Home() {
  const guard = useReadyGuard();
  const { connected, connectError, balances, storagePersisted, reconnect } = useWallet();
  const { sales } = useLedger();
  const now = useNow(60_000);
  if (guard) return <Redirect href={guard} />;
  const today = dayTotal(sales, dayOf(isoInZone(now)));

  return (
    <Screen>
      {storagePersisted === false ? (
        <Body tone="warn">This browser may delete your wallet. Keep your 12 words safe.</Body>
      ) : null}
      <Title>Balance</Title>
      {connected && balances ? (
        <>
          <Big>{balances.sats.toLocaleString("en")} sats</Big>
          {balances.lastSyncedAt ? <Body tone="muted">Synced {new Date(balances.lastSyncedAt * 1000).toLocaleTimeString()}</Body> : null}
          <ErrorText error={balances.syncError} />
        </>
      ) : connectError ? (
        <>
          <ErrorText error={`Can't connect: ${connectError}`} />
          <Button kind="plain" label="Try again" onPress={reconnect} />
        </>
      ) : (
        <Body tone="muted">Connecting…</Body>
      )}
      <Body>{`Today: ${today.count} paid sale${today.count === 1 ? "" : "s"}, €${formatEur(today.eurCents)}`}</Body>
      <Button label="Charge (POS)" onPress={() => router.push("/pos")} />
      <Button kind="plain" label="Receive sats" onPress={() => router.push("/receive")} disabled={!connected} />
      <Button kind="plain" label="Send" onPress={() => router.push("/send")} disabled={!connected} />
    </Screen>
  );
}
