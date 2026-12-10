// NUM-03: refresh the EUR rate every RATE_REFRESH_SECS while a screen that needs it is open.
import { useCallback, useEffect, useState } from "react";
import { RATE_REFRESH_SECS } from "@/config/numbers";
import { useWallet } from "@/state/WalletContext";
import type { EurRate } from "./fresh";
import { errorMessage } from "@/errors";

export function useEurRate() {
  const { wallet, connected } = useWallet();
  const [rate, setRate] = useState<EurRate | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<EurRate | null> => {
    try {
      const [eur, usd] = await Promise.all([wallet.fiatRate("EUR"), wallet.fiatRate("USD").catch(() => undefined)]);
      const r: EurRate = { eurPerBtc: eur, fetchedAtMs: Date.now(), ...(usd ? { usdPerBtc: usd } : {}) };
      setRate(r);
      setError(null);
      return r;
    } catch (e) {
      setError(errorMessage(e));
      return null;
    }
  }, [wallet]);

  useEffect(() => {
    if (!connected) return;
    const first = setTimeout(() => void refresh(), 0);
    const t = setInterval(() => void refresh(), RATE_REFRESH_SECS * 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [connected, refresh]);

  return { rate, error, refresh };
}
