# Ballast — feat: the monthly stack, cash-out from USD first, and a danger zone

Status: asked for by zapa 2026-12-09/10 for shipping Ballast as a standalone merchant wallet.
Branch `feat/standalone-stack`. What zapa settled is marked *(zapa)*. Everything else is
Claude's proposal and needs zapa's yes.

zapa's words: "the stable threshold handled by Ballast, not Breez"; "the threshold should be
monthly, how much sats to stack per month in EUR value"; "the first payment of the month comes
as sats, but it might be 50$, thus that stays as sats and Ballast switches to USDB"; "cashout
is USD first"; "that's the balance the business needs to stay in business, sats are tip jar,
parallel economy"; "a red option with buttons for logout, convert all balances, and any other
drastic settings".

## Why

- The USD balance keeps the business running. The sats are a tip jar, kept as bitcoin on
  purpose *(zapa)*.
- Breez's Stable Balance can't keep a tip jar. Read from the SDK 0.28.4 source
  (`stable_balance/mod.rs`):
  - While it is on, it converts **every** incoming payment above the protocol minimum, on
    its own.
  - Its threshold only controls a second sweep, of the **whole** sats balance.
  - So with Breez's Stable on, no sats stay sats.
- Turning Breez's Stable off in its settings converts all the USD back to bitcoin. Starting
  the SDK **without** a Stable config converts nothing: a missing config never queues that
  conversion. That is how Ballast leaves it.
- The SDK supports a conversion inside the wallet. You send to your own Spark address with a
  conversion (`ConversionPurpose::SelfTransfer` in the SDK). Ballast uses this to convert
  exactly what it chooses.

## Part A — Ballast runs Stable, with a monthly stack

- **STK-01** Ballast starts the Breez SDK with no Stable Balance config, so Breez never
  converts anything by itself. STB-01, STB-02 and STB-03 (docs/04) are replaced by
  STK-02..STK-08. STB-04, STB-05 and STB-07 stay.
- **STK-02** **Stable** is Ballast's own switch, saved on the device.
  - New wallets start with it on (NUM-08).
  - **On:** payments past the month's stack come in as stable (USD).
  - **Off:** every payment stays sats.
  - Turning it on or off never converts what is already held. That is what the danger zone
    is for (STK-13, STK-14).
- **STK-03** **Monthly stack.** It is the euro amount of payments the merchant keeps as sats
  each month.
  - Setup asks "How much to keep as bitcoin each month?", prefilled with €0 *(zapa)*. €0
    means everything comes in as stable.
  - It can be changed in Settings at any time (NUM-17).
- **STK-04** **Which payments stack.** Ballast sorts each incoming bitcoin payment once, in
  the order they arrived. That covers POS sales, Receive and the Lightning address, but not
  conversions or token payments.
  - If Stable is off, it goes to the stack.
  - If this month's stacked total is below the target, it goes to the stack. The whole
    payment stacks, even if it crosses the target *(zapa)*, and the month's total rises by
    its euro value.
  - Otherwise it comes in as stable *(zapa)*.
  - The euro value is the sats at the current EUR rate when sorted. If the rate is older
    than NUM-04, sorting waits.
  - The month is the calendar month in Atlantic/Madeira (NUM-13), taken from the payment's
    time. A new month starts at €0.
- **STK-05** **The stack**, in sats, is saved on the device.
  - It never exceeds the sats balance. When sats are spent (Send, or a cash-out that dips
    into the stack), the stack drops to match.
  - The first time this feat runs on a wallet, the stack is set to the sats it already holds.
    Only payments after that moment are sorted, so nothing already held is converted. A
    restored wallet starts the same way.
  - Ballast sets up the stack, trims it to the sats balance and converts only after Breez has
    synced once since the app opened *(zapa 2026-12-10, audit fixes)*. Until then Breez's
    balance can be out of date: a restored wallet reports 0 sats until its first sync.
  - The stack isn't trimmed while a payment is being made or a sent payment is still pending:
    the sats balance drops for a while and comes back if the payment fails.
- **STK-06** **Converting.** Ballast converts the sats above the stack to USD when:
  - Stable is on;
  - the wallet is connected;
  - the amount above the stack is at least the SDK's conversion minimum
    (`fetchConversionLimits`).

  When it runs:
  - It checks after each sorted payment, on each sync, and when a setting changes.
  - It uses a conversion inside the wallet (a self-transfer, above).
  - It reads the SDK's quote first. A conversion that would need more sats than the amount
    above the stack, less NUM-10, is scaled down, so it never takes from the stack.
  - Sats left over wait for the next run.
  - It pauses while a cash-out or a send is being prepared or sent.
- **STK-07** **Status** (keeps STB-05). The balance screen shows a conversion while it runs,
  when it's done, and when it failed, with the time of the next try. A failed conversion is
  retried after NUM-18. The first failure in a row is quiet *(zapa 2026-12-10)*: the screen
  keeps showing the conversion as running until the retry, because right after a payment
  Spark can still be settling it ("Failed to select leaves"), and the retry clears it. From
  the second failure in a row, the failure and the next try are shown. If nothing is left to
  convert by the retry (Stable off, or the stack covers the sats), the running line goes.
- **STK-08** Sorting and converting run only while Ballast is open: only the device's keys
  can sign. Payments that arrive while it is closed are sorted and converted the next time
  it opens, by the time they arrived.

## Part B — Cash-out pays from USD first

- **STK-09** Cash-out pays from the USD balance first *(zapa)*. The SDK converts the USD the
  payment needs and pays, and the sats aren't touched. The confirm screen shows the
  conversion, as in CSH-03.
- **STK-10** If there isn't enough USD, it uses USD first and then the stack, with a warning
  *(zapa)*:
  - **No USD:** the payment comes from sats. If it takes from the stack, the confirm screen
    adds "Uses N sats from your stack."
  - **Some USD, not enough:** Continue opens one more step: "Your USD (≈ €X) isn't enough.
    Ballast turns all of it into sats first, then pays the rest from your stack (about N
    sats)."
    - **Turn USD into sats and continue** converts it and then shows the usual confirm
      screen with the stack line.
    - If the merchant cancels after that, the extra sats go back to USD on the next run
      (STK-06), and that costs a conversion fee. The screen says so.
    - The cash-out record's `stable_converted_usd_cents` counts the USD converted in this
      step.
  - **All** (CA-03) stays the whole balance, sats and USD, less NUM-16. So All uses the
    stack, with the warning.
- **STK-11** **Send** (paying an invoice from the wallet) pays from sats. If the sats don't
  cover it, it pays from USD, which is what Breez did before this feat.

## Part C — Danger zone

- **STK-12** Settings ends with a section titled in red: **Danger zone**. Each button there
  needs a second, red confirm that says what will happen *(zapa: Log out, Convert all USD
  to sats, Convert all sats to USD)*.
- **STK-13** **Convert all USD to sats** turns the whole USD balance into sats, turns Stable
  off, and makes all the sats the stack.
  - The confirm says: "All your USD (≈ €X) becomes sats. New payments stay sats until you
    turn Stable on again."
  - Below the SDK's minimum for converting USD, it says the amount is too small.
- **STK-14** **Convert all sats to USD** sets the stack to 0 and turns Stable on. Every sat,
  the stack included, is then converted (STK-06).
  - The confirm says: "All your sats (N ≈ €X), your stack included, become USD."
  - The month's stacked total is kept, so the stack refills only up to this month's target.
- **STK-15** **Log out** removes the wallet from this device *(zapa: the 3-word check, the
  CSV, then wipe it all)*:
  1. A warning: "Your money stays with your 12 words. Without them it is gone for good."
  2. The KEY-03 check: 3 random words. A wrong answer says "Those words don't match. Write
     down your backup words first (Settings > Backup words)." The words aren't shown on
     this screen.
  3. **Export CSV** (all sales and cash-outs, every date, the LED-04 files) or **Skip**.
  4. A red **Log out and delete** button. It disconnects and deletes everything Ballast
     keeps on this device: the seed, the PIN, the ledger, every setting (the stack, saved
     cash-out addresses, the saved Breez API key) and Breez's local wallet data.
  5. The app returns to the first screen (Create or Restore).

## Part D — Paying while Breez reorganizes the wallet *(zapa 2026-12-10)*

After every payment, sent or received, Breez reorganizes the wallet's sats ("leaves") in the
background. While it runs, those sats can't be spent, and a payment fails with "Failed to
select leaves". A sale, the conversion after it, and a cash-out from USD (which turns USD into
sats first) each set one off, so on the first phone test both a conversion and a cash-out hit
it.

- **STK-16** Before every payment Ballast makes (a cash-out, a Send, a conversion of the sats
  above the stack, and the two danger-zone conversions), it waits until Breez reports the
  reorganizing is done, at most NUM-19. The cash-out and Send screens say "Finishing the last
  payment…" while it waits (the danger-zone buttons stay busy). Past NUM-19 it pays anyway,
  because Breez may have finished without saying so.
- **STK-17** If a payment still fails with that error, Ballast waits again (STK-16) and tries
  once more by itself. A payment from USD whose USD was already turned into sats by the
  failed try is paid from sats the second time, so nothing is converted twice. If the
  second try fails, the failure shows as before. The stack runner doesn't start a
  conversion while Breez is reorganizing; it starts when Breez is done, or once NUM-19 has
  passed, as in STK-16 *(zapa 2026-12-10, audit fixes)*.
  - When the second try of a cash-out pays from sats with a new invoice (a Lightning address
    gives a new one each time), the cash-out record takes the new invoice's payment hash and
    fee.
  - A cash-out or Send that starts while a conversion is running waits for it to finish
    (STK-06) before it prepares the payment.

## Numbers

- **NUM-17** Monthly stack: set by the merchant at setup in EUR, prefilled €0 *(zapa)*, and
  changeable in Settings. It replaces NUM-09.
- **NUM-18** Retrying a failed conversion: first after 30 s, then doubling, at most 1 h. The first
  failure in a row isn't shown; from the second it is (STK-07).
  PROPOSED; it is the schedule Breez itself used.
- **NUM-19** Longest wait for Breez to finish reorganizing before paying: 60 s (STK-16).
  PROPOSED.
- NUM-08 (Stable on for new wallets), NUM-10 (slippage) and NUM-13 (time zone) apply as
  written.

## Not in this feat

- A stack that rolls unused target over to the next month.
- Spending the stack from the POS (tips as their own sale type).
- Converting while Ballast is closed (needs an always-on device; see feat-justworks-ballast).
- Undo for Log out. Restoring from the 12 words is the way back.

## Verify

- `npm test`:
  - sorting payments into the stack: target, crossing payment, month change, Stable off,
    no rate;
  - the stack clamped to the sats balance;
  - the amount above the stack, and the quote scale-down;
  - choosing the cash-out source: USD, sats, or both;
  - the retry delays;
  - waiting for the reorganizing (done, or NUM-19 passed), and the one retry after
    "Failed to select leaves", from sats when the USD was already converted;
  - the stack waiting for Breez's first sync; no trim while a payment is made or pending;
    sorting waiting once the rate is older than NUM-04.
- `npx tsc --noEmit`, `npx expo lint`, `npm run check:seed`, web export, e2e m1 (setup now
  asks for the monthly stack), m2, m5.
- zapa, with real sats (at most NUM-12):
  1. Set the stack to €1 and take two sales: the first stays sats, the second becomes USD.
  2. Cash out an amount the USD covers: the stack isn't touched.
  3. Cash out more than the USD: the warning shows, and it goes through.
  4. Convert all USD to sats, then all sats to USD.
  5. Log out, then restore from the 12 words: the balance is back.
