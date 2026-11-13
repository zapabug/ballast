// POS-08: upper-case BOLT11 with a lightning: prefix, plus a Copy button.
import { useState } from "react";
import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import * as Clipboard from "expo-clipboard";
import { Button } from "./kit";

export function qrPayload(bolt11: string): string {
  return `lightning:${bolt11}`.toUpperCase();
}

export function InvoiceQr({ bolt11 }: { bolt11: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ alignItems: "center", gap: 12 }}>
      <View style={{ backgroundColor: "#ffffff", padding: 12, borderRadius: 8 }}>
        <QRCode value={qrPayload(bolt11)} size={260} ecl="M" />
      </View>
      <Button
        kind="plain"
        label={copied ? "Copied" : "Copy invoice"}
        onPress={async () => {
          await Clipboard.setStringAsync(bolt11);
          setCopied(true);
        }}
      />
    </View>
  );
}
