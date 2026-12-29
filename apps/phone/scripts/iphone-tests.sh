#!/usr/bin/env bash
# The iPhone app's own tests, on a Mac with Xcode: the links, then the app in the simulator against tests/site.ts, which
# writes down what it was asked for. IPHONE names the simulator. Pictures of each step go in ios/pictures.
set -euo pipefail
cd "$(dirname "$0")/.."
export RUKEN_SITE=http://localhost:4180
IPHONE="${IPHONE:-$(xcrun simctl list devices available | sed -n 's/^ *\(iPhone[^(]*[^( ]\) *(.*/\1/p' | head -1)}"
work=$(mktemp -d) app=io.ruken.app
mkdir -p ios/pictures

swiftc -o "$work/links" ios/App/App/Links.swift ios/tests/LinksTest.swift
"$work/links" links.tsv
swiftc -o "$work/says" ios/tests/Says.swift

node tests/site.ts > "$work/asked" & site=$!
# The app goes back to opening ruken.io, however this ends.
trap 'kill "$site"; env -u RUKEN_SITE pnpm run sync ios > /dev/null' EXIT
pnpm run sync ios
xcodebuild -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "platform=iOS Simulator,name=$IPHONE" -derivedDataPath "$work/build" build

# An iPhone refuses plain http. This copy alone may use it on this computer, as Android's debug build may.
built="$work/build/Build/Products/Debug-iphonesimulator/App.app"
/usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$built/Info.plist"
codesign --force --sign - "$built"

xcrun simctl bootstatus "$IPHONE" -b
xcrun simctl install "$IPHONE" "$built"
# The first link from elsewhere asks "Open in Ruken?", which nobody is here to press. This simulator remembers a yes.
xcrun simctl spawn "$IPHONE" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->ruken" -string "$app"

# Waits until the site was asked for this, after the lines it had before.
asked() {
  for _ in $(seq 60); do
    if tail -n "+$((seen + 1))" "$work/asked" | grep -qxF "$1"; then echo "ok: $1"; xcrun simctl io "$IPHONE" screenshot "ios/pictures/$2.png" > /dev/null 2>&1; return; fi
    sleep 0.5
  done
  echo "never asked for: $1"; cat "$work/asked"; exit 1
}
# Waits until the phone shows these words.
says() {
  for _ in $(seq 20); do
    xcrun simctl io "$IPHONE" screenshot "ios/pictures/$2.png" > /dev/null 2>&1
    if "$work/says" "ios/pictures/$2.png" "$1" > "$work/seen"; then echo "ok: says $1"; return; fi
    sleep 0.5
  done
  echo "never said: $1"; cat "$work/seen"; exit 1
}
mark() { seen=$(wc -l < "$work/asked"); }
open() { mark; xcrun simctl openurl "$IPHONE" "$1"; }

mark; xcrun simctl launch "$IPHONE" "$app"
asked "/feed" feed
asked "/saw?app: phone,ios" says-it-is-the-app
open "ruken://g/moss-runner"; asked "/g/moss-runner" a-link
open "ruken://play"; asked "/saw?game has: nothing" a-game
# Every time, as the web view asks again by itself before it gives up.
open "ruken://drops?times=99"; asked "/drops?times=99" no-connection
says "No connection" no-connection
# It fails again while that screen is up, as when Try again finds nothing.
open "ruken://drops?times=98"; asked "/drops?times=98" still-no-connection
says "Still no connection" still-no-connection
# Back from the page that came at last goes to the one before the trouble, past both of those screens.
open "ruken://back"; asked "/saw?play is shown" back-past-no-connection
xcrun simctl terminate "$IPHONE" "$app"
echo "The iPhone app's tests passed. The pictures are in ios/pictures."
