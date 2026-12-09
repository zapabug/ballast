// Screens past setup need a ready wallet (HR-06 / BEH-02). Returns where to send the merchant otherwise.
import { useWallet } from "@/state/WalletContext";

export function useReadyGuard(): "/" | null {
  const { stage } = useWallet();
  return stage === "ready" ? null : "/";
}

// Create/restore only start from `none` (docs/02 "Wallet"). Without this, browser back from the POS
// walks into /setup and Create or Restore would overwrite the stored seed. `busy` is true while
// this screen's own create/restore runs, so its stage change doesn't redirect it mid-flow.
export function useSetupGuard(busy = false): "/" | null {
  const { stage } = useWallet();
  return stage === "none" || busy ? null : "/";
}
