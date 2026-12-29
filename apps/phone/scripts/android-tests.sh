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
./gradlew connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.waitMs="${WAIT_MS:-15000}"
