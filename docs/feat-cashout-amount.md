# Ballast — feat: cash out in EUR or sats, and an "All" that goes through

Status: decided by zapa 2026-12-09 (the EUR | sats switch, a reserve of about 5%), built
the same session. Awaiting zapa's test with real sats. CA-02 (remembered unit, EUR first,
clear on switch), the address cap in CA-03 and fees excluded in CA-04 are Claude's
proposals and need zapa's yes.

zapa's words: "toggle between cashout in eur/sats, send all needs to keep 5-10% for
transaction fees", then "5% or so … the key point is atm send max fails since it's trying
to send all balance".

## Why

- The cash-out amount screen takes only EUR. A merchant who thinks in sats has to convert
  in their head.
- **All** asked the SDK to send the whole balance: sats plus the stable balance's value, less
  the 10 bps slippage, with fees included. On a real wallet it fails, because nothing is
  left for the network fee and the stable → bitcoin conversion. The SDK has no "largest
  amount you can send" call (checked in 0.28.4: its only `maxSendable` is the receiving
  address's LNURL limit), so Ballast keeps a margin itself.

## What changes

CA-01..CA-06 replace CSH-02 in docs/05. The rest of docs/05 stands.

- **CA-01** For an invoice with no amount, or a Lightning address, the amount screen has an
  **EUR | sats** switch. EUR takes euros and cents as before and shows the sats under the
  field. Sats takes whole sats and shows ≈ EUR under the field. An invoice that carries its
  own amount is unchanged: no field, no switch.
- **CA-02** The device remembers the unit last used. The first time, it is EUR. Switching
  clears what was typed. If **All** is selected, it stays selected and shows in the new
  unit.
- **CA-03** **All** = (sats balance + the stable balance's value in sats at the SDK's USD
  rate) × (1 − NUM-16), rounded down to a whole sat. For a Lightning address it is capped
  at the most the address takes.
- **CA-04** **All** is sent with fees *excluded*, like a typed amount. The offramp gets
  exactly the amount on the confirm screen. The network fee and the conversion are paid
  from the part kept back, and what isn't used stays in the wallet.
- **CA-05** While **All** is selected, the amount screen adds one line: "Keeps about 5% back
  for fees. What isn't used stays in your wallet."
- **CA-06** The confirm screen (CSH-03) and the cash-out record (CSH-05, docs/06) are
  unchanged. The record's EUR value is the sats at the current rate in either unit, so a
  fresh rate (NUM-04) is still needed to continue.

## Numbers

- **NUM-16** All keeps back 5% of the balance for the fee and conversion (docs/02).

## Not in this feat

- A fee estimate before the prepare step.
- Probing for the true maximum (lowering the amount until the prepare step passes).
- A reserve that changes with the size of the balance.
- Sats as a unit on the POS keypad.

## Verify

- `npm test`: All with the reserve, for sats only, stable only, both, the address cap and no
  USD rate; parsing an EUR or sats amount.
- `npx tsc --noEmit`, `npx expo lint`, web export, e2e m1/m2/m5 (flows unchanged).
- zapa, with real sats (at most NUM-12): **All** to an amountless invoice or a Lightning address
  goes through (a) with only sats and (b) with a USD balance. A typed sats amount goes
  through. The record shows the amount sent and the fee.
