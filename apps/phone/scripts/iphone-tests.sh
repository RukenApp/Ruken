#!/usr/bin/env bash
# The iPhone app's own tests, on a Mac with Xcode: the links, then the app in the simulator against tests/site.ts, which
# writes down what it was asked for. IPHONE names the simulator. Pictures of each step go in ios/pictures.
set -euo pipefail
cd "$(dirname "$0")/.."
export RUKEN_SITE=http://localhost:4190
IPHONE="${IPHONE:-$(xcrun simctl list devices available | sed -n 's/^ *\(iPhone[^(]*[^( ]\) *(.*/\1/p' | head -1)}"
work=$(mktemp -d) app=io.ruken.app
mkdir -p ios/pictures

swiftc -o "$work/links" ios/App/App/Links.swift ios/tests/LinksTest.swift
"$work/links" links.tsv

node tests/site.ts > "$work/asked" & site=$!
# The app goes back to opening ruken.io, however this ends.
trap 'kill "$site"; env -u RUKEN_SITE pnpm run sync ios > /dev/null' EXIT
pnpm run sync ios
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "platform=iOS Simulator,name=$IPHONE" -derivedDataPath "$work/build" build

xcrun simctl bootstatus "$IPHONE" -b
xcrun simctl install "$IPHONE" "$work/build/Build/Products/Debug-iphonesimulator/App.app"

# Waits until the site was asked for this, after the lines it had before.
asked() {
  for _ in $(seq 60); do
    if tail -n "+$((seen + 1))" "$work/asked" | grep -qxF "$1"; then echo "ok: $1"; xcrun simctl io "$IPHONE" screenshot "ios/pictures/$2.png" > /dev/null 2>&1; return; fi
    sleep 0.5
  done
  echo "never asked for: $1"; cat "$work/asked"; exit 1
}
mark() { seen=$(wc -l < "$work/asked"); }
open() { mark; xcrun simctl openurl "$IPHONE" "$1"; }

mark; xcrun simctl launch "$IPHONE" "$app"
asked "/feed" feed
asked "/saw?app: phone,ios" says-it-is-the-app
open "ruken://g/moss-runner"; asked "/g/moss-runner" a-link
open "ruken://play"; asked "/saw?game has: nothing" a-game
open "ruken://drops?times=1"; asked "/drops?times=1" no-connection
sleep 3; xcrun simctl io "$IPHONE" screenshot ios/pictures/no-connection.png > /dev/null 2>&1
xcrun simctl terminate "$IPHONE" "$app"
echo "The iPhone app's tests passed. Look at ios/pictures/no-connection.png."
