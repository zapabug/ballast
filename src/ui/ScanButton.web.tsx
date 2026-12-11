// DES-30: Scan on Withdraw, in the web build. A camera view over the screen reads one QR code;
// Cancel closes it. The camera is on only while it is open.
import { useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Body, Button } from "./kit";
import { colors } from "./theme";

export function ScanButton({ onScan, onError, disabled }: { onScan: (text: string) => void; onError: (message: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const start = async () => {
    const p = permission?.granted ? permission : await requestPermission();
    if (!p.granted) {
      onError("Ballast can't use the camera. Allow it in the browser, or paste instead.");
      return;
    }
    setDone(false);
    setOpen(true);
  };
  return (
    <>
      <Button kind="plain" label="Scan" disabled={disabled} onPress={() => void start()} />
      {open ? (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <View style={styles.cover}>
            <Body tone="muted">Hold the QR code in the frame.</Body>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={(r) => {
                // It can fire more than once before it closes: take the first.
                if (done) return;
                setDone(true);
                setOpen(false);
                onScan(r.data.trim());
              }}
            />
            <Button kind="plain" label="Cancel" onPress={() => setOpen(false)} />
          </View>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  cover: { flex: 1, backgroundColor: colors.bg, padding: 16, gap: 12, justifyContent: "center" },
  camera: { width: "100%", aspectRatio: 1, maxWidth: 480, alignSelf: "center", borderRadius: 16, borderWidth: 2.5, borderColor: colors.ink, overflow: "hidden" },
});
