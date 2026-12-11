// DES-30: Scan on Withdraw, on the phone. Google's code scanner (expo-camera's launchScanner) opens
// over the app, reads one QR code and closes itself; Ballast draws no camera screen of its own.
import { useEffect, useRef } from "react";
import { CameraView } from "expo-camera";
import { errorMessage } from "@/errors";
import { Button } from "./kit";
import { t } from "@/i18n";

export function ScanButton({ onScan, onError, disabled }: { onScan: (text: string) => void; onError: (message: string) => void; disabled?: boolean }) {
  // The scanner's event is app-wide: only a scan this button started counts.
  const armed = useRef(false);
  const latest = useRef(onScan);
  useEffect(() => {
    latest.current = onScan;
  });
  useEffect(() => {
    const sub = CameraView.onModernBarcodeScanned((e) => {
      if (!armed.current) return;
      armed.current = false;
      latest.current(e.data.trim());
    });
    return () => sub.remove();
  }, []);
  return (
    <Button
      kind="plain"
      label={t().common.scan}
      disabled={disabled}
      onPress={async () => {
        armed.current = true;
        try {
          await CameraView.launchScanner({ barcodeTypes: ["qr"] });
        } catch (e) {
          armed.current = false;
          onError(t().scan.cantOpen(errorMessage(e)));
        }
      }}
    />
  );
}
