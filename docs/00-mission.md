# Bacon Wallet — 00 Mission

_From the vibe-therapist brief, 2026-11-12/13. Research as of those dates._

## Why it exists

Merchants want to accept bitcoin but usually can't hold it: their books, their accountant
and their rent are in EUR. Today the easy route is a payment company in the middle, such as
Swiss Bitcoin Pay, that converts and pays out by SEPA. That company needs a licence and
KYC, and if it stops, the merchant stops taking bitcoin.

Bacon Wallet is a free, self-custodial POS wallet for merchants:

1. The merchant types a price in EUR, and the customer pays sats over Lightning.
2. Breez SDK Stable Balance turns the sats into a USD stable balance (USDB). The merchant
   holds dollars, not bitcoin.
3. When the merchant wants cash, the wallet pays **any Lightning invoice** from an offramp
   the business is signed up with (Bringin, Kraken, …). EUR arrives at the business bank
   account by SEPA.
4. Every sale is one ledger line (item, EUR, sats, rate, cash-out batch), exported for the
   accountant.

We never hold or convert anyone's money. KYC, AML and the fiat leg stay with the licensed
offramp the business chose. Everything sits on free, open infrastructure, as an
alternative for when Swiss Bitcoin Pay stops, without a money-transmitter licence.

## Who it's for

Madeira merchants (cafés, shops, tour desks) who want to take bitcoin without holding it.

- **Core feeling:** "Taking bitcoin is as boring as taking a card. Money lands in my
  account, my accountant is happy."
- **Failure even if it works:** the accountant can't match deposits to sales; a regulator
  treats it as custodial; the fees end up worse than card fees.

## Guiding principles

- **Keys stay with the merchant.** No server of ours holds keys or money.
- **The regulated step belongs to someone already licensed** (the offramp the merchant
  picked). We stay software.
- **Free and in freedom.** MIT licence, no fee for now, built on open infrastructure
  (Breez SDK, MIT).
- **Boring beats clever.** A POS screen, a balance, a cash-out button, a CSV. Nothing else
  in the first version.
- **The wallet layer can be swapped out.** Breez today; the code must not lock us to it.

## Prior art (what we learned)

- **Swiss Bitcoin Pay:** a company in the middle that converts and pays out by SEPA;
  KYC/KYB through iDenfy. This is what we're replacing. justworks-business already has an
  SBP rail.
- **Breez SDK (Spark):** the base. MIT, free API key, production users include Primal,
  Cake Wallet and Bringin. Stable Balance converts the *whole* sats balance once it passes
  `threshold_sats` (read from `conversions.rs`). No NWC, no Bolt12.
- **Spark trust:** 3 operators (Lightspark, Breez, Flashnet), 2-of-3 signing. Safe if 1
  operator is honest at the moment of transfer. Unilateral exit is shipped in the SDK, but
  no app puts it in front of users.
- **USDB:** issued by Brale (T-bill backed), swapped on Flashnet. Redemption through Brale
  needs KYC; the practical exit is via Flashnet to BTC or USDC.
- **BTCPay Server + Bringin plugin:** the closest model, auto-forwarding to a EUR offramp;
  self-hosted, so heavy for a café.
- **Blink, Fedi, USDT on Lightning, Cashu USD mints:** custodial or manual. Learn from them
  only.

## Riskiest assumptions

1. **Legal:** non-custodial POS software that pays into a licensed offramp doesn't make us
   a CASP or money transmitter (MiCA Recital 83 leaves non-custodial wallet software out of
   scope). A lawyer must confirm before real merchants rely on it.
2. **Trust:** Spark's 2-of-3 operator model; some reviewers still rate Spark wallets as
   custodial.
3. **Build:** Breez SDK WASM runs inside an Expo web (PWA) build. Settled in M1.

## Out of scope (see planning.md "Open questions")

P2P sales over SEPA, a "keep X sats" reserve, a EUR stablecoin, iOS, integration with
Just Works, our own fee, regularization for our own services.
