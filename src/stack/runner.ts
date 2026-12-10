// feat-stack: Ballast runs Stable itself. One runner per connected wallet sorts new Lightning
// receives into the stack (STK-04), keeps the stack within the sats balance (STK-05) and
// converts what is above it to USD (STK-06), retrying failures (STK-07, NUM-18). It runs only
// while the app is open (STK-08). Passes never overlap; screens that pay hold it (STK-06).
import type { Balances, WalletAdapter, WalletPayment } from "@/wallet/adapter";
import { readSetupTarget, readStack, writeStack } from "@/settings/stack";
import {
  clampStack,
  convertibleSats,
  failureShown,
  initialStack,
  mayClamp,
  retryDelaySecs,
  rollMonth,
  sortIncoming,
  syncedThisSession,
  type StackState,
} from "./rules";
import { RATE_REFRESH_SECS, STABLE_DEFAULT_ON, STACK_DEFAULT_EUR_CENTS, STACK_SORT_PAGE_SIZE } from "@/config/numbers";
import { errorMessage } from "@/errors";
import { rateIsFresh, type EurRate } from "@/rates/fresh";
import { convertAllToSatsWhenLeavesFree } from "@/wallet/leaves";

export interface StackStatus {
  /** A conversion to USD is running. */
  converting: boolean;
  /** The last conversion failed; the next try is at retryAtMs (STK-07). */
  failure: { error: string; retryAtMs: number } | null;
}

export interface StackRunner {
  /** Runs a pass now, or right after the one running. */
  kick(): void;
  /** STK-06: no conversion while a payment is prepared or sent. Returns the release. */
  hold(): () => void;
  /** STK-17: resolves when no pass is running, so a conversion already started has finished. */
  idle(): Promise<void>;
  /** STK-05: Breez reported a sync; until the first one the runner does nothing. */
  synced(): void;
  /** STK-02/STK-03: change the switch or the monthly target. */
  update(patch: { stableOn?: boolean; targetEurCents?: number }): Promise<void>;
  /** STK-13: all USD becomes sats, Stable off, and all the sats become the stack. */
  convertAllToSats(): Promise<void>;
  /** STK-14: the stack becomes 0 and Stable on; the next pass converts every sat. */
  convertAllToStable(): Promise<void>;
  stop(): void;
}

/** Most pages read back through the payment history in one pass. */
const MAX_PAGES = 20;

/** STK-05: what update and the danger-zone conversions say before the stack is set up. */
export const NOT_SYNCED_YET = "The wallet is still syncing. Try again in a moment.";

export function createStackRunner(deps: {
  wallet: WalletAdapter;
  /** When this connect started: Breez's last sync time counts only from here (STK-05). */
  connectedAtMs: number;
  onState: (s: StackState) => void;
  onStatus: (s: StackStatus) => void;
}): StackRunner {
  const { wallet } = deps;
  let running = false;
  let again = false;
  let stopped = false;
  let holds = 0;
  let failures = 0;
  let retryAtMs = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let status: StackStatus = { converting: false, failure: null };
  let rates: EurRate | null = null;
  let syncEventSeen = false;
  let minToStableSats: number | undefined;
  let minsRead = false;

  const setStatus = (s: Partial<StackStatus>) => {
    status = { ...status, ...s };
    deps.onStatus(status);
  };

  /** STK-07: nothing left to convert, so a running line or an old failure no longer applies. */
  const settle = () => {
    failures = 0;
    retryAtMs = 0;
    if (status.converting || status.failure) setStatus({ converting: false, failure: null });
  };

  const save = async (s: StackState) => {
    await writeStack(s);
    deps.onState(s);
  };

  /** STK-05: Breez's balance is current only once it has synced since this connect. */
  const synced = (bal: Balances) => syncedThisSession({ syncEventSeen, lastSyncedAtSecs: bal.lastSyncedAt, connectedAtMs: deps.connectedAtMs });

  /**
   * STK-05: the stack starts at the sats already held, with the target picked at setup if any.
   * Null until it is set up and Breez hasn't synced yet: a restored wallet shows 0 sats until then.
   */
  const load = async (bal: Balances): Promise<StackState | null> => {
    const saved = await readStack();
    if (saved) return saved;
    if (!synced(bal)) return null;
    const target = (await readSetupTarget()) ?? STACK_DEFAULT_EUR_CENTS;
    const s = initialStack({ stableOn: STABLE_DEFAULT_ON, targetEurCents: target, satsBalance: bal.sats, nowSecs: Math.floor(Date.now() / 1000) });
    await save(s);
    return s;
  };

  /** The rate is re-read at most every RATE_REFRESH_SECS. STK-04: none older than NUM-04 is used. */
  const readRates = async (): Promise<EurRate | null> => {
    if (rates && Date.now() - rates.fetchedAtMs < RATE_REFRESH_SECS * 1000) return rates;
    try {
      const [eur, usd] = await Promise.all([wallet.fiatRate("EUR"), wallet.fiatRate("USD").catch(() => undefined)]);
      rates = { eurPerBtc: eur, fetchedAtMs: Date.now(), ...(usd ? { usdPerBtc: usd } : {}) };
    } catch {
      // A failed fetch keeps the last rate, but only while it is younger than NUM-04.
    }
    // STK-04: with no current rate, sorting waits for the next pass.
    return rateIsFresh(rates, Date.now()) ? rates : null;
  };

  /** Payments at or after `from`, newest first, read page by page. */
  const paymentsSince = async (from: number): Promise<WalletPayment[]> => {
    const out: WalletPayment[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const batch = await wallet.listPayments(STACK_SORT_PAGE_SIZE, page * STACK_SORT_PAGE_SIZE);
      out.push(...batch);
      if (batch.length < STACK_SORT_PAGE_SIZE || batch.some((p) => p.timestamp < from)) break;
    }
    return out;
  };

  const once = async () => {
    if (stopped || !wallet.isConnected()) return;
    const bal = await wallet.getBalances();
    // STK-05: nothing until Breez has synced since this connect; a saved stack still shows.
    if (!synced(bal)) {
      const saved = await readStack();
      if (saved) deps.onState(saved);
      return;
    }
    const loaded = await load(bal);
    if (!loaded) return;
    let s = rollMonth(loaded, Math.floor(Date.now() / 1000));
    const r = await readRates();
    if (!r) {
      deps.onState(s);
      return;
    }
    const payments = await paymentsSince(s.sortFrom);
    const sorted = sortIncoming(s, payments, r.eurPerBtc);
    s = sorted.state;
    // The balance was read first, so a payment sorted in this pass may not be in it yet: clamp
    // and convert only in a quiet pass. STK-05: and no trim while sats are out on a payment.
    const quiet = !sorted.pending && sorted.sorted.length === 0;
    const pendingSend = payments.some((p) => p.direction === "send" && p.status === "pending");
    if (quiet && mayClamp({ holds, pendingSend })) s = clampStack(s, bal.sats);
    await save(s);
    if (!quiet && !sorted.pending) again = true; // read the balance again, then convert
    if (!quiet || holds > 0 || !r.usdPerBtc) return;
    if (!s.stableOn) return settle();
    if (Date.now() < retryAtMs) return;
    // STK-17: converts when Breez is done ("leaves-free" kicks), or once NUM-19 has passed: the
    // adapter's gate stops reporting busy then (src/wallet/leaves.ts).
    if (wallet.leavesBusy()) return;
    if (!minsRead) {
      minToStableSats = (await wallet.conversionMins()).toStableSats;
      minsRead = true;
    }
    const free = convertibleSats({ stableOn: s.stableOn, satsBalance: bal.sats, stackSats: s.stackSats, minSats: minToStableSats });
    if (free <= 0) return settle();
    setStatus({ converting: true });
    try {
      await wallet.convertToStable(free, r.usdPerBtc);
      failures = 0;
      retryAtMs = 0;
      setStatus({ converting: false, failure: null });
    } catch (e) {
      failures += 1;
      retryAtMs = Date.now() + retryDelaySecs(failures) * 1000;
      minsRead = false; // the minimum may have moved
      const error = errorMessage(e);
      // STK-07: the first failure in a row keeps "Converting…" until the retry.
      setStatus(failureShown(failures) ? { converting: false, failure: { error, retryAtMs } } : { converting: true, failure: null });
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = setTimeout(() => runner.kick(), retryAtMs - Date.now());
    }
  };

  const pass = async () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        await once();
      } while (again && !stopped);
    } catch {
      // A failed read (sync, rates, history) is retried on the next sync or payment event.
    } finally {
      running = false;
    }
  };

  /** Resolves once no pass is running. */
  const idle = async () => {
    while (running) await new Promise((res) => setTimeout(res, 100));
  };

  /** Waits for the running pass to finish, then runs `fn` with conversions held. */
  const exclusive = async <T>(fn: () => Promise<T>): Promise<T> => {
    const release = runner.hold();
    await idle();
    try {
      return await fn();
    } finally {
      release();
    }
  };

  const runner: StackRunner = {
    kick() {
      if (!stopped) void pass();
    },
    hold() {
      holds += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        holds -= 1;
        runner.kick();
      };
    },
    idle,
    synced() {
      syncEventSeen = true;
    },
    async update(patch) {
      await exclusive(async () => {
        const bal = await wallet.getBalances();
        const loaded = await load(bal);
        // STK-05: not set up yet. A new target is already saved as the setup target and is used
        // when the stack is set up; Stable on/off needs a current balance (STK-02).
        if (!loaded) {
          if (patch.stableOn !== undefined) throw new Error(NOT_SYNCED_YET);
          return;
        }
        if (patch.stableOn === true && !synced(bal)) throw new Error(NOT_SYNCED_YET);
        let s = loaded;
        // STK-02: turning Stable on never converts what is already held.
        if (patch.stableOn === true && !s.stableOn) s = { ...s, stackSats: Math.max(s.stackSats, bal.sats) };
        s = { ...s, ...(patch.stableOn !== undefined ? { stableOn: patch.stableOn } : {}), ...(patch.targetEurCents !== undefined ? { targetEurCents: patch.targetEurCents } : {}) };
        await save(s);
      });
    },
    async convertAllToSats() {
      await exclusive(async () => {
        const before = await wallet.getBalances();
        if (!synced(before) || !(await load(before))) throw new Error(NOT_SYNCED_YET); // STK-05
        await convertAllToSatsWhenLeavesFree(wallet); // STK-16/STK-17
        const bal = await wallet.getBalances();
        const s = await load(bal);
        if (s) await save({ ...s, stableOn: false, stackSats: bal.sats });
      });
    },
    async convertAllToStable() {
      await exclusive(async () => {
        const bal = await wallet.getBalances();
        const s = await load(bal);
        if (!s) throw new Error(NOT_SYNCED_YET); // STK-05
        failures = 0;
        retryAtMs = 0;
        await save({ ...s, stableOn: true, stackSats: 0 });
      });
    },
    stop() {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
    },
  };
  return runner;
}
