# feat-auto-withdraw — send the sats on-chain at a threshold

Branch `feat/auto-withdraw`, from `feat/design-pass`. Spec written 2026-12-11.

zapa: "we need a new setting of auto withdraw threshold for sats balance at threshold send sats to
onchain adress". The stack (feat-stack) keeps bitcoin in the hot wallet. Past a size the merchant
wants it in their own cold storage, without having to remember to move it.

zapa's answers (2026-12-11):
- the threshold is in **euros**;
- **all** the sats go;
- it sends **by itself**, with no tap;
- at the **slow**, cheapest fee.

## Behaviour

- **AW-01 The setting** is a section of Settings, **Auto-withdraw**, after Money. Like all of
  Settings it is behind the PIN (PIN-03). It is off until the merchant sets it up.
  - **Off:** "Send all your sats to your own bitcoin address when they reach an amount." A
    **Set up** button.
  - **Setting up** *(zapa 2026-12-11: address first, €150 recommended, Next / Scan)*: a **Your
    bitcoin address** field, then a **Send when sats reach (EUR)** field, prefilled with NUM-26
    and the note "€150 or more is recommended, so the network fee stays a small part of what is
    sent." Then **Next** and **Scan** side by side; Scan reads the address from a QR code as on
    Withdraw (DES-30), a `bitcoin:` link included (its `bitcoin:` and anything after `?` are
    dropped). The amount must be above €0; below NUM-26 is allowed. The address must be a bitcoin
    address on the main network, as Breez's parser reads it: "That isn't a bitcoin address."
    otherwise. Lightning invoices and addresses are not taken here.
  - **Checking the address:** before it turns on, the address is shown back in groups of four
    characters, with "Every auto-withdraw goes to this address. Check it against your wallet."
    and **Turn on** / **Edit**. Nothing is asked again later: the sends are automatic.
  - **On:** "On: when your sats reach €500.00, all of them go to bc1q…7xq7." **Turn off** and
    **Change** (which goes back to setting up, prefilled).
- **AW-02 When it runs.** Only while the app is open (as STK-08), and only once Breez has synced
  since the app connected (STK-05). It checks after each pass of the stack runner (a payment, a
  sync). If it is on and the sats balance is worth at least the threshold, at a rate no older
  than NUM-04, it withdraws. No rate, no withdraw.
- **AW-03 What it sends.** All the sats balance, with the fee taken out of it (Breez's "fees
  included"): the address gets the balance less the network fee. The speed is **slow**. The USD
  balance is not touched.
- **AW-04 Fee cap.** If the slow fee is more than NUM-25 of the sats sent, it doesn't send. It
  tries again at the next pass, after the NUM-18 wait. Balances says "Auto-withdraw is waiting:
  the network fee is 3,100 sats (2.8%)."
- **AW-05 One at a time.** A withdraw holds conversions to USD while it sends (STK-06). It waits
  for a conversion already running (STK-17) and for Breez's leaves (STK-16), as a withdrawal on
  the Withdraw screen does. It doesn't start while a payment is going out.
- **AW-06 It is a withdrawal.** Each one is recorded like a withdrawal from the Withdraw screen.
  It shows in History under Withdrawals, with the target "On-chain bc1q…7xq7 (auto)", the sats,
  the fee and the status, and goes into the cash-outs CSV as any cash-out does (LED-04..06),
  with `target_kind` `onchain`. Its `payment_hash` holds Breez's payment id, as an on-chain send
  has no Lightning hash; a send still pending is settled from Breez's payment event by that id.
  It batches no sales: it moves the stack, not the takings, so BEH-08 and the totals check
  (LED-07) are for the other withdrawals only.
- **AW-07 The stack** follows the sats balance down after a withdraw (STK-05). The month's euro
  count is kept (STK-04).
- **AW-08 A failed send** shows on Balances with its error. It is tried again after the NUM-18
  waits, as a conversion is (STK-07).
- **AW-09 Balances** shows one line while it is on:
  - "Auto-withdraw at €500.00 to bc1q…7xq7";
  - while sending, "Sending 1,234,567 sats on-chain…";
  - after a send, "Sent 1,234,567 sats on-chain at 17:04" (DES-20).
- **AW-10 Log out** deletes the setting with every other setting (STK-15).

## Numbers (docs/02)

- **NUM-25** Highest fee for an auto-withdraw: 2% of the sats sent (AW-04). PROPOSED.
- **NUM-26** Recommended smallest auto-withdraw amount, and the field's starting value: €150 (AW-01) *(zapa)*.

## Not in this feat

- Receiving on-chain.
- Choosing the speed per withdraw, or bumping a stuck one.
- A withdraw while the app is closed (STK-08 holds for this too).

## Verify (zapa, on the phone)

Real sats stay small (NUM-12), so an on-chain send that passes the fee cap can't be tested with
them. At a small balance the fee is far above 2%.
1. Set it up with a threshold just under the sats balance's euro value and your own address.
   Balances should show "Auto-withdraw is waiting: the network fee is …". Nothing is sent.
2. **Edit** on the check step, **Change** and **Turn off** each do what they say. With it off,
   nothing waits and nothing is sent.
3. A real send, once a balance is large enough that the fee is under 2%: History shows the
   withdrawal. The address's own wallet shows the coins once the transaction confirms (slow:
   it can take hours).

## Changes to earlier specs

- **docs/06 `target_kind`:** a new value, `onchain` (AW-06).
- **BEH-08:** an on-chain auto-withdraw batches no sales (AW-06).

## Guesses (logged in planning.md)

- The fee cap (NUM-25, 2%) and its wait.
- The address is checked once, when it is saved, by showing it back in groups of four.
- The setting's place (after Money) and its words.
- An auto-withdraw batches no sales, and its `payment_hash` column holds Breez's payment id.
