# feat-zapstore — Ballast for Android on Zapstore

Branch `feat/zapstore`, from `main`. Spec written 2026-12-11.

zapa: "deploy ballast on zapstore", "zapstore deployment go under zapabug". The Android app is
published on Zapstore, the Nostr app store, so a merchant can install it and get updates
without building it.

zapa's answers (2026-12-11):
- the package ID is **`zapabug.ballast`**;
- the Breez API key is **built in**;
- the release commit is pushed to GitHub, so the listing's source matches what is published.

## Behaviour

- **ZS-01 The app's identity.** Android package `zapabug.ballast`, version `0.1.0`, version code
  `1`. Every later release raises the version code. The package can never change once
  published: Android and Zapstore treat a new ID as a new app.
- **ZS-02 Signing.** Releases are signed with Ballast's own release key, kept outside the repo
  (`scripts/sign-release.sh`). Its certificate reads `CN=Ballast, O=zapabug`. Every update must be
  signed with the same key, or phones refuse it.
- **ZS-03 The Breez key is built in** from `EXPO_PUBLIC_BREEZ_API_KEY` at build time, so a
  merchant goes from install to the till with no key screen. Anyone who unpacks the APK can read
  it. A key the merchant saves in Settings still wins (feat-first-run).
- **ZS-04 The listing** (`zapstore.yaml`) is published under zapa's own Nostr identity, through his
  bunker. It has the name Ballast, a summary, a description, tags, the app icon, the GitHub
  repository, and the release notes from `CHANGELOG.md`.
- **ZS-05 Phones.** The APK is for 64-bit ARM phones only (`arm64-v8a`), which covers phones made
  since about 2017. It doesn't run on 32-bit or x86 devices.
- **ZS-06 Permissions.** The app asks only for what it uses: the camera (Scan), the network,
  fingerprint or face unlock, vibration and screen-capture detection. Expo's defaults for storage
  and drawing over other apps, and the photo access expo-screen-capture adds for screenshot
  detection, are blocked. The CSV export writes to the app's own cache and shares from there, so
  it needs no storage permission.

## Not in this feat

- Google Play, F-Droid or a hosted web version.
- Release automation in CI: releases are built and signed on zapa's machine.

## Verify (zapa, on the phone)

1. Zapstore shows Ballast by zapa, with its icon and description.
2. Install it. It sits next to the test build (a different package) and opens on Create wallet /
   Restore, with no key screen.
3. Set up or restore, and take a small payment (NUM-12).

## Changes to earlier specs

- **feat-first-run:** the Android package `world.atlantislabs.ballast` is now `zapabug.ballast`
  (ZS-01).
