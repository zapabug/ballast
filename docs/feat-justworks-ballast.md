# Ballast — feat: Just Works payment rail and signer

Status: PROPOSED by zapa 2026-12-02, spec only, nothing built. Branch `feat/justworks-ballast`
(branched from `feat/first-run`, which holds the Ballast rename).

Ballast becomes the self-custodial wallet that Just Works merchants can use next to Swiss
Bitcoin Pay. SBP stays; nothing here removes it. This feat adds no server of ours and no
change to justworks-business.

## Why

SBP is a company in the middle: it takes about 1% and holds the money while calling itself
"no middleman". Ballast lets a merchant take the same bills with their own keys. The wider
goal is more people holding some bitcoin (store of value, zapa 2026-12-02), so sats stay
the default story and stable is the merchant's choice.

## What already exists (read 2026-12-02, not changed here)

- **Business, rail switch.** `server.py` lets an order module pick `direct` or `sbp`. On
  `direct`, the guest pays the merchant's Lightning address. The address comes from the
  Admin > Payments field or from the nsite profile's `lud16` (`merchant_lud16`).
- **Business, how a direct bill settles.** It requests the invoice over LNURL-pay with a
  NIP-57 zap request, and flips the row to paid when it finds the zap receipt on relays,
  signed by the provider's `nostrPubkey` (`refresh_payment`). If the address has no
  `allowsNostr` + `nostrPubkey`, the invoice is still created but the row has no
  `zap_pubkey` and reports `verifiable: false`.
- **Core, stage-2 handoff** (`feat-nostr-login.md`, settled with zapa 2026-11-13): a business
  starts on a stored key (keys.justworks) with tips at `<npub>@npub.cash`, then makes its own
  key; the old key publishes "find me on this new npub"; the page is re-pointed and the slug
  stays. No migration NIP is needed. There are no claimed real merchants yet.
- **Ballast today.** POS, Stable Balance, cash-out, ledger and CSV, 12-word backup. No Nostr
  code. No Lightning address (`docs/08-mvp.md`: later).

## Settled by zapa 2026-12-02

- There is no separate merchant-wallet project; Ballast is it.
- Tips stay in sats at npub.cash. Ballast is for **bills**.
- Stable is a per-merchant choice, not the Just Works story.
- Ballast's 12 words may also give the merchant's Nostr key (NIP-06) at the handoff.

## Part A — Bills: Ballast gives the merchant a Lightning address

- **JW-01** Ballast registers a Lightning address for the wallet through the Breez SDK's
  register-Lightning-address call (exact name checked in M-JW1; one address per domain on Breez's LNURL server) and shows
  it in Settings with **Copy**. The address is public; it is not a secret.
  *Checked in M-JW1 (2026-12-09, SDK 0.28.4, web and React Native alike):
  `registerLightningAddress({ username, description? })`, `checkLightningAddressAvailable({ username })`,
  `getLightningAddress()`, `deleteLightningAddress()`. The SDK's default `lnurlDomain` on mainnet is
  `breez.tips`, so an address is `<name>@breez.tips` with no extra config.*
- **JW-02** Settings says where to use it: "Paste this in Just Works: Admin > Payments >
  Lightning address." Business needs no change; this is its existing `direct` rail.
- **JW-02a** (zapa 2026-12-09: "display this address on pos screen") The POS keypad screen
  shows the address in one muted line, "Lightning address: name@domain", above **Wallet**.
  It isn't shown on the invoice or paid screens. The address is public (JW-01), so it belongs
  on the PIN-free POS (PIN-02) and doesn't break POS-10, which hides only the balance. The POS
  never asks Breez's server itself. It shows the copy that Settings saves on the device
  whenever it registers or finds the address. With no address, nothing is shown.
- **JW-03** Registering is on demand (the merchant taps **Get a Lightning address**), not at
  setup, so a merchant who never uses Just Works never touches Breez's LNURL server. The
  username is chosen by the merchant; if taken, the app says so and lets them pick another.
  The tap is saved on the device. Before it, Settings asks Breez nothing; after it, Settings
  looks up the wallet's address (so a restored wallet finds the one it already has) and,
  if there is none, asks for a name and shows `<name>@<domain>` as it's typed.
- **JW-04** ARC-05 stays: the only servers involved are Breez's (SDK, Spark operators,
  LNURL server). The address is Breez-hosted. The Settings text names Breez as the host of
  the address.
- **JW-05** **Verification must be known before anyone relies on this.** Whether Breez's
  hosted LNURL server answers `/.well-known/lnurlp/<name>` with `allowsNostr: true` and a
  `nostrPubkey` is **not documented** (searched 2026-12-02). M-JW1 checks the live response
  for a registered address. Outcomes:
  - **Yes:** Business flips the bill to paid by itself. Done.
  - **No:** the payment still arrives in Ballast, but Business shows the row as unverifiable
    and relies on what the guest reports. Then the merchant must be told so in the spec's
    docs, and the follow-up in "Later" (Ballast confirms the payment) becomes necessary.
- **JW-06** Whether the Lightning address works while the merchant's device is offline is
  not documented either. M-JW1 tests it (phone off / app closed, then a payment, then open).
  The result is written into the README. Ballast must not promise instant receipt if the
  wallet has to be online.

## Part B — Ledger: bills that arrive by address are still sales

- **JW-07** A payment received through the Lightning address is recorded as a sale (docs/06)
  so it joins the next cash-out batch (BEH-08) and the CSV. It has no EUR keypad entry, so:
  - `amount_eur_cents` = the sats at the rate Ballast fetches when it sees the payment, with
    `rate_time` saved (LED fields unchanged);
  - `label` = the LNURL comment if the payment carried one, otherwise empty (never invented,
    POS-02).
- **JW-08** What comment text Business actually sends, and whether the SDK exposes it on the
  payment event, is read in M-JW2 before this requirement is built. OPEN.
- **JW-09** The ledger marks address payments with a source column value (`pos` or
  `address`). This is one new CSV column at the end; existing columns keep their order
  (LED-04). OPEN: whether the accountant wants it.

## Part C — Stable default when coming from Just Works

- **JW-10** STB-01 (new wallets start with Stable on) was settled for standalone use
  2026-11-13. zapa's 2026-12-02 goal is sats-first for Just Works. **Proposed, needs zapa's
  yes:** the setup screen asks "Keep my balance in bitcoin / Turn bitcoin into dollars when
  it passes €X", and the default is **bitcoin (Stable off)** when setup was opened from the
  Just Works handoff, and unchanged otherwise.
- **JW-11** The setup text states the Breez limit plainly: Stable converts the **whole**
  balance past the threshold, so one wallet cannot hold some sats and some dollars. A
  "keep X sats" reserve stays discuss-later (docs/04).
- **JW-12** Tips are not part of Ballast. They stay at npub.cash. Ballast accepts the
  merchant moving npub.cash sats to the Ballast address as an ordinary payment (the Core
  "move the sats" step); that arrives as a sale with an empty label and is exportable.
  Marking it as "not a sale" is OPEN (accountant question).

## Part D — Key: the 12 words may also be the Nostr key

- **JW-13** When setup is opened from the Just Works handoff, Ballast derives the merchant's
  Nostr key from the same 12 words with NIP-06 (`m/44'/1237'/0'/0/0`) and shows the
  resulting **npub** in Settings. Standalone setup does not derive or show a key. Derivation
  uses a different coin type from the wallet's own keys; M-JW3 confirms against the
  Breez/Spark derivation that nothing collides. OPEN until then.
- **JW-14** The nsec is never shown and never exported by default. Settings has no "copy
  nsec" in this feat.
- **JW-15** KEY-06 gains one line for this mode: "These 12 words control your money **and**
  your Just Works identity. Anyone who has them has both." One seed means a leaked seed
  loses both, and replacing the identity means a new wallet. That is accepted (zapa
  2026-12-02) and must be said once, plainly, at setup.
- **JW-16** The handoff note ("find me on this new npub") is signed by the **old** stored
  key, not by Ballast. Ballast does not publish it. Core's stage-2 flow does that.
- **JW-17** Ballast signs in to Just Works as a signer. Design is OPEN, and the simplest
  option that keeps the key in the money app is preferred over copying an nsec to another
  signer:
  - **(a) NIP-46** (Ballast as a bunker the browser tab connects to over relays), or
  - **(b) NIP-07** in the web build (an in-page signer for the Ballast PWA's own origin
    only, which does not help a different site, so likely not enough).
  - Allowed kinds are limited to what Just Works needs (NIP-98 login `27235`, and the
    kinds Core's editor publishes; list confirmed from Core in M-JW4). Every other kind is
    refused. Each new app connection asks the merchant, and the list of connections can be
    revoked in Settings.

## Not in this feat

- Staff opening a checkout from Ballast, like the SBP handshake (requested → ready →
  pending). It needs Ballast to talk to a Business server, which conflicts with ARC-05.
  Wanted only if JW-05 comes back "No".
- Matching Business's payments CSV to the Ballast ledger by table and order.
- A "keep X sats" reserve, automatic cash-out, P2P, a key-migration NIP, iOS.
- Any change to justworks-business or Core (their own feats).

## Milestones (each ends with exit criteria; real-sats items are zapa's, on a device)

- **M-JW1 — Address.** JW-01..06. Exit: a registered address resolves; the live
  `/.well-known/lnurlp/<name>` response is saved in planning.md with `allowsNostr` and
  `nostrPubkey` noted; an offline test is recorded; a Business table bill on the `direct`
  rail paid to that address arrives in Ballast. *(user, real wallet and a test mint
  already work for the Business side)*
- **M-JW2 — Ledger.** JW-07..09, JW-12. Exit: an address payment appears as a sale, joins a
  cash-out, and the CSV totals check passes (LED-07).
- **M-JW3 — Setup mode.** JW-10, JW-11, JW-13..15. Exit: from the handoff, setup defaults to
  Stable off, shows the one-seed warning and an npub; standalone setup is unchanged; the
  NIP-06 test vector passes and the Breez derivation was checked for collisions.
- **M-JW4 — Signer.** JW-16, JW-17. Exit: a test Just Works deployment accepts a NIP-98
  login signed by the Ballast-derived key; a disallowed kind is refused; a revoked
  connection can no longer sign.

## Open decisions for zapa

1. JW-05 outcome: if Breez's address is not zap-capable, do we accept unverifiable bills for
   Ballast merchants, or build the "Ballast confirms the payment" follow-up (ARC-05)?
2. JW-10: Stable off by default from the handoff (proposed), as a change to STB-01.
3. JW-17: NIP-46 bunker inside Ballast, or another way to sign.
4. JW-09 / JW-12: the CSV source column, and how npub.cash sats moved in are tagged.

## Sources

- Breez SDK Spark, Lightning addresses: https://sdk-doc-spark.breez.technology/guide/lnurl.html
- Breez SDK Spark, receive via LNURL-pay: https://sdk-doc-spark.breez.technology/guide/receive_lnurl_pay.html
- Breez SDK Spark, LNURL webhooks: https://sdk-doc-spark.breez.technology/guide/lnurl_webhooks.html
- NIP-57 (zaps), `allowsNostr` / `nostrPubkey`: https://nips.4rs.nl/nips/57
- Core handoff design: `justworks.cash/feat-nostr-login.md` (stages table, "Handoff").
- Business rails: `justworks-business/server.py` (`merchant_lud16`, `refresh_payment`).
