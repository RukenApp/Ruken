# Ruken's apps, from ruken.io

Until the apps are in the stores, people get them from `/apps` (Get the apps, `src/features/pages/apps/`), which Home and the menu link to. The files are in the live R2 bucket under `apps/<version>/`, and `/apps/get/<file>` gives out only those listed in `downloads.ts`.

None of them is signed by a paid account, so each device warns, and the page says how to go on:

| Device | File | What people meet |
|---|---|---|
| Mac | `Ruken-mac.dmg`, for both kinds of Mac, with an ad-hoc signature | [Open Anyway](https://support.apple.com/en-us/102445) in System Settings |
| Windows | `Ruken-windows.exe` | "Windows protected your PC". Where [Smart App Control](https://support.microsoft.com/en-us/topic/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003) is on, the app can't be opened at all |
| Linux | `Ruken-linux.deb`, for Intel and AMD. Built on Ubuntu 24.04 it needs glibc 2.39, so nothing older than that or Debian 13 | Nothing |
| Android | `Ruken-android.apk`, signed with Ruken's own key | A question about installing from the browser. From 2027 Google wants [every maker registered](https://developer.android.com/developer-verification) |
| iPhone, iPad | None: Apple allows a website to give out apps [only in the EU, to approved makers](https://developer.apple.com/support/web-distribution-eu/) | The page shows how to add Ruken to the Home Screen |

## Give out a new version

1. Raise the version (`apps/desktop/README.md`, `apps/phone/android/app/build.gradle`).
2. Build each file: the Mac's on a Mac, Windows by running the `Windows app` workflow by hand, Linux from the `desktop` job's kept file, Android on the Mac that has the key.
3. Run that very file on the device it is for. A file that hasn't been run is not listed.
4. Put it in R2 under its new version. Never replace a file that is out.
5. Change its line in `downloads.ts`: version, size and SHA-256. The page offers it once that is live.
6. Download it from ruken.io and compare its SHA-256 with that line.

The Android key is the owner's alone, kept on their Mac and in their own backup, never in GitHub. Every Android update must be signed with it: with another key, people have to delete the app first.
