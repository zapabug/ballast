// Wallet stage machine (docs/02 "Wallet"): none → backup-pending → ready. "locked" survives only
// for PIN-08: a web vault sealed before PIN-05, which asks for its PIN once and migrates itself.
// PIN-01: the seed opens with no PIN, so a wallet starts straight into the POS; the PIN is the
// admin gate (PIN-03). The seed is held in memory only as long as it's needed.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createWallet } from "@/wallet/breez";
import type { Balances, WalletAdapter, WalletEvent } from "@/wallet/adapter";
import { readStableThreshold } from "@/settings/stable";
import { STABLE_DEFAULT_ON, STABLE_MAX_SLIPPAGE_BPS, STABLE_SDK_LABEL, STABLE_TOKEN_ID } from "@/config/numbers";
import { confirmDeviceUnlock, NeedsPinError, openSeed, readStage, requestPersistentStorage, setStage, storeSeed, verifyPin } from "@/keys/vault";
import { isValidMnemonic, newMnemonic, normalizeMnemonic } from "@/keys/mnemonic";
import { BREEZ_STORAGE_DIR } from "@/config/env";
import { resolveApiKey } from "@/settings/breezKey";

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
  /** STB-05: the last conversion failure the SDK reported, until a later sync clears it. */
  conversionFailure: { error: string; retryAtMs?: number } | null;
  /** Reconnects with the current settings (a new Stable Balance threshold or Breez API key). */
  applySettings(): Promise<void>;
  create(pin: string): Promise<void>;
  confirmBackup(): Promise<void>;
  restore(words: string, pin: string): Promise<void>;
  /** PIN-08 only: opens a pre-PIN-05 web vault with its PIN and migrates it. Never needed otherwise. */
  unlock(pin: string): Promise<void>;
  /** PIN-07: the gate has already checked the PIN; Android still asks for device unlock. */
  revealWords(): Promise<string>;
  /** PIN-03: true once the PIN has been entered this session. */
  adminUnlocked: boolean;
  verifyAdminPin(pin: string): Promise<boolean>;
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
  const [adminUnlocked, setAdminUnlocked] = useState(false); // PIN-03: this session only
  const [conversionFailure, setConversionFailure] = useState<{ error: string; retryAtMs?: number } | null>(null);
  const listeners = useRef(new Set<(e: WalletEvent) => void>());
  const seedForConnect = useRef<string | null>(null);

  useEffect(() => {
    requestPersistentStorage().then(setStoragePersisted);
  }, []);

  const refreshBalances = useCallback(async () => {
    if (!wallet.isConnected()) return;
    setBalances(await wallet.getBalances());
  }, [wallet]);

  const connectWith = useCallback(
    async (mnemonic: string) => {
      setConnectError(null);
      // Kept for this unlocked session only, so settings changes can reconnect (the SDK holds it too).
      seedForConnect.current = mnemonic;
      try {
        const threshold = await readStableThreshold();
        const { key: apiKey } = await resolveApiKey(); // FR-03
        await wallet.connect({
          mnemonic,
          apiKey,
          storageDir: BREEZ_STORAGE_DIR,
          stable: {
            tokenIdentifier: STABLE_TOKEN_ID,
            sdkLabel: STABLE_SDK_LABEL,
            activeByDefault: STABLE_DEFAULT_ON,
            maxSlippageBps: STABLE_MAX_SLIPPAGE_BPS,
            ...(threshold ? { thresholdSats: threshold.sats } : {}),
          },
        });
        await wallet.onEvent((e) => {
          listeners.current.forEach((l) => l(e));
          if (e.kind === "stableConversionFailed") {
            setConversionFailure({ error: e.error, ...(e.retryInSecs !== undefined ? { retryAtMs: Date.now() + e.retryInSecs * 1000 } : {}) });
          }
          if (e.kind === "payment" && e.payment.conversion === "completed") setConversionFailure(null);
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

  // PIN-01: open the wallet with no PIN and connect straight away. PIN-08: an old web vault asks
  // for its PIN once (stage "locked" → /unlock) and migrates itself there.
  useEffect(() => {
    void (async () => {
      try {
        const s = await readStage();
        if (s === "none") {
          setStageState("none");
          return;
        }
        const words = await openSeed();
        if (s === "backup-pending") {
          setPendingMnemonic(words);
          setStageState("backup-pending");
          return;
        }
        setStageState("ready");
        await connectWith(words);
      } catch (e) {
        if (e instanceof NeedsPinError) {
          setStageState("locked");
          return;
        }
        setConnectError(e instanceof Error ? e.message : String(e));
        setStageState("ready"); // the POS opens and shows the error (PIN-01: never a PIN prompt)
      }
    })();
  }, [connectWith]);

  const state: WalletState = {
    stage,
    wallet,
    connected,
    connectError,
    balances,
    storagePersisted,
    pendingMnemonic,
    conversionFailure,
    async applySettings() {
      const words = seedForConnect.current;
      if (!words) return;
      setConnected(false);
      await wallet.disconnect();
      await connectWith(words);
    },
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
      // PIN-08: only a pre-PIN-05 web vault lands here; openSeed(pin) re-seals it and returns.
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
    async revealWords() {
      const words = await openSeed();
      if (!(await confirmDeviceUnlock())) throw new Error("Device unlock is needed to show the words.");
      return words;
    },
    adminUnlocked,
    async verifyAdminPin(pin) {
      const ok = await verifyPin(pin);
      if (ok) setAdminUnlocked(true);
      return ok;
    },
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
