# Bacon Wallet

A free, self-custodial point-of-sale wallet for merchants, built on the
[Breez SDK](https://github.com/breez/spark-sdk) (Spark).

- The customer pays sats over Lightning; the merchant types the price in EUR.
- Breez Stable Balance holds the value as a USD stable balance (USDB).
- To cash out, the merchant pays any Lightning invoice from their own offramp or exchange
  account, which sends EUR to the business bank account.
- Every sale is one ledger line, exported as CSV for the accountant.

The keys stay on the merchant's device. There is no server of ours in the money path, and
the wallet charges no fee.

Spec: [`docs/`](docs/). Web (PWA) first, Android next.

## Run

```
npm ci
echo 'EXPO_PUBLIC_BREEZ_API_KEY=<your key>' > .env   # free key from Breez
npm run web
```

## Checks

```
npm run typecheck && npm run lint && npm test && npm run check:seed
npx expo export --platform web
npm run e2e:serve &   # then, in another shell:
npm run e2e:m1
```

## Licence

MIT
