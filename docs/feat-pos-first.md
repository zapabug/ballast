# Ballast — feat: open into the POS, PIN as the admin gate

Status: decided by zapa 2026-12-09, built the same session, not committed yet.

zapa's words: "always open into pos and code is used for admin setting etc … only thing
pre pin is creating invoice and receiving payment and starting new one all else locked."

## What the app does now

- **PIN-01** With a wallet on the device the app opens straight into the POS. There is
  no launch PIN and no launch `locked` state; the wallet opens and connects by itself.
  First run still goes through setup, and `backup-pending` still shows the words before
  anything else (HR-06).
- **PIN-02** Never asks for the PIN: the charge flow — keypad → invoice → paid → new
  sale — and Receive sats (it creates an invoice). POS-10 still applies: no balance on
  the POS. *(zapa: if Receive sats should be behind the PIN too, it's one wrap.)*
- **PIN-03** Everything else asks for the PIN once per session, before the screen shows
  anything: Wallet home (balance), Ledger, Cash out, Send, Settings.
- **PIN-04** The PIN is still chosen at setup (KEY-02), still 6 digits. A wrong PIN at
  the gate shows "Wrong PIN" and keeps the screen closed. One right PIN opens every
  admin screen until the app is closed; there is no lock button in the MVP.
- **PIN-05 (web)** The words are sealed with a device key kept in this browser; the PIN
  is kept as a sealed verifier for the gate (same PBKDF2 cost as before, paid at the
  gate instead of at launch). Accepted tradeoff (zapa, 2026-12-09): at rest in the
  browser the words are no longer PIN-encrypted. They still never leave the device
  (HR-01) and never reach logs (HR-07).
- **PIN-06 (Android)** Storage unchanged: the seed stays in the Android Keystore, the
  salted PIN hash beside it, the gate checks the hash.
- **PIN-07** Show backup words sits behind the gate, so Settings asks only for the tap;
  Android still asks for device unlock first (KEY-04's Android half). KEY-04's web half
  is now PIN-03's gate.
- **PIN-08** A wallet created before this change (web, sealed with the PIN) asks for its
  PIN once on the old Unlock screen, re-seals itself with a device key, and never asks
  again. Android vaults don't need this; nothing on Android changes at launch.

## Not changing

- Setup still asks for a PIN (KEY-02), the backup check (KEY-03), the KEY-05/06/07/08
  notices, and the first-run screens.
- The POS shows no balance (POS-10); the POS is blocked before the backup check (HR-06,
  BEH-02).
- No seed word in storage in plain text or in any request (HR-01/HR-07, M1-EC7).

## Verify

- `npm test`, `npx tsc --noEmit`, `npx expo lint`.
- e2e M1: reload opens into the POS by itself; the gate refuses a wrong PIN and opens
  on the right one; the words are behind the gate (PIN-03/PIN-04/PIN-07).
- e2e M5: the ledger is behind the gate now; the test enters the PIN once.
- e2e M2 unchanged (POS only, PIN-free).
