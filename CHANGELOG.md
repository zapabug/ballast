# Changelog

## 0.2.0 — 2026-12-11

- **Português (Portugal).** A phone in Portuguese gets Ballast in European Portuguese: Receber,
  Saldos, Levantar, Transações, Definições, with amounts as `12,50 €` and dates as `11/12/2026`.
  Any other language gets English, as before. The 12 backup words stay the standard English ones.
- Screen readers call the till's gear "Balances", the screen it opens.
- Balances: the stack line shows ⚡ instead of "sats", without the honey pot.
- Settings: the note under the saved Lightning address is gone.

## 0.1.0 — 2026-12-11

The first release on Zapstore. Early: try it with small amounts only.

- A euro till: type a price, tap **Collect**, and the customer scans a Lightning QR code.
- Payments are kept as a US-dollar stable balance (USDB). If you want, part of each month's
  payments is kept as bitcoin first: a monthly stack you choose in euros.
- **Withdraw** pays any Lightning invoice or address, such as your exchange's, to cash out.
- **Auto-withdraw** sends all your sats to your own bitcoin address once they reach an amount you
  set in euros.
- **History** lists every sale and withdrawal and exports a CSV for your accountant.
- Self-custodial: 12 words only you hold. A PIN guards everything but the till. Android blocks
  screenshots while the words are on screen.
- No account and no fee.
