// Every number the app uses, mirrored from docs/02-behavior-model.md (HR-08).
// If this file and docs/02 disagree, docs/02 wins and this file is wrong.

/** NUM-01 Rate source. */
export const RATE_SOURCE = "breez" as const;
/** NUM-02 Invoice expiry, seconds. */
export const INVOICE_EXPIRY_SECS = 300;
/** NUM-03 Rate refresh while the POS screen is open, seconds. */
export const RATE_REFRESH_SECS = 60;
/** NUM-04 Max rate age to create an invoice, seconds. */
export const RATE_MAX_AGE_SECS = 600;
/** NUM-06 Smallest charge, EUR cents. */
export const MIN_CHARGE_EUR_CENTS = 10;
/** NUM-08 Stable default for a new wallet (Ballast's own switch since feat-stack, STK-02). */
export const STABLE_DEFAULT_ON = true;
/** NUM-10 Stable slippage, basis points (SDK default). */
export const STABLE_MAX_SLIPPAGE_BPS = 10;
/** NUM-11 Wallet fee, percent. */
export const WALLET_FEE_PERCENT = 0;
/** NUM-13 Ledger time zone. */
export const LEDGER_TIME_ZONE = "Atlantic/Madeira";
/** NUM-15 Backup words. */
export const BACKUP_WORD_COUNT = 12;
/** NUM-16 Cash-out "All" keeps this share of the balance back for the network fee and the stable conversion, percent. */
export const CASHOUT_ALL_RESERVE_PERCENT = 5;
/** NUM-17 Monthly stack prefilled at setup, EUR cents (0 = everything comes in as stable). */
export const STACK_DEFAULT_EUR_CENTS = 0;
/** NUM-18 First retry after a failed conversion, seconds; doubles after each failure. */
export const CONVERSION_RETRY_FIRST_SECS = 30;
/** NUM-18 Longest wait between conversion retries, seconds. */
export const CONVERSION_RETRY_MAX_SECS = 3600;
/** NUM-18 / STK-07 Failures in a row that stay quiet ("Converting…") before the failure shows. */
export const CONVERSION_QUIET_FAILURES = 1;
/** NUM-19 / STK-16 Longest wait for Breez's leaf reorganizing before a payment, seconds; then pay anyway. */
export const LEAVES_WAIT_MAX_SECS = 60;

/** KEY-03 Word positions asked in the backup check. */
export const BACKUP_CHECK_WORDS = 3;
/** KEY-02 Web seed encryption: PBKDF2-SHA256 iterations. */
export const PIN_KDF_ITERATIONS = 600_000;
/** KEY-02 PIN length (OPEN in docs; proposed default 6). */
export const PIN_LENGTH = 6;
/** POS-02 Item label max length. */
export const LABEL_MAX_CHARS = 40;

/** LIM-01 How often stored invoiced sales are checked for expiry and payments, seconds. */
export const LEDGER_SWEEP_SECS = 15;
/** LIM-02 How many recent wallet payments are matched against open sales when reconciling. */
export const RECONCILE_PAYMENT_LIMIT = 200;

/** STB-06 The stable token: USDB on mainnet, id copied from Breez's Stable Balance docs on 2026-11-13. */
export const STABLE_TOKEN_ID = "btkn1xgrvjwey5ngcagvap2dzzvsy4uk8ua9x69k82dwvt5e7ef9drm9qztux87";
/** STB-06 What the merchant sees. */
export const STABLE_DISPLAY_LABEL = "USD";

/** LIM-03 / LED-09: page size when reading the wallet's payment history to rebuild sales. */
export const RESTORE_PAGE_SIZE = 100;
/** LIM-04 / STK-04: page size when reading the wallet's payment history to sort new payments into the stack. */
export const STACK_SORT_PAGE_SIZE = 50;
/** LIM-05 / STK-04: most pages read back through the payment history in one stack pass. */
export const STACK_SORT_MAX_PAGES = 20;
/** LIM-06 / STK-06: times a quote is scaled down before the conversion waits for the next run. */
export const CONVERSION_QUOTE_TRIES = 3;
/** LIM-07 Most digits on the POS keypad: 9,999,999.99 EUR (NUM-07, the largest charge, is OPEN). */
export const KEYPAD_MAX_DIGITS = 9;
/** LIM-08 / POS-06: vibration when a sale is paid, milliseconds. */
export const PAID_VIBRATION_MS = 200;
/** LIM-09 / STB-05: recent payments read for the conversion status on the wallet screen. */
export const CONVERSION_STATUS_LOOKBACK = 20;

// feat-design-pass (docs/02 NUM-20..24).
/** NUM-20 / DES-08: the opening animation, at most, milliseconds. */
export const OPENING_MAX_MS = 2400;
/** NUM-21 / DES-09, DES-10: the Paid and the Sent animations, each at most, milliseconds. */
export const PAYMENT_ANIMATION_MAX_MS = 900;
/** NUM-22 / DES-11: the tick vibration on a POS key (Android), milliseconds. */
export const KEY_TICK_MS = 10;
/** NUM-23 / DES-07: how long the business name reads "Copied ✓" after a tap, milliseconds. */
export const COPIED_FEEDBACK_MS = 1500;
/** NUM-24 / DES-04: the blink of the "/" after the description's placeholder, each phase, milliseconds. */
export const HINT_BLINK_MS = 530;
// feat-auto-withdraw (docs/02 NUM-25).
/** NUM-25 / AW-04: the highest fee for an auto-withdraw, percent of the sats sent; above it, it waits. */
export const AUTO_WITHDRAW_MAX_FEE_PERCENT = 2;
/** NUM-26 / AW-01: the recommended smallest auto-withdraw amount, and the field's starting value, euro cents. */
export const AUTO_WITHDRAW_RECOMMENDED_EUR_CENTS = 15_000;
