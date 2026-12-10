# Ballast — 05 Cash-out

The merchant turns their balance into EUR by paying their offramp. Ballast doesn't
know or care which offramp it is (zapa 2026-11-13: "any Lightning invoice").

## Flow

1. The merchant opens their offramp (Bringin, Kraken, …) and gets a Lightning invoice
   there, or a Lightning address.
2. In Ballast they tap **Cash out**, then scan or paste it (CSH-01).
3. They see the amount, the fee and what gets converted from stable (CSH-03), then tap
   **Send**.
4. The wallet pays. On success, every unbatched paid sale joins this cash-out (BEH-08).
5. The offramp sends EUR to the business IBAN by SEPA. That part happens outside our app.

## Requirements

- **CSH-01** Accepted targets: a BOLT11 invoice, or a Lightning address / LNURL-pay. Others
  are rejected with a plain message. OPEN (decide during build): on-chain addresses;
  proposed = not in the first version.
- **CSH-02** For a BOLT11 invoice that has an amount, that amount is used. For an
  amountless invoice or a Lightning address, the merchant enters EUR or taps **All**.
  **All** = the largest amount the wallet can send after fees, as reported by the SDK's
  prepare step. *Replaced by feat-cashout-amount (CA-01..CA-06, 2026-12-09): EUR or
  sats, and All keeps NUM-16 back for fees.*
- **CSH-03** Before sending, the confirm screen must show:
  - amount in sats and EUR;
  - network fee;
  - how much stable (USD) gets converted;
  - the SDK's conversion estimate.
- **CSH-04** Sending must use the SDK's prepare → send flow, with Stable Balance
  conversion as the SDK sets it up (docs/04).
  *Changed by feat-stack (2026-12-10): the cash-out pays from USD first and asks the SDK for
  that conversion itself (STK-09, STK-10). Before sending it waits for Breez's leaf
  reorganizing, and it retries once after "Failed to select leaves" (STK-16, STK-17).*
- **CSH-05** The cash-out record (docs/06) is written at `sending` and updated at
  `sent`/`failed`, so a crash mid-send still leaves a record.
- **CSH-06** The app must not suggest, rank or link to any offramp. A one-line help text
  says to get a Lightning invoice from your own exchange or offramp account. PROPOSED.
- **CSH-07** A merchant can save one or more cash-out targets that can be reused, meaning
  Lightning addresses or LNURL-pay (not one-time BOLT11 invoices), with a name. PROPOSED.

## Not in this feat

Automatic cash-out at a threshold, scheduled cash-outs, P2P sales, any offramp-specific
API.
