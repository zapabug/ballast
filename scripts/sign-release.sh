#!/usr/bin/env bash
# Sign the release APK for Zapstore (docs/feat-zapstore.md ZS-02). The keystore and its password live
# outside the repo: BALLAST_SIGNING_ENV (default ~/.android-keys/ballast-release.env, mode 600) sets
# KEYSTORE_PATH, KEYSTORE_PASSWORD and KEY_ALIAS. Run after `./gradlew assembleRelease` in android/.
# Writes android/app/build/outputs/apk/release/app-release-signed.apk (zapstore.yaml's release_source).
set -euo pipefail
ENV_FILE="${BALLAST_SIGNING_ENV:-$HOME/.android-keys/ballast-release.env}"
[ -r "$ENV_FILE" ] || { echo "sign-release: no signing env at $ENV_FILE" >&2; exit 1; }
set -a; . "$ENV_FILE"; set +a
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
BT="$(ls -d "$SDK"/build-tools/*/ | sort -V | tail -1)"
OUT=android/app/build/outputs/apk/release
# Expo's release build carries the debug signature; apksigner replaces it with the release key's.
"$BT/zipalign" -p -f 4 "$OUT/app-release.apk" "$OUT/app-release-aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE_PATH" --ks-key-alias "$KEY_ALIAS" --ks-pass env:KEYSTORE_PASSWORD \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT/app-release-signed.apk" "$OUT/app-release-aligned.apk"
rm -f "$OUT/app-release-aligned.apk" "$OUT/app-release-signed.apk.idsig"
"$BT/apksigner" verify --verbose --print-certs "$OUT/app-release-signed.apk" | grep -E "Verifies|Number of signers|certificate (DN|SHA-256 digest)"
