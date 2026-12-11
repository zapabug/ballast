// POS-08: upper-case BOLT11 with a lightning: prefix, plus a Copy button. The QR stays on a white
// card for scanners, framed like the till (black outline, hard shadow).
import { useState } from "react";
import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import * as Clipboard from "expo-clipboard";
import { Button } from "./kit";
import { colors } from "./theme";
import { t } from "@/i18n";

export function qrPayload(bolt11: string): string {
  return `lightning:${bolt11}`.toUpperCase();
}

export function InvoiceQr({ bolt11 }: { bolt11: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ alignItems: "stretch", gap: 16 }}>
      <View
        style={{
          alignSelf: "center",
          backgroundColor: colors.qrCard,
          padding: 16,
          borderRadius: 16,
          borderWidth: 2.5,
          borderColor: colors.ink,
          boxShadow: "5px 5px 0px #000000",
        }}
      >
        <QRCode value={qrPayload(bolt11)} size={260} ecl="M" />
      </View>
      <Button
        kind="plain"
        label={copied ? t().common.copied : t().pos.copyInvoice}
        onPress={async () => {
          await Clipboard.setStringAsync(bolt11);
          setCopied(true);
        }}
      />
    </View>
  );
}
