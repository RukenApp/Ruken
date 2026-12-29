# Ruken for phones

The Android and iPhone apps (Slice 12a, [the spec](../../docs/superpowers/specs/2026-12-25-slice-11-texts-help-apps-design.md)). Each is ruken.io in the app's own window, so its screens are the site's and change with it. [Capacitor](https://capacitorjs.com) holds the window; what the app adds is small and its own:

| What | Android | iPhone |
|---|---|---|
| Tells the site it is the app: `window.rukenApp` is `{ kind: "phone", system: "android" or "ios", version }`, on ruken.io's own pages only, with `behindClock: true` where the next line holds | `RukenPlugin` | `RukenPlugin` |
| `ruken://ruken.io/g/moss-runner`, `ruken://g/moss-runner` and `https://ruken.io/g/moss-runner` open that page | `Links`, `RukenPlugin` | the same |
| The front page is for the web: its address opens the feed, here and on the site itself (`src/routes/(public)/+page.ts`) | `Links` | `Links` |
| Ruken's pages run behind the clock and battery, and keep clear of them with `--window-top` (`src/lib/ui/tokens.css`). A page that isn't ours starts under them. So does every page on an Android web view older than 140, which can't tell a page how high they are | `TopBar` | `App`, `NoConnection` |
| Other sites open in the phone's browser. The age check and GitHub stay in the app, as they lead back | `Links` | `Links` |
| No connection, kept inside the app (`screens/`) | `RukenWebViewClient` | `NoConnection` |
| Back closes an open sheet or takes it a step back, or goes back a page; from the first page it leaves Ruken as it was | `MainActivity` | a swipe from the edge |
| Full screen; second windows; the camera, which only the age check may ask for | `RukenChromeClient` | `Windows`; full screen is the web view's own |

Android 8 and later, with a web view (it updates with Chrome) of version 111 or later, which is what the site is built for. On an older one Ruken opens, but Back doesn't close sheets and No connection may not show.

A game never reaches any of it: the way in answers only ruken.io's own page, never a frame in it. `AppTest.java` proves that on a phone.

`links.tsv` holds the cases for `Links`, which both apps' tests read. `www` is made, not kept: `scripts/screens.ts` fills `screens/` with the site's words, colours, letters and icons.

## Build it

From this folder, with Node 24, pnpm 10 and, for Android, Java 21 and the Android SDK:

```sh
pnpm install --frozen-lockfile
pnpm run sync android        # again after a change here or to Capacitor
cd android && ./gradlew assembleDebug testDebugUnitTest lintDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

The app's tests, on the phone or emulator that `adb devices` shows: `scripts/android-tests.sh`. GitHub runs them on `main` and on a full run (`phone` in `ci.yml`).

The app people install is the release build, signed with Ruken's permanent key: a PKCS12 file with the alias `ruken`, kept outside this repository. An app signed with any other key can't update it.

```sh
pnpm run sync android && cd android      # with no RUKEN_SITE, so it opens ruken.io
read -rs RUKEN_ANDROID_KEY_PASSWORD && export RUKEN_ANDROID_KEY_PASSWORD   # typed, so no history keeps it
RUKEN_ANDROID_KEY=<file> ./gradlew assembleRelease
```

That makes `app/build/outputs/apk/release/app-release.apk`. Without the key it is `app-release-unsigned.apk`, which no phone installs. Raise `versionCode` for every new one.

On a Mac, for iPhone: `pnpm run sync ios`, then `scripts/iphone-tests.sh`, or open `ios/App/App.xcodeproj` in Xcode.

`RUKEN_SITE=<address> pnpm run sync` makes an app that opens another copy of the site. Sync again without it afterwards.

## What waits

- **Alerts** need a Firebase account, and on iPhone a paid Apple one.
- **`https://ruken.io` links opening by themselves on an iPhone** need the paid step. On Android those of a maker, a game, a clip, an invite and the feed do in the signed app, because `static/.well-known/assetlinks.json` names its key; a store that signs again with a key of its own needs that one added.
- **Downloads** (the money statement, press pictures, staff files) do nothing in either app yet: a web view leaves them to the app.
- **Buying through the stores** is step 12c. **The stores** are the paid step.
