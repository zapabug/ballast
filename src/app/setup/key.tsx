// FR-04: the Breez API key slot, shown before Create/Restore when the app has no key.
import { useState } from "react";
import { Linking } from "react-native";
import { Redirect, router } from "expo-router";
import { BREEZ_KEY_FORM, saveApiKey, skipKeyForNow } from "@/settings/breezKey";
import { cleanApiKey } from "@/settings/apiKey";
import { useSetupGuard } from "@/ui/useReadyWallet";
import { Body, Button, ErrorText, Field, Screen, Title, errorMessage } from "@/ui/kit";

export default function SetupKey() {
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
      <Title>Breez API key</Title>
      <Body>This wallet runs on the Breez SDK, which needs an API key to connect. The key is free.</Body>
      <Body tone="muted">Ask Breez for one with their form. They send the key to your email. Then paste it here.</Body>
      <Button kind="plain" label="Get a free key from Breez" onPress={() => void Linking.openURL(BREEZ_KEY_FORM)} />
      <Field label="Your Breez API key" value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} />
      <Button label="Save key" onPress={save} busy={busy} disabled={!cleanApiKey(key)} />
      <Button
        kind="plain"
        label="Add it later"
        onPress={() => {
          skipKeyForNow();
          router.replace("/setup");
        }}
      />
      <Body tone="muted">You can add or change the key later in Settings. The wallet can’t receive or send until it has one.</Body>
      <ErrorText error={error} />
    </Screen>
  );
}
