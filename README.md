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

> **Status:** early and not yet tested with real customers. There's no app store listing
> or hosted web version yet, so for now someone has to build it (see
> [For developers](#for-developers)). Try it with small amounts only.

## What you need

1. **A device.** An Android phone, or a computer or tablet with a modern browser.
2. **A free Breez API key.** Ballast runs on the [Breez SDK](https://github.com/breez/spark-sdk),
   which needs a key to connect. Ask for one with
   [Breez's form](https://breez.technology/request-api-key/#contact-us-form-sdk). They send
   the key to the email you give them. The first time you open Ballast it asks for this key,
   so keep the email handy. You can also add it or change it later in **Settings**.
3. **An exchange or offramp account for cashing out.** Any service that can give you a
   Lightning invoice and send euros to your bank works. Ballast doesn't pick one for you.
4. **Pen and paper.** During setup you write down 12 words. They're the only way to get your
   money back if you lose the device. Nobody, including us, can recover them for you.

## First run

1. **Breez API key:** paste the key from Breez's email and tap **Save key**. If you don't
   have it yet, tap **Add it later**. The wallet can't take or send payments until it has one.
2. **Create wallet** (or **Restore from 12 words** if you already have a wallet).
3. Choose a PIN. The till never asks for it; the PIN opens the wallet's settings, balance
   and the rest of the admin screens.
4. Write down the 12 words, then answer the backup check.
5. Choose how much to keep as bitcoin each month. €0 means every payment comes in as
   dollars. Ballast converts while the app is open.
6. You're on the till. Type a price and tap **Collect**.

On Android, screenshots and screen recording are blocked while the 12 words are on screen.
On the web version, your browser can delete the wallet's data. If Ballast warns you about
that, your 12 words are the only copy.

## For developers

Needs Node 26 and npm (versions are pinned in `package.json`).

```
npm ci
npm run web          # dev server for the web version
```

A Breez API key can be built in, so users skip the key screen. Put it in `.env` (never
commit it):

```
EXPO_PUBLIC_BREEZ_API_KEY=<your key>
```

Without one, the app asks each user for their own key at first run. A key the user saves
always wins over the built-in one.

Android needs a development build (`npm run android`), not Expo Go, because the Breez SDK
is a native module.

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
