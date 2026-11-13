// Wallet stage machine (docs/02 "Wallet"): none → backup-pending → ready, plus "locked" while the
// PIN hasn't been entered this session. The seed is held in memory only as long as it's needed.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createWallet } from "@/wallet/breez";
import type { Balances, WalletAdapter, WalletEvent } from "@/wallet/adapter";
import { openSeed, readStage, requestPersistentStorage, setStage, storeSeed } from "@/keys/vault";
import { isValidMnemonic, newMnemonic, normalizeMnemonic } from "@/keys/mnemonic";
import { BREEZ_API_KEY, BREEZ_STORAGE_DIR } from "@/config/env";

export type Stage = "loading" | "none" | "locked" | "backup-pending" | "ready";

interface WalletState {
  stage: Stage;
  wallet: WalletAdapter;
  connected: boolean;
  connectError: string | null;
  balances: Balances | null;
  /** KEY-05: false when the browser may evict our storage. */
  storagePersisted: boolean | null;
  /** Only set between create and a passed backup check. */
  pendingMnemonic: string | null;
  create(pin: string): Promise<void>;
  confirmBackup(): Promise<void>;
  restore(words: string, pin: string): Promise<void>;
  unlock(pin: string): Promise<void>;
  revealWords(pin: string): Promise<string>;
  refreshBalances(): Promise<void>;
  reconnect(): Promise<void>;
  subscribe(listener: (e: WalletEvent) => void): () => void;
}

const Ctx = createContext<WalletState | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const wallet = useMemo(() => createWallet(), []);
  const [stage, setStageState] = useState<Stage>("loading");
  const [connected, setConnected] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [pendingMnemonic, setPendingMnemonic] = useState<string | null>(null);
  const listeners = useRef(new Set<(e: WalletEvent) => void>());
  const seedForConnect = useRef<string | null>(null);

  useEffect(() => {
    readStage().then((s) => setStageState(s === "none" ? "none" : "locked"));
    requestPersistentStorage().then(setStoragePersisted);
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!wallet.isConnected()) return;
    setBalances(await wallet.getBalances());
  }, [wallet]);

  const connectWith = useCallback(
    async (mnemonic: string) => {
      setConnectError(null);
      seedForConnect.current = mnemonic;
      try {
        await wallet.connect({ mnemonic, apiKey: BREEZ_API_KEY, storageDir: BREEZ_STORAGE_DIR });
        seedForConnect.current = null; // connected: the SDK has what it needs, drop our copy
        await wallet.onEvent((e) => {
          listeners.current.forEach((l) => l(e));
          if (e.kind === "payment" || e.kind === "synced") void refreshBalances();
        });
        setConnected(true);
        setBalances(await wallet.getBalances());
      } catch (e) {
        setConnectError(e instanceof Error ? e.message : String(e));
      }
    },
    [wallet, refreshBalances],
  );

  const state: WalletState = {
    stage,
    wallet,
    connected,
    connectError,
    balances,
    storagePersisted,
    pendingMnemonic,
    async create(pin) {
      const words = newMnemonic();
      await storeSeed(words, pin);
      await setStage("backup-pending");
      setPendingMnemonic(words);
      setStageState("backup-pending");
    },
    async confirmBackup() {
      const words = pendingMnemonic;
      if (!words) throw new Error("No words to confirm.");
      await setStage("ready");
      setPendingMnemonic(null);
      setStageState("ready");
      await connectWith(words);
    },
    async restore(input, pin) {
      if (!isValidMnemonic(input)) throw new Error("Those words aren't a valid 12-word backup.");
      const words = normalizeMnemonic(input);
      await storeSeed(words, pin);
      await setStage("ready"); // BEH-01: typing the words proves the backup
      setStageState("ready");
      await connectWith(words);
    },
    async unlock(pin) {
      const words = await openSeed(pin);
      const stored = await readStage();
      if (stored === "backup-pending") {
        setPendingMnemonic(words);
        setStageState("backup-pending");
        return;
      }
      setStageState("ready");
      await connectWith(words);
    },
    revealWords: (pin) => openSeed(pin),
    refreshBalances,
    async reconnect() {
      if (seedForConnect.current) await connectWith(seedForConnect.current);
    },
    subscribe(listener) {
      listeners.current.add(listener);
      return () => listeners.current.delete(listener);
    },
  };

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useWallet(): WalletState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}
