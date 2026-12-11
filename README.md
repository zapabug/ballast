# Ballast

A free point-of-sale wallet for shops that want to take bitcoin over Lightning without
holding bitcoin's price swings.

- You type the price in euros. Your customer scans a QR code and pays in sats.
- The money is kept as a US-dollar stable balance (USDB), so its value doesn't move with
  bitcoin. If you want, Ballast keeps part of each month's payments as bitcoin first: a
  monthly stack you choose in euros.
- When you want cash, you **Withdraw**: pay a Lightning invoice from your own exchange or
  offramp account, and it sends euros to your bank.
- If you want, **Auto-withdraw** sends all your sats to your own bitcoin address once they
  reach an amount you set in euros.
- Every sale is one line in **History**, which you can export as a CSV for your accountant.

The wallet is self-custodial: your money is controlled by 12 words that only you have.
Nobody else holds it, there's no account, and Ballast charges no fee.

> **Status:** early and not yet tested with real customers.

Android: install **Ballast** from [Zapstore](https://zapstore.dev) (package `zapabug.ballast`).

*** at your own risk.***

Checks:

```
npm run typecheck && npm run lint && npm test && npm run check:seed
npx expo export --platform web
npm run e2e:serve &   # then, in another shell:
npm run e2e:m1 && npm run e2e:m2 && npm run e2e:m5
```

The spec is in [`docs/`](docs/).

## Licence

MIT
