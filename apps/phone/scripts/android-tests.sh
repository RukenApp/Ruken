#!/usr/bin/env bash
# The Android app's own tests, on the phone or emulator that `adb` sees. WAIT_MS gives a slow emulator longer.
set -euo pipefail
cd "$(dirname "$0")/.."
export RUKEN_SITE=http://localhost:4180

node tests/site.ts & site=$!
# The app goes back to opening ruken.io, however this ends.
trap 'kill "$site"; env -u RUKEN_SITE pnpm run sync android > /dev/null' EXIT
pnpm run sync android
for port in 4180 4181; do adb reverse "tcp:$port" "tcp:$port"; done
cd android
results=app/build/outputs/androidTest-results
rm -rf "$results"
./gradlew connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.waitMs="${WAIT_MS:-15000}"
# Gradle also ends well when the tests couldn't be put on the phone, as beside a Ruken signed with another key.
if ! grep -rqs --include='*.xml' '<testcase' "$results"; then
  echo "No test ran. Is another Ruken on the phone? Remove it first: adb uninstall io.ruken.app" >&2
  exit 1
fi
