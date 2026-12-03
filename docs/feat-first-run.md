# Ballast — feat: first run (name, Breez key slot, user README)

Status: PROPOSED by zapa 2026-11-24, built on branch `feat/first-run`.

The people who run this wallet are merchants, not developers. They can't edit a `.env`
file or rebuild the app, so everything a first-time user needs has to be inside the app or
in the README.

## Name

- **FR-01** The app is called **Ballast** for now (placeholder, chosen 2026-11-24; zapa
  may rename it later). It replaces the earlier working name everywhere: app name, slug, URL scheme
  `ballast`, Android package `world.atlantislabs.ballast`, storage names, docs.
- **FR-02** No wallet has been installed under the old name, so storage keys and the
  package id are renamed without a migration.

## Breez API key slot

- **FR-03** The wallet uses the Breez API key the merchant saved on this device. If none is
  saved, it uses the key built into the app (`EXPO_PUBLIC_BREEZ_API_KEY`, ARC-09), if there
  is one. A saved key wins over the built-in one.
- **FR-04** During setup, when neither key exists, a **Breez API key** screen comes before
  **Create wallet / Restore**. It says the key is free, links to Breez's request form
  (https://breez.technology/request-api-key/#contact-us-form-sdk), and says the key
  arrives by email. It has a paste field, **Save key**, and **Add it later**.
- **FR-05** The key is cleaned before saving: all whitespace removed (pasted keys often
  carry line breaks). An empty result can't be saved. The app doesn't check the key itself;
  Breez does when the wallet connects, and a bad key shows up as the normal "Can't connect"
  error.
- **FR-06** The key is a per-device setting, not a secret (ARC-09). It's stored with the
  other settings, never with the seed, and never written to logs or the CSV (LED-08).
- **FR-07** Settings has a **Breez API key** section. It says whether a saved key, the
  built-in key or no key is in use, and has a field to save a new key. Saving reconnects
  the wallet with the new key. The full key is never shown again after saving.
- **FR-08** While there's no key, the home screen's connect error says so and points to
  Settings, instead of naming the build variable.

## README

- **FR-09** The README starts with what a merchant needs: a device (Android phone, or a
  browser for the web version), a free Breez API key, a Lightning-capable offramp or
  exchange account for cash-out, and paper for the 12 words. It says plainly when there's
  no published download yet. Developer steps (build, checks) come after.

## Exit criteria

- A fresh browser with a build that has no key shows the key screen first; **Add it later**
  reaches Create/Restore; the setup and M1 e2e flows still pass.
- A key saved on the key screen or in Settings is used on the next connect, and the e2e
  run never finds the key in logs or the exported CSV.
- No trace of the earlier working name is left in the app, docs or storage names.
