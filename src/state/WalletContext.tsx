// Wallet stage machine (docs/02 "Wallet"): none → backup-pending → ready. "locked" survives only
// for PIN-08: a web vault sealed before PIN-05, which asks for its PIN once and migrates itself.
// PIN-01: the seed opens with no PIN, so a wallet starts straight into the POS; the PIN is the
// admin gate (PIN-03). The seed is held in memory only as long as it's needed.
import { t } from "@/i18n";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createWallet } from "@/wallet/breez";
import type { Balances, WalletAdapter, WalletEvent } from "@/wallet/adapter";
import { STABLE_MAX_SLIPPAGE_BPS, STABLE_TOKEN_ID } from "@/config/numbers";
import { createStackRunner, type StackRunner, type StackStatus } from "@/stack/runner";
import type { StackState } from "@/stack/rules";
import { wipeDevice } from "@/keys/wipe";
import { checkBackupAnswers } from "@/keys/backupCheck";
import { confirmDeviceUnlock, NeedsPinError, openSeed, readStage, requestPersistentStorage, setStage, storeSeed, verifyPin } from "@/keys/vault";
import { isValidMnemonic, newMnemonic, normalizeMnemonic } from "@/keys/mnemonic";
import { BREEZ_STORAGE_DIR } from "@/config/env";
import { resolveApiKey } from "@/settings/breezKey";
import { errorMessage } from "@/errors";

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
  /** feat-stack: the stack on this device, once the runner has read it. */
  stack: StackState | null;
  /** STK-07: a conversion running, or the last failure and the next try. */
  stackStatus: StackStatus;
  /**
   * STK-06: hold conversions while a payment is prepared or sent; resolves with the release once
   * a conversion already running has finished (STK-17).
   */
  holdConversions(): Promise<() => void>;
  /** STK-02/STK-03: Stable on/off, monthly target. */
  updateStack(patch: { stableOn?: boolean; targetEurCents?: number }): Promise<void>;
  /** STK-13 / STK-14: the danger-zone conversions. */
  convertAllToSats(): Promise<void>;
  convertAllToStable(): Promise<void>;
  /** STK-15: the KEY-03 check against the stored words; the words never reach the screen. */
  checkBackup(answers: Record<number, string>): Promise<boolean>;
  /** STK-15: delete everything on this device and go back to the first screen. */
  logout(): Promise<void>;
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

const NO_STATUS: StackStatus = { converting: false, failure: null };

/** `onReset` remounts the app after Log out (Android; the web build reloads the page). */
export function WalletProvider({ children, onReset }: { children: ReactNode; onReset?: () => void }) {
  // useState, not useMemo: Fast Refresh (dev builds) re-runs memos, which would swap in a new
  // wallet that isn't connected.
  const [wallet] = useState(createWallet);
  const [stage, setStageState] = useState<Stage>("loading");
  const [connected, setConnected] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [pendingMnemonic, setPendingMnemonic] = useState<string | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(false); // PIN-03: this session only
  const [stack, setStack] = useState<StackState | null>(null);
  const [stackStatus, setStackStatus] = useState<StackStatus>(NO_STATUS);
  const listeners = useRef(new Set<(e: WalletEvent) => void>());
  const seedForConnect = useRef<string | null>(null);
  const runner = useRef<StackRunner | null>(null);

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
        const { key: apiKey } = await resolveApiKey(); // FR-03
        // STK-01: no Breez Stable Balance; the stack runner converts.
        const connectedAtMs = Date.now(); // STK-05: Breez's sync time counts from here
        await wallet.connect({ mnemonic, apiKey, storageDir: BREEZ_STORAGE_DIR, stableTokenId: STABLE_TOKEN_ID, maxSlippageBps: STABLE_MAX_SLIPPAGE_BPS });
        runner.current?.stop();
        const r = createStackRunner({ wallet, connectedAtMs, onState: setStack, onStatus: setStackStatus });
        runner.current = r;
        await wallet.onEvent((e) => {
          listeners.current.forEach((l) => l(e));
          if (e.kind === "synced") r.synced(); // STK-05: the runner starts after the first sync
          if (e.kind === "payment" || e.kind === "synced") {
            void refreshBalances();
            r.kick(); // STK-04/STK-06: sort new payments, convert what is above the stack
          }
          if (e.kind === "leaves-free") r.kick(); // STK-17: a conversion that waited for Breez
        });
        setConnected(true);
        setBalances(await wallet.getBalances());
        r.kick();
      } catch (e) {
        setConnectError(errorMessage(e));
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
        setConnectError(errorMessage(e));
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
    stack,
    stackStatus,
    async holdConversions() {
      const r = runner.current;
      if (!r) return () => {};
      const release = r.hold();
      await r.idle(); // STK-17: a conversion already running finishes before the payment is prepared
      return release;
    },
    async updateStack(patch) {
      if (!runner.current) throw new Error(t().common.connectToChange);
      await runner.current.update(patch);
      runner.current.kick();
    },
    async convertAllToSats() {
      if (!runner.current) throw new Error(t().errors.connectToConvert);
      await runner.current.convertAllToSats();
      await refreshBalances();
    },
    async convertAllToStable() {
      if (!runner.current) throw new Error(t().errors.connectToConvert);
      await runner.current.convertAllToStable();
      runner.current.kick();
    },
    async checkBackup(answers) {
      return checkBackupAnswers(await openSeed(), answers);
    },
    async logout() {
      runner.current?.stop();
      runner.current = null;
      seedForConnect.current = null;
      setConnected(false);
      await wallet.disconnect();
      await wipeDevice(); // web reloads the page here
      setBalances(null);
      setStack(null);
      setStackStatus(NO_STATUS);
      setAdminUnlocked(false);
      setPendingMnemonic(null);
      setStageState("none");
      onReset?.();
    },
    async applySettings() {
      const words = seedForConnect.current;
      if (!words) return;
      runner.current?.stop();
      runner.current = null;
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
      if (!words) throw new Error(t().errors.noWordsToConfirm);
      await setStage("ready");
      setPendingMnemonic(null);
      setStageState("ready");
      await connectWith(words);
    },
    async restore(input, pin) {
      if (!isValidMnemonic(input)) throw new Error(t().errors.invalidBackup);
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
      if (!(await confirmDeviceUnlock())) throw new Error(t().errors.deviceUnlock);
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
