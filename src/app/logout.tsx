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
import { t } from "@/i18n";

type Step = "warn" | "check" | "csv" | "confirm";

function LogoutInner() {
  const guard = useReadyGuard();
  const m = t();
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
        <Title tone="bad">{m.logout.title}</Title>
        <Body>{m.logout.warnBody}</Body>
        <Body tone="bad">{m.logout.warnBad}</Body>
        <Button kind="dangerPlain" label={m.logout.haveWords} onPress={() => setStep("check")} />
        <Button kind="plain" label={m.common.cancel} onPress={cancel} />
      </Screen>
    );
  }

  if (step === "check") {
    const check = async () => {
      setBusy(true);
      setError(null);
      try {
        if (await checkBackup(answers)) setStep("csv");
        else setError(m.logout.mismatch);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setBusy(false);
      }
    };
    return (
      <Screen>
        <NoScreenshots />
        <Title>{m.setup.checkTitle}</Title>
        <Body>{m.setup.checkBody}</Body>
        {positions.map((p) => (
          <Field
            key={p}
            label={m.common.word(p + 1)}
            value={answers[p] ?? ""}
            onChangeText={(v) => setAnswers((a) => ({ ...a, [p]: v }))}
            autoCapitalize="none"
            autoCorrect={false}
          />
        ))}
        <ErrorText error={error} />
        <Button label={m.common.check} onPress={check} busy={busy} disabled={positions.some((p) => !(answers[p] ?? "").trim())} />
        <Button kind="plain" label={m.common.cancel} onPress={cancel} />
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
        <Title>{m.logout.keepSales}</Title>
        <Body>{m.logout.keepBody}</Body>
        <Button kind={exported ? "plain" : "primary"} label={exported ? m.logout.exported : m.common.exportCsv} onPress={exportAll} />
        <ErrorText error={error} />
        <Button kind="plain" label={exported ? m.common.continue : m.logout.skip} onPress={() => setStep("confirm")} />
        <Button kind="plain" label={m.common.cancel} onPress={cancel} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Title tone="bad">{m.logout.deleteTitle}</Title>
      <Body tone="bad">{m.logout.deleteBody}</Body>
      <ErrorText error={error} />
      <Button
        kind="danger"
        label={m.logout.deleteTitle}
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
      <Button kind="plain" label={m.common.cancel} onPress={cancel} disabled={busy} />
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
