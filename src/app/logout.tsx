// STK-15 Log out: a warning, the KEY-03 check of 3 random words, the CSV export, then a red
// confirm that deletes everything Ballast keeps on this device. The words are never shown here.
import { useMemo, useState } from "react";
import { Redirect, router, usePreventRemove } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { useLedger } from "@/state/LedgerContext";
import { useReadyGuard } from "@/ui/useReadyWallet";
import { AdminGate } from "@/ui/AdminGate";
import { pickCheckPositions } from "@/keys/backupCheck";
import { cashoutsCsv, fullRange, salesCsv } from "@/ledger/csv";
import { deliverFiles } from "@/ledger/download";
import { isoInZone } from "@/ledger/time";
import { BACKUP_WORD_COUNT } from "@/config/numbers";
import { logoutBack } from "@/ui/backRules";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";
import { NoScreenshots } from "@/ui/NoScreenshots";

type Step = "warn" | "check" | "csv" | "confirm";

function LogoutInner() {
  const guard = useReadyGuard();
  const { checkBackup, logout } = useWallet();
  const { sales, cashouts } = useLedger();
  const positions = useMemo(() => pickCheckPositions(BACKUP_WORD_COUNT), []);
  const [step, setStep] = useState<Step>("warn");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [exported, setExported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // DES-12: back goes to the step before; while deleting, nothing.
  const backTo = logoutBack(step, busy && step === "confirm");
  usePreventRemove(backTo !== "leave", () => {
    if (backTo !== "stay" && backTo !== "leave") {
      setError(null);
      setStep(backTo);
    }
  });
  if (guard) return <Redirect href={guard} />;

  const cancel = () => (router.canGoBack() ? router.back() : router.replace("/settings"));

  if (step === "warn") {
    return (
      <Screen>
        <Title tone="bad">Log out</Title>
        <Body>Log out removes this wallet from this device: the 12 words, the PIN, the sales history, every setting, and Breez’s wallet data here.</Body>
        <Body tone="bad">Your money stays with your 12 words. Without them it is gone for good.</Body>
        <Button kind="dangerPlain" label="I have my 12 words" onPress={() => setStep("check")} />
        <Button kind="plain" label="Cancel" onPress={cancel} />
      </Screen>
    );
  }

  if (step === "check") {
    const check = async () => {
      setBusy(true);
      setError(null);
      try {
        if (await checkBackup(answers)) setStep("csv");
        else setError("Those words don't match. Write down your backup words first (Settings > Backup words).");
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setBusy(false);
      }
    };
    return (
      <Screen>
        <NoScreenshots />
        <Title>Check your backup</Title>
        <Body>Type these words from your list.</Body>
        {positions.map((p) => (
          <Field
            key={p}
            label={`Word ${p + 1}`}
            value={answers[p] ?? ""}
            onChangeText={(t) => setAnswers((a) => ({ ...a, [p]: t }))}
            autoCapitalize="none"
            autoCorrect={false}
          />
        ))}
        <ErrorText error={error} />
        <Button label="Check" onPress={check} busy={busy} disabled={positions.some((p) => !(answers[p] ?? "").trim())} />
        <Button kind="plain" label="Cancel" onPress={cancel} />
      </Screen>
    );
  }

  if (step === "csv") {
    const exportAll = async () => {
      setError(null);
      try {
        const { from, to } = fullRange([...sales, ...cashouts], isoInZone(Date.now()));
        await deliverFiles([salesCsv(sales, from, to), cashoutsCsv(cashouts, from, to)]);
        setExported(true);
      } catch (e) {
        setError(errorMessage(e));
      }
    };
    return (
      <Screen>
        <Title>Keep your sales</Title>
        <Body>The sales history is deleted with the wallet. Export it first for your accountant.</Body>
        <Button kind={exported ? "plain" : "primary"} label={exported ? "Exported" : "Export CSV"} onPress={exportAll} />
        <ErrorText error={error} />
        <Button kind="plain" label={exported ? "Continue" : "Skip"} onPress={() => setStep("confirm")} />
        <Button kind="plain" label="Cancel" onPress={cancel} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title tone="bad">Log out and delete</Title>
      <Body tone="bad">Everything Ballast keeps on this device is deleted now. To get the money back, restore from your 12 words.</Body>
      <ErrorText error={error} />
      <Button
        kind="danger"
        label="Log out and delete"
        busy={busy}
        onPress={async () => {
          setBusy(true);
          setError(null);
          try {
            await logout();
            router.replace("/");
          } catch (e) {
            setError(errorMessage(e));
            setBusy(false);
          }
        }}
      />
      <Button kind="plain" label="Cancel" onPress={cancel} disabled={busy} />
    </Screen>
  );
}

/** PIN-03: Log out is an admin action, so it sits behind the PIN. */
export default function Logout() {
  return (
    <AdminGate>
      <LogoutInner />
    </AdminGate>
  );
}
