// STK-06/STK-17: a paying screen holds the stack runner's conversions from Continue to the result.
// hold() waits for a conversion already running; the hold is released when the screen goes away.
import { useEffect, useRef } from "react";
import { useWallet } from "@/state/WalletContext";

export function useConversionHold() {
  const { holdConversions } = useWallet();
  const release = useRef<(() => void) | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      release.current?.();
      release.current = null;
    };
  }, []);
  const unhold = () => {
    release.current?.();
    release.current = null;
  };
  const hold = async () => {
    if (release.current) return;
    const r = await holdConversions();
    // The screen went away (or another hold won) while waiting: let go at once.
    if (gone.current || release.current) r();
    else release.current = r;
  };
  return { hold, unhold };
}
