// FR-04: the Breez API key slot, shown before Create/Restore when the app has no key.
import { useState } from "react";
import { Linking } from "react-native";
import { Redirect, router } from "expo-router";
import { BREEZ_KEY_FORM, saveApiKey, skipKeyForNow } from "@/settings/breezKey";
import { cleanApiKey } from "@/settings/apiKey";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";
import { t } from "@/i18n";

export default function SetupKey() {
  const m = t();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guard = useSetupGuard();

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveApiKey(key);
      router.replace("/setup");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (guard) return <Redirect href={guard} />;

  return (
    <Screen>
      <Title>{m.common.breezKey}</Title>
      <Body>{m.setup.keyBody}</Body>
      <Body tone="muted">{m.setup.keyAsk}</Body>
      <Button kind="plain" label={m.common.getFreeKey} onPress={() => void Linking.openURL(BREEZ_KEY_FORM)} />
      <Field label={m.common.yourBreezKey} value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} />
      <Button label={m.common.saveKey} onPress={save} busy={busy} disabled={!cleanApiKey(key)} />
      <Button
        kind="plain"
        label={m.setup.addLater}
        onPress={() => {
          skipKeyForNow();
          router.replace("/setup");
        }}
      />
      <Body tone="muted">{m.setup.keyLater}</Body>
      <ErrorText error={error} />
    </Screen>
  );
}
