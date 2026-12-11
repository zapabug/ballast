# Ballast — 02 Behavior model

## Hard rules (never broken)

- **HR-01 Non-custodial.** The seed is generated and stored only on the merchant's device.
  It must never be sent to any server, logged, put in analytics, or included in a CSV.
- **HR-02 No money path through us.** No server of ours exists in the payment or cash-out
  flow (ARC-05).
- **HR-03 No fee.** The wallet charges 0%. Breez partner-fee options stay off.
- **HR-04 No mock data.** No fake balances, payments, rates or ledger lines, in the app or
  in tests that claim to show real behaviour. Tests that need money use real sats in small
  amounts (NUM-12).
- **HR-05 Software only.** The app must not match buyers and sellers, hold escrow, or move
  money for anyone but the merchant who holds the keys. (This keeps the non-CASP position:
  docs/00, riskiest assumption 1.)
- **HR-06 Backup first.** A wallet can't receive a payment until the merchant has
  confirmed the 12-word backup (docs/07).
- **HR-07 No telemetry.** No analytics, crash reporting or tracking calls.
- **HR-08 Numbers live here.** Every number in the code comes from `src/config/numbers.ts`,
  which mirrors the table below. If they disagree, this doc wins.
- **HR-09 Secrets stay out of git.** `.env` and any key material are never committed.

## States

### Wallet

`none` → (create | restore) → `backup-pending` → (words confirmed) → `ready`

- **BEH-01** On `restore`, the wallet goes straight to `ready`: the words were just typed,
  which proves the backup.
- **BEH-02** In `backup-pending`, the POS and receive screens are blocked (HR-06).

### Sale (one POS charge)

`draft` → `invoiced` → `paid` | `expired` | `cancelled`

- **BEH-03** `invoiced`: a Lightning invoice exists for the sats amount, and the rate used
  is saved on the sale.
- **BEH-04** `paid` comes only from the wallet's own payment event or payment lookup.
  Never from the customer's screen, a timer or a button press.
- **BEH-05** `expired`: the invoice expiry (NUM-02) passed with no payment. An expired
  sale stays in the ledger, marked expired, and is excluded from totals.
- **BEH-06** `cancelled`: the merchant closed the invoice before payment. Same handling as
  expired.
- **BEH-07** A payment that arrives after `expired` or `cancelled` must still be recorded
  as `paid`, with a "late" flag. Money is never ignored.

### Cash-out

`draft` → `sending` → `sent` | `failed`

- **BEH-08** A cash-out batch covers all `paid` sales with no cash-out id, at the moment
  the cash-out reaches `sent`.
- **BEH-09** A `failed` cash-out assigns no sales. Its error is shown and recorded.

## Numbers

| ID | What | Value | Status |
|---|---|---|---|
| NUM-01 | Rate source | Breez SDK fiat rates (EUR) | settled (zapa) |
| NUM-02 | Invoice expiry | 300 s | PROPOSED (matches justworks-business default) |
| NUM-03 | Rate refresh while the POS screen is open | every 60 s | PROPOSED |
| NUM-04 | Max rate age to create an invoice | 600 s; older → charge blocked with "no current rate" | PROPOSED |
| NUM-05 | Sats rounding | EUR × sats-per-EUR, rounded **up** to a whole sat | PROPOSED |
| NUM-06 | Smallest charge | €0.10 | PROPOSED |
| NUM-07 | Largest charge | OPEN (decide during build); proposed = none of our own, SDK/LSP limits apply | OPEN |
| NUM-08 | Stable Balance default | on | settled (zapa) |
| NUM-09 | Stable threshold | *Replaced by NUM-17 (feat-stack, 2026-12-10): Ballast runs Stable itself.* Was: set by the merchant at setup, in EUR, stored as sats at that day's rate; floor = SDK protocol minimum | replaced |
| NUM-10 | Stable slippage | SDK default (10 bps) | PROPOSED |
| NUM-11 | Wallet fee | 0% | settled (zapa) |
| NUM-12 | Max sats per manual test payment | 5,000 sats | PROPOSED |
| NUM-13 | Ledger time zone | Atlantic/Madeira, written as ISO 8601 with offset | PROPOSED |
| NUM-14 | Money in the ledger | EUR as integer cents, sats as integers, rate as EUR per BTC with 2 decimals | PROPOSED |
| NUM-15 | Backup words | 12 (BIP-39) | PROPOSED (matches the staff wallet in justworks-business) |
| NUM-16 | Cash-out **All** reserve | 5% of the balance kept back for the network fee and the stable conversion (feat-cashout-amount, CA-03) | settled (zapa 2026-12-09) |
| NUM-17 | Monthly stack | the EUR value of payments kept as sats each month; set at setup, prefilled €0 (0 = everything stable), changeable in Settings (feat-stack, STK-03) | settled (zapa 2026-12-10) |
| NUM-18 | Conversion retry after a failure | 30 s, doubling, at most 1 h; the first failure in a row isn't shown, from the second it is (feat-stack, STK-07) | retry PROPOSED (Breez's own schedule); quiet first failure settled (zapa 2026-12-10) |
| NUM-19 | Longest wait for Breez's leaf reorganizing before a payment or a conversion | 60 s from when it started, then pay or convert anyway (feat-stack, STK-16, STK-17) | PROPOSED |
| NUM-20 | Opening animation | at most 2.4 s (feat-design-pass, DES-08; zapa 2026-12-11: twice as slow) | PROPOSED |
| NUM-21 | Paid and Sent animations | at most 0.9 s each (feat-design-pass, DES-09, DES-10) | PROPOSED |
| NUM-22 | Tick vibration on a POS key (Android) | 10 ms (feat-design-pass, DES-11) | PROPOSED |
| NUM-23 | Business name reads "Copied ✓" after a tap | 1.5 s (feat-design-pass, DES-07) | PROPOSED |
| NUM-24 | Blink of the "/" before the description's placeholder | 530 ms on, 530 ms off (feat-design-pass, DES-04) | PROPOSED |
| NUM-25 | Highest fee for an auto-withdraw | 2% of the sats sent; above it, it waits (feat-auto-withdraw, AW-04) | PROPOSED |
| NUM-26 | Recommended smallest auto-withdraw amount, and the field's starting value | €150 (feat-auto-withdraw, AW-01) | settled (zapa 2026-12-11) |

## Implementation limits

Numbers the code needs that aren't money or behaviour rules: how often, how many, how long.
They live in `src/config/numbers.ts` like the NUM rows. PROPOSED unless marked.

| ID | What | Value |
|---|---|---|
| LIM-01 | How often stored invoiced sales are checked for expiry and payments | every 15 s |
| LIM-02 | Recent wallet payments matched against open sales when reconciling | 200 |
| LIM-03 | Page size when reading the payment history to rebuild sales (LED-09) | 100 |
| LIM-04 | Page size when reading the payment history to sort payments into the stack (STK-04) | 50 |
| LIM-05 | Most pages read in one stack pass (STK-04) | 20 |
| LIM-06 | Times a conversion quote is scaled down before the conversion waits for the next run (STK-06) | 3 |
| LIM-07 | Most digits on the POS keypad (€9,999,999.99; NUM-07 is still OPEN) | 9 |
| LIM-08 | Vibration when a sale is paid, where the device supports it (POS-06) | 200 ms |
| LIM-09 | Recent payments read for the conversion status on the wallet screen (STB-05) | 20 |
