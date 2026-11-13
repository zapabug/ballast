// Screens past setup need a ready wallet (HR-06 / BEH-02). Returns where to send the merchant otherwise.
import { useWallet } from "@/state/WalletContext";

export function useReadyGuard(): "/" | null {
  const { stage } = useWallet();
  return stage === "ready" ? null : "/";
}
