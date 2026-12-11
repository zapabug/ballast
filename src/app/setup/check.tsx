// KEY-03: ask 3 random positions; a wrong answer shows the words again. HR-06 until it passes.
import { useMemo, useState } from "react";
import { Redirect, router } from "expo-router";
import { useWallet } from "@/state/WalletContext";
import { checkBackupAnswers, pickCheckPositions } from "@/keys/backupCheck";
import { BACKUP_WORD_COUNT } from "@/config/numbers";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";
import { NoScreenshots } from "@/ui/NoScreenshots";
import { t } from "@/i18n";

export default function Check() {
  const m = t();
  const { pendingMnemonic, confirmBackup } = useWallet();
  const positions = useMemo(() => pickCheckPositions(BACKUP_WORD_COUNT), []);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!pendingMnemonic) return <Redirect href="/" />;

  const submit = async () => {
    if (!checkBackupAnswers(pendingMnemonic, answers)) {
      // KEY-03: wrong answer → show the words again.
      if (router.canGoBack()) router.back();
      else router.replace("/setup/words");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await confirmBackup();
      router.replace("/setup/stack");
    } catch (e) {
      setError(errorMessage(e));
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
      <Button label={m.common.check} onPress={submit} disabled={positions.some((p) => !(answers[p] ?? "").trim())} busy={busy} />
    </Screen>
  );
}
