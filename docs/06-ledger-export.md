# Ballast — 06 Ledger and export

The ledger is what Swiss Bitcoin Pay gave merchants and a plain wallet doesn't. It lets
the accountant match "this €47 deposit" to "these 14 coffees".

## Records

### Sale

| Field | Type | Notes |
|---|---|---|
| `sale_id` | string | UUID |
| `created_at` | ISO 8601 | NUM-13 |
| `label` | string | may be empty (POS-02) |
| `amount_eur_cents` | int | NUM-14 |
| `sats` | int | |
| `rate_eur_per_btc` | decimal(2) | the rate used for this sale |
| `rate_time` | ISO 8601 | timestamp of that rate |
| `rate_source` | string | `breez` (NUM-01) |
| `payment_hash` | hex | from the invoice |
| `status` | enum | draft, invoiced, paid, expired, cancelled (docs/02) |
| `late` | bool | BEH-07 |
| `paid_at` | ISO 8601 | from the payment event |
| `cashout_id` | string | empty until batched (BEH-08) |

### Cash-out

| Field | Type | Notes |
|---|---|---|
| `cashout_id` | string | UUID |
| `created_at` | ISO 8601 | |
| `target_kind` | enum | bolt11, lightning_address, lnurl, onchain (feat-auto-withdraw: an auto-withdraw, which batches no sales) |
| `target_label` | string | the saved target's name, or the first 12 + last 6 characters of the invoice |
| `amount_sats` | int | |
| `amount_eur_cents` | int | at the rate at send time |
| `rate_eur_per_btc` | decimal(2) | |
| `fee_sats` | int | from the SDK |
| `stable_converted_usd_cents` | int | 0 if nothing was converted |
| `payment_hash` | hex | |
| `status` | enum | draft, sending, sent, failed |
| `error` | string | for failed |

- **LED-01** Records are append-plus-status-update only. A sale or cash-out is never
  deleted.
- **LED-02** The ledger is stored on the device (ARC-07).
- **LED-03** Ledger list: newest first, filterable by day and by cash-out. It shows the
  day's paid total in EUR and the count.

## CSV export

- **LED-04** Export writes two CSV files, `sales-<from>-<to>.csv` and
  `cashouts-<from>-<to>.csv`, with exactly the fields above as columns in that order.
  The merchant picks a date range; the default is the current month.
- **LED-05** UTF-8, comma separator, `.` as the decimal point, a header row, and EUR
  written as `12.34` (from cents). OPEN (decide during build): whether accountants in
  Portugal need semicolons and `,` decimals; proposed = add a "Portuguese format"
  switch once zapa asks an accountant.
- **LED-06** On web, export downloads the files. On Android, it opens the share sheet.
- **LED-07** Totals check: the sum of `amount_eur_cents` for paid sales with a given
  `cashout_id` is shown next to that cash-out's EUR amount. Rate drift between sale time
  and cash-out time is shown as the difference, never hidden.
- **LED-08** The CSV must never contain the seed, API keys or full invoices (HR-01).

## Restore

- **LED-09** On restore from the 12 words, the app rebuilds paid sales from the wallet's
  payment history: label and EUR from the invoice description (POS-05), sats and time from
  the payment. The rate field becomes EUR ÷ sats, and `rate_source` is set to
  `restored`. Expired or cancelled sales and cash-out labels can't be rebuilt. That's
  accepted.
