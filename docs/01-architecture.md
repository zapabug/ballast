# Ballast — 01 Architecture

## Stack

| Layer | Choice | Status |
|---|---|---|
| App framework | Expo (React Native), TypeScript, one codebase | settled (zapa 2026-11-13) |
| First target | Web, installable as a PWA | settled |
| Second target | Android (APK, then Zapstore) | settled |
| iOS | not built | settled (zapa: no iOS) |
| Wallet | Breez SDK, Spark implementation | settled |
| Wallet binding, web | Breez SDK WASM package | PROPOSED; exact package verified in M1 |
| Wallet binding, Android | Breez SDK React Native package | PROPOSED; verified in M6 |
| Licence | MIT | settled |

- **ARC-01** Versions must be pinned to exact numbers (no `^`/`~`) in `package.json`
  when M1 starts; `package.json` and `package-lock.json` are the record. OPEN (decide during build): which Expo SDK
  and Breez SDK versions; proposed default = latest stable release on the day M1 starts.
- **ARC-02** If the Breez WASM package can't run inside the Expo web build (Metro bundler,
  WASM loading), M1 stops and the fallback is decided with zapa. OPEN (decide during
  build); proposed fallback = a plain Vite + TS PWA for the web target, keeping the same
  `wallet/` adapter interface.

## Module layout (PROPOSED)

```
app/                 screens (Expo Router)
  pos/               keypad, invoice QR, paid screen        → docs/03
  balance/           balances, stable toggle, monthly stack → docs/04, feat-stack
  cashout/           scan/paste target, amount, confirm     → docs/05
  ledger/            list + CSV export                      → docs/06
  setup/             create / restore / backup words        → docs/07
src/
  wallet/            WalletAdapter interface + implementations
    adapter.ts       the interface (ARC-03)
    breez.web.ts     Breez WASM
    breez.native.ts  Breez React Native
  ledger/            sale + cash-out records, storage adapter
  rates/             EUR rate via the wallet adapter
  config/numbers.ts  every number from docs/02, nothing else invents one
```

- **ARC-03** All wallet calls must go through one `WalletAdapter` interface (init,
  balances, createInvoice, pay, fiatRates, stableBalance settings, payment events). No
  screen may import a Breez package directly. This keeps the wallet layer swappable.
- **ARC-04** Platform code is split by Expo's `.web.ts` / `.native.ts` file suffix, not
  by runtime `if` checks.
- **ARC-05** There must be no backend server of ours. The app talks only to the Breez SDK
  (and, through it, the Spark operators, Breez's API and Flashnet) and to the cash-out
  target the merchant enters.

## Data flow

```
Customer wallet ──Lightning──▶ Ballast (Spark, merchant keys)
                                   │  Ballast's stack runner (feat-stack): sats above
                                   │  the monthly stack → USDB, via the SDK
                                   ▼
                              USDB balance
                                   │  Cash-out: pay merchant-entered invoice
                                   │  (USD first: the SDK converts USDB → sats as needed)
                                   ▼
                     Offramp (Bringin / Kraken / …) ──SEPA──▶ Business IBAN
Ledger (device): sale lines + cash-out batches ──CSV──▶ accountant
```

## Storage

- **ARC-06** The seed (12 words) is stored only on the device. On web it's encrypted
  browser storage; on Android, the Android Keystore. Details in docs/07.
- **ARC-07** The ledger lives on the device behind a storage adapter: IndexedDB on web,
  SQLite on Android (PROPOSED). Format in docs/06.
- **ARC-08** The Breez SDK keeps its own wallet data directory. The app doesn't read or
  write it directly.

## Config and secrets

- **ARC-09** The Breez API key can come from the environment at build time (`.env`, never
  committed). It ends up inside the app bundle, as with any Breez app; that's expected and
  it isn't a user secret. A build without one asks the merchant for their own key at setup
  and stores it as a device setting (feat-first-run FR-03..FR-07).
