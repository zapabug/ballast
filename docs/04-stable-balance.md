# Ballast — 04 Stable Balance

Uses Breez SDK Stable Balance as shipped. We don't write our own conversion logic.

*Changed by feat-stack (2026-12-10): Ballast now runs Stable itself, with a monthly stack.
STB-01, STB-02 and STB-03 are replaced by STK-01..STK-08. STB-04, STB-05 and STB-07 stay.*

## What the SDK does (read from source, 2026-11-12)

- Once the sats balance is ≥ `threshold_sats`, it converts the **whole** sats balance to
  the configured stable token (USDB).
- It also converts each incoming payment that's above the protocol minimum.
- When a send needs more sats than the wallet has, it converts stable back to sats for
  that payment.
- Turning it off converts the stable balance back to sats.
- A failed conversion is retried at 30 s, doubling up to 1 h.

## Requirements

- **STB-01** New wallets have Stable Balance **on** (NUM-08).
- **STB-02** At setup, the merchant sets the threshold in EUR. The app converts it to sats
  at the current rate and stores sats (NUM-09). If the value is below the SDK protocol
  minimum, the app shows that the minimum will be used.
  - OPEN (decide during build): the prefilled EUR value on the setup screen. Proposed = the
    protocol minimum converted to EUR, rounded up to the next whole euro.
- **STB-03** Settings let the merchant change the threshold and turn Stable Balance on or
  off. Turning it off must warn: "Your dollar balance will be converted back to bitcoin."
- **STB-04** The balance screen shows:
  - the stable balance in USD, with an approximate EUR value;
  - the sats balance, with its EUR value;
  - the rate's time.
- **STB-05** The app must show the SDK's conversion events: pending, completed, failed,
  refund needed, refunded. A failed conversion shows its retry time. The app never hides a
  failure.
- **STB-06** The stable token is configured by its token identifier in
  `src/config/numbers.ts`, with the label "USD". OPEN (decide during build): the exact
  USDB mainnet identifier, copied from Breez's docs when M3 starts (the source and date
  sit beside it in `src/config/numbers.ts`).
- **STB-07** The app must not claim the stable balance is euros, insured or risk-free. A
  one-line note in settings says: "Held as USDB, a dollar token issued by Brale. Swaps run
  through Flashnet." PROPOSED wording.

## Not in this feat

A "keep X sats, stabilize the rest" reserve (since built as the monthly stack, feat-stack), a
EUR stablecoin, holding USDT/USDC directly.
