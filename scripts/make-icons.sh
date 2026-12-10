#!/usr/bin/env bash
# DES-13: every icon from the one brandmark master (assets/brandmark-1024.png, transparent).
# Needs ImageMagick 7 (`magick`) on the box. The outputs are committed, so a build doesn't need it.
# Rerun after replacing the master: scripts/make-icons.sh
set -euo pipefail
cd "$(dirname "$0")/../assets"
M=brandmark-1024.png
BG="#121212" # DES-13: the app's background (src/ui/theme.ts colors.bg)

# In the app: the wordmark's B, Charge, the Paid coin.
magick "$M" -filter Lanczos -resize 512x512 -depth 8 -strip brandmark.png
# App icon (stores, the web): the B at 80% on the dark background.
magick -size 1024x1024 "xc:$BG" \( "$M" -resize 820x820 \) -gravity center -composite -depth 8 -strip icon.png
# Android adaptive icon: the B inside the safe zone (about 60% of the canvas), on the dark background.
magick -size 1024x1024 xc:none \( "$M" -resize 614x614 \) -gravity center -composite -depth 8 -strip android-icon-foreground.png
magick -size 1024x1024 "xc:$BG" -depth 8 -strip android-icon-background.png
# Android themed icon: the B's outline in white, same place as the foreground.
magick -size 1024x1024 xc:none \( "$M" -resize 614x614 -alpha extract -background white -alpha shape \) -gravity center -composite -depth 8 -strip android-icon-monochrome.png
# Launch screen (expo-splash-screen sizes it by imageWidth in app.json).
cp "$M" splash-icon.png
# Web favicon.
magick "$M" -resize 48x48 -depth 8 -strip favicon.png
echo "icons made from $M"
