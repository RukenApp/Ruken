# Ruken's computer app

ruken.io in a window of its own, built with Tauri for Linux, Mac and Windows. Every screen is the website's, so a change there shows here at
once. The app draws one page itself: No connection. Its words come from the website's, in every language, with each build (`scripts/words.ts`).

## Build and test

You need Node 24, pnpm 10, Rust 1.97 or newer and [Tauri's own needs](https://tauri.app/start/prerequisites/). From this folder:

```sh
pnpm install --frozen-lockfile
pnpm dev              # the app, on ruken.io
pnpm test             # the rules
pnpm build            # what this computer can build, in src-tauri/target/release/bundle

# On Linux, the real app against a stand-in for ruken.io:
pnpm build:test && xvfb-run -a dbus-run-session pnpm test:app
```

CI's `desktop` job does all of it on Linux, on `main` and by hand, and keeps the unsigned `.deb` for a week. There is
no AppImage: it would need its own video parts, and Tauri fetches its builder unpinned. Mac and Windows
are built on those computers. Both warn about an app that isn't signed. How they are given out
all the same is in `docs/superpowers/app-downloads.md`.

A new version changes the number in `package.json`, `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`.

## What the website can use

`window.rukenApp` is there before the page's own code, and only in the app:

| | |
|---|---|
| `kind` | `"computer"` |
| `version` | such as `"0.1.1"` |
| `system` | `"mac"`, `"windows"` or `"linux"` |
| `notify({ title, body })` | a notice of the computer's own. Nothing shows while Ruken's window is in use |

A link that opens the app is the page's address with `ruken` for `https`: `ruken://ruken.io/@fern`.

## The bar at the top

On a Mac, Ruken's page runs under the window's own bar and its three buttons (`src/bar.rs`). The app sets `--window-top` on the page's root to
the bar's height, 0 in full screen, and the website keeps what a person reads or presses below it. A page that isn't Ruken's knows nothing of
it, so it stands under a green bar. Windows and Linux can't show a page under their own buttons: there the bar takes Ruken's green on Windows 11
and where GTK draws it, as on GNOME, and is dark elsewhere.

## A new version

The app can't update itself yet. The website says "A new version is ready" on the feed once a newer file is listed for that computer
(`src/features/pages/apps/downloads.ts`), and "This version is too old" to one older than `OLDEST` in `src/features/app-version/version.ts`.

## Rules to keep

- **No page from the web can call the app.** The app asks the page twice a second what it wants (`src/watch.rs`), and `capabilities` stays
  empty. Its script signs each answer with a word that only that run knows, so another site's page can't answer either. On Linux, Tauri can't tell a game's frame from the page around it, so a permission given to ruken.io would be given to every game.
- **Only Ruken stays in the window.** Other sites open in the person's own browser. The age check and connecting GitHub stay, as they lead back to a
  page that must know who is signed in (`THERE_AND_BACK` in `src/site.rs`). GitHub stays only for someone who came from
  `/make/github`; any other link to it opens outside.
- **The updater isn't here yet.** It needs a key that is made in the paid step of the spec. Until then a new version is downloaded by hand.
