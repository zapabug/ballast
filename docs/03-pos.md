# Bacon Wallet — 03 POS (charge a customer)

The screen the merchant uses many times a day. It has to be fast and boring.

## Flow

1. The merchant types an amount in EUR on a keypad (POS-01).
2. They can add an optional item label, for example "Coffee" (POS-02).
3. They tap **Charge**, and the app shows the invoice QR plus the amount in EUR and sats
   (POS-03..05).
4. The customer pays, and the screen turns to **Paid** with the EUR amount (POS-06).
5. Tapping **New sale** returns to the keypad.

## Requirements

- **POS-01** The keypad enters EUR with two decimals. The amount must be ≥ NUM-06.
- **POS-02** The item label is optional free text, at most 40 characters (PROPOSED). An
  empty label is stored as empty, never as invented text.
- **POS-03** **Charge** must fetch or reuse a rate that is no older than NUM-04. If there
  is none, the charge is blocked and the screen says "No current rate", with a retry.
- **POS-04** Sats = EUR amount at the current rate, rounded per NUM-05. The rate and its
  timestamp are saved on the sale (docs/06).
- **POS-05** The invoice description must be `<label> · €<amount>` (or `€<amount>`
  with no label), so a restored wallet's payment history still shows what each payment
  was. Expiry = NUM-02.
- **POS-06** The paid screen shows only after a confirmed payment event for that invoice
  (BEH-04). A sound or vibration on paid is PROPOSED.
- **POS-07** While an invoice is open, the merchant can **Cancel** it (BEH-06).
- **POS-08** The QR must encode the BOLT11 invoice in upper case with a `lightning:`
  prefix (PROPOSED, for scanner compatibility). A **Copy** button copies the invoice.
- **POS-09** A countdown shows the time left before expiry.
- **POS-10** The POS shows no balance by default, so the merchant can turn the screen
  toward customers. PROPOSED.

## Not in this feat

Tips, menus/catalogue, tables, receipts by email, a Lightning address for remote payments
(OPEN, docs/08 note), NFC.
