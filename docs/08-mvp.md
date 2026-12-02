# Ballast — 08 MVP milestones

Web (PWA) first, Android second. Each milestone ends with machine checks plus a check by
zapa on a real device with real sats (NUM-12). A milestone is `[x]` only after zapa
confirms it.

## M1: Wallet core on web

Expo project, pinned versions (ARC-01), Breez WASM behind `WalletAdapter` (ARC-03),
create/restore/backup (docs/07), balances, receive to an invoice, send to an invoice.

- **M1-EC1** `npx tsc --noEmit` and lint pass, and the web build completes. *(machine)*
- **M1-EC2** The Breez SDK connects on mainnet in the web build, or ARC-02's fallback is
  triggered and reported to zapa. *(machine + report)*
- **M1-EC3** Create wallet → backup check → `ready`. The receive screen is blocked before
  the check passes (HR-06). *(user)*
- **M1-EC4** Receive 1,000 sats from another wallet; the balance updates. *(user)*
- **M1-EC5** Send 500 sats to an invoice from another wallet; the balance updates.
  *(user)*
- **M1-EC6** Restore the same 12 words in a second browser; the balance matches.
  *(user)*
- **M1-EC7** A grep of the source and the network log shows the seed is never sent or
  logged (HR-01). *(machine)*

## M2: POS on web

docs/03: keypad, label, rate, invoice QR, countdown, paid screen, cancel. A sale is
written to the ledger on each state change.

- **M2-EC1** A unit test of the EUR → sats conversion uses a rate fixture taken from a
  real SDK response saved during M1 (not invented). Rounding follows NUM-05.
  *(machine)*
- **M2-EC2** Charge €0.50 "Coffee", pay from another phone, and the paid screen appears.
  The ledger line has the label, cents, sats, rate, rate time and payment hash.
  *(user + machine read of the ledger)*
- **M2-EC3** Let an invoice expire; the sale shows `expired` and isn't in the day's total.
  *(user)*
- **M2-EC4** With the rate older than NUM-04, Charge is blocked with "No current rate".
  *(machine, by injecting the real fetch's failure)*

## M3: Stable Balance

docs/04: threshold at setup, on by default, settings toggle, USD/EUR display, conversion
events.

- **M3-EC1** After a sale above the threshold, the sats move to the USD balance and the
  completed event shows. *(user)*
- **M3-EC2** A threshold below the protocol minimum shows "minimum will be used".
  *(user)*
- **M3-EC3** Turning Stable off converts back to sats, after the warning. *(user)*

## M4: Cash-out

docs/05: scan/paste a BOLT11 invoice or Lightning address, EUR / All, confirm screen,
send, batch.

- **M4-EC1** Pay a real offramp invoice (Bringin or Kraken) for a small amount from a
  stable balance. The confirm screen shows the conversion. *(user)*
- **M4-EC2** After `sent`, all earlier paid sales carry that `cashout_id` (BEH-08).
  *(machine read of the ledger)*
- **M4-EC3** zapa confirms EUR arrived at the bank (or the exchange's EUR balance), with
  the amount and the time it took noted in build.md. *(user)*
- **M4-EC4** A failed send (e.g. an expired invoice) records `failed` and batches no
  sales. *(user)*

## M5: Ledger and CSV export

docs/06: list, filters, totals check, two CSVs, restore rebuild.

- **M5-EC1** The exported CSV headers match docs/06 exactly. *(machine)*
- **M5-EC2** The CSV contains no seed, keys or full invoices (LED-08). *(machine)*
- **M5-EC3** The totals check shows sales vs cash-out EUR, and the drift. *(user)*
- **M5-EC4** Restoring on a fresh browser rebuilds paid sales from invoice descriptions
  (LED-09). *(user)*
- **M5-EC5** zapa shows the CSV to an accountant and records the answer. *(user;
  may stay open without blocking M6)*

## M6: Android hardening

The same app as a native Android build: Breez React Native binding behind the same
adapter, seed in the Keystore, share-sheet export, APK.

- **M6-EC1** The Android build completes; the APK installs on zapa's phone. *(machine +
  user)*
- **M6-EC2** M1-EC3..EC6, M2-EC2, M3-EC1 and M4-EC1 pass again on Android. *(user)*
- **M6-EC3** The seed is stored in Keystore-backed storage, and Show backup words needs
  device unlock (KEY-04). *(user + code read)*
- **M6-EC4** Zapstore release: OPEN (decide during build; needs zapa's signing key and
  Zapstore account).

## Later (not MVP)

- Lightning address for remote payments.
- "Keep X sats" reserve.
- Automatic cash-out.
- P2P sales.
- iOS.
- Integration with Just Works (e.g. as a rail in justworks-business): specced in
  `docs/feat-justworks-ballast.md`.
