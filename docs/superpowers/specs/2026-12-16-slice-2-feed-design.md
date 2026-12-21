# Slice 2: Feed (watching, signed out) — design and plan

Roadmap "Slice 2: Feed" in `docs/superpowers/plan.md` (section 1) and its queue row (lane 3, waits on slice 1 merged). This one document is the brief: outcome, boundaries, contracts, acceptance criteria, plan. Reference for every screen here: **Instagram Reels** (the feed, the pager, the rail), with the gamepad layer after **Xbox Game Pass**. Picture of record: `docs/mockups/player/feed-a-reels.html` (approved 2026-12-06 00:41 UTC); where this spec and the mockup differ, the mockup wins.

## Outcome

Anyone, signed out, opens the `ruken` Worker and swipes game clips:

- `/feed` plays the Fresh tab from the ranker (private over `PRIVATE`, open fallback), one clip per screen, with the whole approved chrome;
- clips are plain MP4s in up to five sizes, served by the app with HTTP Range, picked by Auto, muted until one tap on Sound;
- `/feed/followed` and `/feed/your-turn` show their drawn signed-out states; `/search` finds live games and their makers; `/g/<slug>` opens that game's clip first and carries on into the feed;
- Share works signed out with Ruken's own ShareCard; every tap that needs an account opens SignInAskCard; no tap reaches a 404;
- the encoder makes the MP4 ladder, and a one-off job re-encodes stored clips and (after the owner's yes) removes the HLS files;
- the four files RukenPrivate type-checks against are on `main` at their V1 paths, and the follow-up pull request in RukenPrivate is specified.

Not here: sign-in, accounts, the cookies notice, Play itself and the game page (slice 3); the maker form, clip upload and the profile page (slices 4 and 7); Like, Save, Repost, Follow, taste, sends, Your turn's content, Good pick and "caught up" for a learned viewer (slice 5); the landing at `/` (slice 6); Members in search (slice 7); fan clips, live streams, the playing-now mark (slice 10a); the Video quality setting (after launch). Their buttons are drawn now and behave as "Taps before slices 3 to 5" says.

## What is the owner's and what is ours

- **The owner's, already decided.** The routes (`/feed`, `/feed/followed`, `/feed/your-turn`, `/search`, `/g/<slug>`, and `/` redirecting to `/feed` until slice 6). The ladder: short sides 240, 360, 480, 720, 1080, capped at the source, H.264 and AAC, `-movflags +faststart`, zero start gap. The re-encode and HLS clean-up are built and proven on local and preview data first; **any write or delete in the production `ruken-games` bucket needs the owner's explicit yes**. The full `feed-a-reels.html` chrome is rendered signed out; the custom ShareCard (nothing native, 2026-12-04 23:33 UTC) shares `/g/<slug>`; signed-in-only taps open SignInAskCard. The `PRIVATE` contract is kept exactly. Auto only, no quality setting (2026-12-04 22:09 UTC). First open: only the Sound button pulses, no words and no "swipe up" hint (2026-12-06 00:19 and 00:25 UTC; this replaces the "as V1" hints in plan row 77). Resolved recommended choices (2026-12-17 05:42 UTC): `SignInAskCard`'s "Sign in" and "Make an account" open a coming-soon `MessagePage` at `/sign-in` and `/sign-up` with Back to `/feed` until slice 3; `@js-temporal/polyfill` `0.5.1` approved for byte-pinned `src/lib/clock.ts`; game pictures table deferred to slice 3; Sound pulse not stored across visits; `/g/<slug>` keeps opening the clip at the top of the feed with the game page over it in slice 3.
- **Ours.** Everything about how it is built below.
- **The bar.** Screens: the approved mockup at the four layouts, judged against shots from the preview. The rest: the spec's own measures (first clip playing within 2.5 s on a 4G profile, the app's own script under 150 KB compressed on first load, every layout green on Chromium and WebKit, no flake in 20 runs).

## Facts read for this spec (2026-12-16, read only)

- This repo at `bf3f9d8`: `src/routes/` has only the frame's empty `/`, `/health`, `/privacy`, `/cookies`; `src/lib/machines/player.ts` has `loading, playing, paused, ended, stalled, failed` (no `ready`); `ClipPlayer.svelte` takes one `tall` and one `wide` address and draws its own Sound button; `root.ts` reads only `HYPERDRIVE` and the two service settings; `cloudflare/encoder/` is V1's HLS ladder pinned by `tests/v1-copies.test.ts`, with `standby.ts` answering 503; `wrangler.jsonc` binds `GAME_FILES`, `MEDIA`, and in production `PRIVATE` and `ENCODER`; the preview Worker binds `GAME_FILES` to `ruken-preview-games` and has no `PRIVATE` or `ENCODER`.
- V1 at `fc1b05c`: `src/features/feed/` (`ranker.ts`, `public-ranker.ts`, `service.ts`, `feed-public.ts`, `search.ts`, `share.ts`, `sound.ts`, `tabs.ts`), `GET /api/feed?after=`, `GET /healthz/feed`, `/search?q=` as a page load (V1 has no `/api/search`), `/api/still/<key>`, media served by the games Worker's gate (`src/features/play/gate.ts`: Range, etag, `immutable`), `src/lib/files/byte-range.ts`, `src/features/games/streams.ts` and `cloudflare/encoder/durable-object.ts`.
- RukenPrivate at `30a85f9`: the Worker exposes `feed.page`, `feed.notes`, `feed.health` over Workers RPC and imports exactly four app files by path under `.app/src/`: `features/feed/ranker.ts` (`FEED_MAX`, `PLAY_ROW`, `isRankedPageOrBadCursor` and the types), `features/feed/public-ranker.ts` (`MORE_AT_LEAST`), `lib/clock.ts` (`chicagoDayOf`), `lib/random.ts` (`seededNumber`). Its workflow checks out the app's `src/` only, loads the `FEED_PUBLIC` secret into the `ruken` Worker, and after a deploy reads `/healthz/feed` on ruken.io. No `sendLimits` exists there today, so the contract is `feed.page`, `feed.notes`, `feed.health`.
- Database: `GameClip` holds one clip per game and shape (`@@unique([gameId, shape])`), its key `clips/<publicId>/<shape>-<16 hex>.<mp4|webm|mov>`, and nothing about encoded sizes. V1 kept stream state in bucket marks, never in the database.

## Boundaries

- **Dependencies.** One approved dependency: `@js-temporal/polyfill` `0.5.1` (server-only, keeping `src/lib/clock.ts` byte for byte for RukenPrivate). Nothing else; no video library, no hls.js, no swipe library (CSS scroll snap and the native `<video>`).
- **Spend.** None. MP4s leave R2 through the Worker with no bandwidth charge; the re-encode runs on a builder's machine or a CI runner.
- **Bindings** (root only): `GAME_FILES` (read), `PRIVATE` (production only, absent elsewhere), `ENCODER` (production only), and the secrets `FEED_PUBLIC` and `JOBS_SECRET` by name. `MEDIA` stays bound and unused in this slice.
- **Data.** One additive migration (below), rehearsed forward and back on a local Postgres and the Neon `preview` branch before `main`. No production row is rewritten except `GameClip`'s new columns, written by the owner-gated job.
- **Production R2.** No code path in the app writes or deletes in `ruken-games` in this slice. Only `scripts/reencode-clips.ts` can, and only with the gate in "The one-off job".
- **ruken.io is not touched** (slice 6). `/api/v1` gains and loses nothing: no file under `src/routes/api/v1/` is added in this slice, and no CLI-facing shape is defined here.
- **Privacy.** Every viewer is the crowd in this slice (nobody is signed in), so the ranker is told nothing about a person. The public repo names only the three public feed settings; V1's `tests/feed-private-boundary.test.ts` is ported and guards it.
- **Words.** No English under `src/` outside `src/lib/words/`.

## 1. Routes, layouts and input

### Routes

| Address | What it shows | Server load |
|---|---|---|
| `/` | 307 to `/feed` (until slice 6 puts the landing here) | none |
| `/feed` | Fresh | first page from the feed use case |
| `/feed/followed` | Followed, signed out: `#followedout` | none in this slice |
| `/feed/your-turn` | Your turn, signed out: `#yourturnout` | none in this slice |
| `/search`, `/search?q=` | SearchPage | `q` cut to 80 characters and trimmed; empty looks nothing up |
| `/g/<slug>` | Fresh with that game's clip first | the game's item, then the first page without it |
| `/api/feed?after=<cursor>` | the next page as JSON | see section 3 |
| `/healthz/feed` | which ranker answers | see section 3 |
| `/media/<key>` | a ladder file, a poster or a maker's photo | see section 2 |
| `/sign-in`, `/sign-up` | small MessagePage saying sign-in is coming soon, with Back to `/feed` (until slice 3) | none |

The three feed tabs and `/g/[slug]` share one layout (`src/routes/feed/+layout.svelte` holding the top row with Tabs, Search and Sound; `/g/[slug]` renders the same feed screen with Fresh lit). Moving between tabs is client navigation, so the sound choice and the loaded Fresh list survive it. `/g/<slug>` for a slug that is not a live game, or is rated 18+, is the existing not-found page with status 404 (no stub, owner 2026-12-11 15:13 UTC). The address stays `/g/<slug>` while the person swipes on; a reload shows the same clip first.

The not-found page's "Go to the feed" and `Frame.svelte`'s `back()` fall back to `/feed`. `Frame.svelte` adds a `fullBleed` mode (`overClip`) for `/feed/*` and `/g/[slug]` while keeping root `data-state`, `data-errors`, `data-analytics`, telemetry, `startPad` (`GamepadHelpCard`), and connection context active, so `FeedScreen` renders `<AppShell look="overClip">` edge to edge without double-wrapping a solid `AppShell` or hiding already-loaded clips when the network drops. Solid pages keep the frame’s solid `AppShell`. Search supplies its own sticky row with Back, the field and gamepad help. Other solid pages keep `TopRow`.

### The four layouts

Match [Feed A](../../mockups/player/feed-a-reels.html) and the [shared styles](../../mockups/player/shared.css) at 820x1180, 360x640, 844x390 and 1440x900. The owner’s 2026-12-17 instruction was “Shrink things to fit to deal with the toolbar.” Keep the tablet layout unless the viewport is an upright phone up to 600px wide, a sideways phone up to 500px high or a desktop at least 1100px wide and 600px high. A sideways tablet plays the wide clip with the same vertical actions, Settings label, one-line description and bottom menu as an upright tablet.

Check 768x560, 1024x640, 1080x660, 1133x590, 1024x520, 1024x768, 601x640, 640x680 and 768x801. Shrink controls and spacing in place, letting the rail extend beside the menu. Check 360x540 and 844x320 with phone browser bars and 1100x600 at the desktop boundary. Keep glass on controls over clips. Use solid felt for cards and empty tabs. Blur the failed clip and hide its description while keeping the maker, title and Play clear of the retry card.

| Piece | Tablet | Phone portrait | Phone landscape | Desktop landscape |
|---|---|---|---|---|
| Clip | upright or wide file by orientation, edge to edge | upright file, edge to edge | wide file, edge to edge | wide file, edge to edge |
| Top row | Wordmark left, Tabs middle, Search right | Sound left, Tabs middle, Search right; no Wordmark | MenuBar left, Tabs middle, Search right | MenuBar (with Wordmark) left, Tabs middle, Search right |
| MenuBar | bar at the bottom middle | bar at the bottom middle | in the top row, left | floating top left |
| ClipInfo (face, maker, Follow, game name, one line, Play) | bottom left, above the MenuBar | bottom left, above the MenuBar | bottom left; the one line is hidden | bottom left, 560 wide |
| ActionRail | column, right; Like, Save, Repost, Share, More or less, Sound | column, right; Like, Save, Repost, Share, More (…); Sound is in the top row, More or less is behind … | row, bottom right | row, bottom right |
| Previous and Next | none (swipe) | none | none | two buttons, right middle |
| Cards (Share, More ways, QR, Sign in first) | rise from the bottom | rise from the bottom | a card in the middle | a card in the middle |

Rules measured on every layout and both engines: nothing spills past the screen, no two controls overlap, every target is at least the library's target size, the clip covers the screen with `object-fit: cover`, and at 360x640 the three tabs fit one row beside Sound and Search.

### Input

| Way | Next and previous clip | Tabs | On the clip |
|---|---|---|---|
| Touch | swipe up and down (scroll snap, one clip per stop) | swipe sideways (V1's `stepOfSwipe`: at least 60 px and twice as far sideways as up or down) | buttons |
| Mouse and trackpad | wheel; Previous and Next on desktop | two-finger sideways swipe (V1's wheel-rest rules, ported with their tests) | buttons |
| Keyboard | Arrow Up and Down, Page Up and Down | Tab reaches the tab list; the arrow keys inside it move, Enter chooses | Arrow Left and Right move along the clip's buttons; Enter or Space presses the one in focus; with nothing in focus Enter presses Play; `M` turns sound on and off; Escape closes a card |
| Gamepad | D-pad or left stick up and down | shoulders | D-pad or left stick sideways moves along the buttons; bottom face button chooses (Play first); right face button closes a card; back triggers move along the MenuBar; middle button opens GamepadHelpCard; the top face button ("Game page" in the mockup) does nothing until slice 3 |

Focus: the ring shows only for keyboard or gamepad focus (`FocusRing`, `input-way.ts`). After a clip change the focus stays on the same control of the new clip (Play by default), never on a control that scrolled away. A card traps focus. On keyboard or gamepad dismissal, return focus to the opener. A tap or click to dismiss leaves no ring on the opener. With a gamepad the top row gains GamepadHelpButton and search opens GamepadKeyboard. V1's `tests/browser/feed-shortcuts.test.ts` is read during the port; where it names a key this table lacks, V1's key is added, not dropped.

Reduced motion: no pulse animation (a still ring instead), cards appear without sliding, clip changes snap without smooth scrolling.

### Taps before slices 3 to 5

Nobody can sign in until slice 3, so every viewer is signed out. No tap may reach a missing page.

| Tap | Before its slice | Becomes |
|---|---|---|
| Play | SignInAskCard (the drawn signed-out answer); sends the "Play tapped" analytics event when analytics is on | slice 3: the game, Join, or sign in then the game |
| Like, Save, Repost, Follow, More or less like this, … | SignInAskCard through the one guard (the Command machine's `signedOut` arrow) | slice 5 |
| Share | ShareCard in its signed-out state (`#share.shareout`): the link `/g/<slug>` on the app's own origin, Copy link (Copied), More ways (the library's list, each opening that app with "Play <name> on Ruken" and the link, or copying first where the app takes no link), QR code, and "Sign in to send it to friends" which opens SignInAskCard. No `navigator.share` | slice 5 adds friends |
| The clip itself | nothing (no pause on tap: the tap is promised to the game page, and a habit taught now would be untaught in slice 3) | slice 3: the game page |
| The maker's face and name | words and a picture, not a link (V1's rule for a maker with no listed page) | slice 4 or 7: the profile page |
| Followed, Your turn | the tab opens its signed-out state: "Sign in to see makers you follow" or "Sign in to see games friends send", "It's free. You only need a phone number.", and the two drawn buttons (`Sign in` and `Make an account`, matching `feed-a-reels.html`), which open `/sign-in` and `/sign-up` | slice 5 |
| Search | works: a game row opens `/g/<slug>`; a maker row is words with Follow (SignInAskCard), not a link | slice 7: profiles and Members |
| MenuBar: Feed | `/feed` | |
| MenuBar: Studio, Inbox, You | SignInAskCard | slices 3 to 5 |
| SignInAskCard's "Sign in" and "Make an account" | open `/sign-in` and `/sign-up` (a small MessagePage saying sign-in is coming soon, with Back to `/feed`) | slice 3 |
| Sound | works | |

SignInAskCard remembers the address and the action it was opened from in memory, in the shape slice 3's return needs (V1's `rememberPress`), so slice 3 only adds the destination.

## 2. The MP4 ladder and the media pipeline

### The ladder (`cloudflare/encoder/ladder.ts`)

`VERSIONS` and `versionsFor(width, height)` keep V1's rule and numbers: 240 for every clip (so a slow line always has a file), and each of 360, 480, 720, 1080 only when the source's short side reaches it. Video rates 250, 600, 1000, 2500, 4500 kbps with `maxrate` 1.1 times and `bufsize` 2 times; sound 48 kbps mono at 240, 96 at 360 and 480, 128 at 720 and 1080. The short side is the version's size and the long side follows the source's shape, kept even, read inside the filter so a phone's turned clip comes out upright.

`ffmpegArgs` changes from one HLS output to one run with one MP4 per version, plus a poster. What every file must be, checked by `ffprobe` in a test over the real encoder image (not by pinning the argument list):

1. H.264 (`main` profile, `yuv420p`) and AAC, or video only when the source has no sound;
2. `moov` before `mdat` (`-movflags +faststart`);
3. zero start gap: the file's `start_time` is 0, the video stream's `start_pts` and `start_time` are 0, the first frame is a key frame, and the sound starts within one AAC frame of 0. The video is encoded with no B-frames so no edit list shifts its first frame; timestamps are made to start at zero;
4. a key frame at 0 and every 2 seconds, so a clip that loops or starts again never waits for one;
5. no rotation tag and even sides;
6. no metadata from the source (no location, device or title).

Beside the files the run writes `poster.jpg` (the frame at 0, short side at most 720) and the encoder answers `facts.json`: `{ width, height, durationMs, hasAudio, sizes }`.

`server.ts` keeps its shape (one request is one clip: the original in, a tar out, nothing kept) and answers a tar of `<size>.mp4`, `poster.jpg` and `facts.json`. The `Dockerfile` changes only if the files it copies change name.

### R2 keys

| What | Key | Served |
|---|---|---|
| The original (unchanged) | `clips/<publicId>/<shape>-<16 hex>.<mp4\|webm\|mov>` | not by the app in this slice |
| A ladder file | `clips/<publicId>/mp4/<shape>-<16 hex>/<240\|360\|480\|720\|1080>.mp4` | `/media/<key>` |
| The poster | `clips/<publicId>/mp4/<shape>-<16 hex>/poster.jpg` | `/media/<key>` |
| The made mark | `clips/<publicId>/mp4/<shape>-<16 hex>/facts.json`, written last | never |
| The failed mark | `clips/<publicId>/mp4/<shape>-<16 hex>/failed` (`{ tries, at }`, V1's rule: again after an hour, given up after three) | never |
| V1's HLS (to remove) | `clips/<publicId>/hls/<shape>-<16 hex>/…` and its `ready` and `failed` marks | never |
| V1's stills (left alone) | `clips/<publicId>/stills/…` | never |

The ladder sits inside the game's own clips folder, as V1's stream did, so emptying a game's folder takes it too. A new upload has a new 16 hex, so every address is new and may be kept for ever.

### Making a ladder (`src/features/feed/` is not its home)

The pipeline is a games concern, started here because this slice needs it: `src/features/games/ladders.ts`, a port of V1's `streams.ts` with the same guarantees and tests, renamed for what it makes.

- `makeLadder(deps, clipKey)` answers `"made" | "gone" | "failed"`. It reads the original, sends it to the encoder, writes each file under the ladder folder, checks the clip still exists, and writes `facts.json` last. A clip removed at any point leaves nothing behind. A failure empties the folder and writes the failed mark.
- Files are streamed into the bucket with the length from the tar header, never held whole in memory (a 60 second 1080 file is about 35 MB).
- `recordLadder(repo, files, clipKey)` reads `facts.json` and writes the `GameClip` row only (section 4). The feed shows a clip only when its `GameClip` row has a ladder, so a half-made ladder is never played.
- Ports: `FileStore` (`src/lib/files/store.ts` and `r2-store.ts`, ported from V1 with `tar.ts` and their tests) and `Encoder` (V1's `encoderOver`).
- `cloudflare/encoder/durable-object.ts` replaces `standby.ts`: V1's class (one object per clip key, an alarm does the work, the Container is destroyed after) calling `makeLadder`. It has no caller in this slice (clips are sent in slice 4, which also calls `recordLadder` when the alarm ends); it lands now so the class, the image and the ladder deploy as one tested unit. `wrangler.jsonc` keeps the `containers` block and the `encoder-1` tag unchanged; no `deleted_classes`, ever.

### Serving (`GET` and `HEAD /media/<key>`)

A route in the app Worker, reading `GAME_FILES` through the root's `FileStore`. V1 served media from the games Worker's gate; that Worker's code returns with play in slice 3, and until then the app serves its own clips from its own origin, so the player needs no CORS and Resource Timing is readable.

- Serves only a key that is exactly a ladder file, a poster, or V1's maker photo key (`PHOTO_KEY`, ported from `gate.ts` with its tests). Anything else, originals and marks included, is 404 with `cache-control: no-store`.
- `accept-ranges: bytes`; one `bytes=` range answers 206 with `content-range` and `content-length`; several ranges or none answer 200 whole; a range past the end answers 416 with `content-range: bytes */<size>` (V1's `parseRange`, ported with its tests). WebKit's first `bytes=0-1` probe must get a correct 206.
- `etag` from the bucket; `If-None-Match` answers 304.
- `cache-control: public, max-age=31536000, immutable`; `content-type` from the key (`video/mp4`, `image/jpeg`, `image/png`, `image/webp` via `src/lib/files/content-types.ts`), never from what was uploaded; `x-content-type-options: nosniff`.
- The body is the bucket's stream, never buffered.

`/api/still/<key>` (V1, made with the `MEDIA` tool) is not ported here: every picture this slice shows is the encoder's poster. It returns with the slice that needs a frame at a chosen second (the landing, slice 6). Nothing in `/api/v1` names it.

### Picking a size (Auto)

A pure function in `src/features/feed/pick-size.ts`, unit-tested as a table:

```ts
pickSize(input: {
  sizes: readonly number[];      // this clip's ladder, ascending
  boxShortPx: number;            // the clip box's short side in CSS pixels
  pixelRatio: number;            // capped at 2
  saveData: boolean;             // navigator.connection?.saveData
  kbps: number | null;           // measured, else navigator.connection?.downlink, else null
}): number
```

- `need`: the smallest size at or above `boxShortPx * pixelRatio`, else the largest.
- `ceiling`: 240 with Save-Data; otherwise the largest size whose video plus sound rate is at most 0.7 of `kbps`; with no number at all (WebKit has no connection facts), 480.
- The answer is the smaller of the two, never below the ladder's smallest.
- `kbps` is measured from the last finished clip download (Resource Timing: bytes over time, same origin), smoothed, kept in memory for the open tab.
- A size is picked once when a clip's player is made and never changed while it plays (no seek, no swap: the Safari stall came from those). Try again after `failed` picks one size down.
- Ahead: the next clip is given `preload="auto"` once the one on screen is `playing`; with Save-Data nothing is loaded ahead. At most the clip on screen and two neighbours hold a `<video>`; the rest of the list are posters.

### `player.ts`, `loader.ts`, `ClipPlayer`

- `player.ts` gains `ready` (the spec's own list: loading, ready, playing, stalled, failed): `loading → ready` on `canplay`, `ready → playing`, and `loading → failed` through `stalled` as today. A clip loaded ahead rests in `ready`. `tests/lib/machines/` gets the new arrows; the catalogue's "held at one state" story gains `ready`.
- A watchdog on the one wait budget (`budget.ts`, injected clock): a clip `loading` or `stalled` for the whole budget goes to `failed`. No spinner without an end.
- `ClipPlayer.svelte` gains, all optional so the MediaViewer and its stories are unchanged: `active` (only the clip on screen plays; the others pause at 0), `loop` (the feed loops; `ended` is never reached there), `preload`, `sound={false}` (the feed draws Sound in its own top row or rail and binds `muted`), and a `failed` snippet so the feed can draw the mockup's card: "This clip won't play", "Check your Wi-Fi or data, then try again, or go to the next game.", Try again, Next game, with the game's name, maker and Play still showing (owner card 2026-12-05 23:16 UTC). It keeps `data-state` and `data-muted`.
- `loader.ts` is used as it is for the feed page: `loading → ready → loadingMore → ready`, `moreFailed` with Try again, `end`, and `failed` on the first load. Offline at the end of what is loaded shows NoConnectionCard with Try again (the shell's `connection.ts`); the loaded clips stay.

### Sound

- `src/features/feed/sound.ts` (V1's rule): sound is off on every load and kept in memory for the open tab, so it carries across clips, tabs and client navigation, and a reload starts quiet. Nothing is written to the device.
- One tap on Sound unmutes the clip on screen inside the tap; every later clip starts with sound. If the browser refuses a clip that starts with sound, that clip plays muted and the Sound button shows off: the button never claims sound it cannot give.
- **The pulse (SoundCue).** From the first clip reaching `playing` on a fresh load, while sound is off, the Sound button pulses (the mockup's ring; a still ring with reduced motion). It stops for the rest of the tab's life at the first tap on Sound, or when the person leaves the first clip. No words, no card. The feed root carries `data-sound-cue="on|off"` for tests. It is not stored across visits: it pulses on each fresh load until Sound is tapped or the first clip is left, keeping nothing on the device before cookie consent.

### The one-off job (`scripts/reencode-clips.ts`)

One script for local, preview and production, so what is proven is what runs. It uses the same `makeLadder` and `recordLadder`, the encoder image built from `cloudflare/encoder/Dockerfile` and run with Docker on the machine, a `FileStore` over Cloudflare's R2 API with the existing token (or a folder for a local run), and Prisma over a direct address. It never goes through the Worker.

| Step | What it does | Default |
|---|---|---|
| `plan` | lists every `GameClip` and `GameHeldClip` key, whether its original exists, whether its ladder is made, and every HLS and mark key it would remove; writes the list as a file | always runs first; changes nothing |
| `encode` | for each clip with no `facts.json`: `makeLadder`, then `recordLadder` for `GameClip` rows (`GameHeldClip` keys get `makeLadder` and `verify`/`clean-hls` for their R2 files without writing `GameClip` columns). Idempotent: a made ladder is skipped; a second run changes nothing | needs `--write` |
| `verify` | for every clip: each file in `facts.json` exists with its size, `/media/` answers 200 and a correct 206 for it, and `ffprobe` on the 240 file shows a zero start | read only |
| `clean-hls` | removes `clips/<publicId>/hls/…` and its marks, one clip at a time, **only for a clip that `verify` just passed**, and never an original, a ladder or a still | needs `--delete`; refuses unless `verify` is green for every clip in the run |

Where it may write follows `seed-preview.ts`'s guard: this machine, or the Neon `preview` branch and `ruken-preview-games` from the preview workflow or a builder's approved run. **Production** (`ruken-games` and the live database) additionally needs `--production` and `--owner-approved=<UTC time of the owner's yes>`, is run by hand by the coordinator, never from CI, and its `plan` output is shown to the owner first. `encode` and `clean-hls` are two separate approvals: the HLS files are deleted only after every clip has its MP4s and the feed has been walked on them (owner card 2026-12-04 22:09 UTC). The run's summary (counts, no keys of real makers' clips in public logs beyond the public key shape) goes in the pull request.

Order: (1) local, against seeded fixtures with planted HLS keys; (2) preview, the same; (3) the owner's yes, production `encode` and `verify`; (4) a walk of the production feed on the workers.dev address; (5) the owner's second yes, production `clean-hls`. A clip whose original is missing or will not encode is listed, left as it is, and absent from the feed; it is not a reason to stop the rest.

### `tests/v1-copies.test.ts`

The file changes with the units that change what it pins:

- the rows for `cloudflare/encoder/ladder.ts` and `server.ts` go when unit C changes them (and `Dockerfile`'s only if it changes); `tests/cloudflare/encoder-ladder.test.ts` (ported from V1, rewritten for MP4) takes their place;
- the row for `prisma/schema/games.prisma` goes when unit B edits the schema; the 31 migration rows stay, and "keeps all 31 of V1's migrations" stays true (a new migration is a new file, not pinned);
- four rows are added in unit A, each byte for byte from V1 at `fc1b05c`:

| File | SHA-256 |
|---|---|
| `src/features/feed/ranker.ts` | `42af623b171c2e7680bc0954d077995638b30d599ef57a695ca98bfeda905677` |
| `src/features/feed/public-ranker.ts` | `a8d24b15f2f5a7e5d36864bb04e43737980e04b1be3b60aa70053768b0c02500` |
| `src/lib/clock.ts` | `492fb0dd1cbb3549267de3eeb496dc549474be4a84276c8dace466c2234bfe0e` |
| `src/lib/random.ts` | `42e7fbdad7fd6e876b2728cbefe4975215dd6afd0dc2becaa5c4d6edf45bf0fd` |

  All four rows hold (`@js-temporal/polyfill` `0.5.1` is approved). The file's header says which rows are the database, which are the `PRIVATE` contract, and why the encoder's left.

## 3. Ranking, the `PRIVATE` contract and the HTTP contracts

### The contract files

`ranker.ts`, `public-ranker.ts`, `src/lib/clock.ts` and `src/lib/random.ts` are copied at their V1 paths, byte for byte, and pinned. Nothing in them is edited to fit this repo; this repo fits them. RukenPrivate checks out `src/` alone and type-checks under stricter flags than ours, so these four files import only each other and `@js-temporal/polyfill` (a test reads their imports and forbids any other local module or npm package). `RankRequest.v` stays 1; `FeedFacts` grows only by optional fields.

`src/lib/clock.ts` is the wall clock for domain code (`Clock`, `systemClock`, `chicagoDayOf`); `src/lib/machines/budget.ts`'s timer clock is a different thing and keeps its name there.

### The feed use case (`src/features/feed/service.ts`, a port of V1's)

`page(after, asking, viewerId)` keeps V1's behaviour and tests:

- games offered to a ranker: every live game with a live pull, none rated 18+, and (new) only games with at least one clip whose ladder is recorded;
- facts: `id, slug, makerId, liveSince, ageRating, slots` and members' attentive beats over 7 days; `plays` only to the private ranker;
- the private ranker gets 800 ms; missing, slow, throwing or misshapen (`isRankedPageOrBadCursor`), the open ranker answers and one line is logged with the reason and nothing about the viewer;
- cursors carry who made them (`p.`, `o.`, `pc.`); a ranker is only handed its own; a cursor from the other starts a fresh first page; an address the feed did not make is `null` (400 at the route);
- a game a ranker names that is no longer offered is left out.

In this slice `asking` is always the crowd and `viewerId` is null. `feed-public.ts` (`readFeedPublic`, `askingFor`, `askingOf`) is ported with its tests so `windowDays` and the safe sides are right from the first deploy; its caller wiring arrives with accounts.

### Stable identity and endless Fresh

- `slots` for a game is the larger of its count of upright and of wide clips. A ranked `slot` picks `upright[slot mod count]` and `wide[slot mod count]`.
- A feed item's `id` is `<gameId>.<uprightClipId or "-">.<wideClipId or "-">`: the game's own id plus its clips' ids, never a position, a round or the ranker's key (REVIEW.md). The first appearance uses `id` as its `entryKey`. Later appearances add an occurrence suffix such as `#2`. Append only and preserve earlier entries and their order.
- Signed-out Fresh continues through shuffled rounds. Drop exact replays of a ranker `key` (`<round>~<slug>` in the open order). Skip adjacent identical clips when another is available. A single game can repeat across rounds.
- Once the viewer moves, prefetch within the final two loaded clips. Keep the current clip ready and leave scroll position alone while fetching. At the end of the loaded list, show the first new clip or offer retry on failure.
- Show FeedEnd only for `next: null` or three consecutive pages that add nothing (`caughtUp` does not stop Fresh; per 2026-12-20 owner decision, Fresh loops infinitely with no caught-up banner). Watch them again clears the list and reloads the first page with `invalidateAll()`.
- `/g/<slug>`: that game's item first (slot 0), then the first page with that `id` dropped.

### `GET /api/feed?after=<cursor>`

V1's address and rules. `after` missing is treated as V1 does (an empty address is not a page: 400). 200 with `cache-control: no-store`; 400 with "That is not a page of the feed." for an address the feed did not make.

```ts
interface FeedPage { clips: FeedClip[]; next: string | null; caughtUp?: string; ask?: { key: string; slug: string; name: string } }

interface FeedClip {
  id: string;                     // new: the stable identity above
  key: string;                    // V1: the ranker's own
  slug: string; name: string; oneLine: string;
  upright: ClipSource | null;     // changed: V1 sent one address
  wide: ClipSource | null;
  maker: { handle: string; name: string; photo: string | null; listed: boolean; following: boolean; mine: boolean } | null;
  marks: { likes: number; saves: number; reposts: number; liked: boolean; saved: boolean; reposted: boolean };
  friends: { faces: { name: string; photo: string | null }[]; more: number };
}

interface ClipSource { poster: string; files: { size: number; url: string }[] }   // ascending; whole addresses under /media/
```

V1's fields keep their names and meaning. `upright` and `wide` become a source with its sizes (the one change MP4 forces); `id`, `saves` and `reposts` are added (the mockup draws all three counts; each is a count of `GameMark` rows of that kind and nothing else). In this slice `following`, `mine`, `liked`, `saved`, `reposted` are false, `friends` is empty, and `caughtUp` and `ask` are absent. This is the app's own endpoint, not part of `/api/v1`.

`/api/feed/marks`, `/api/feed/taste` and `/api/feed/good-pick` keep their V1 addresses for slice 5; nothing answers there in this slice.

### Search (`/search?q=`)

V1's `search.ts`, ported with its tests: live games the feed may show and their listed makers, up to 20 of each; `plainWords` (accents off, small letters); a game's name first, then its one line and its maker's name; a maker by name or handle; the same search always in the same order. The page load answers `{ query, found: { games, makers } | null, longest: 80 }`; a game's `still` is its upright poster under `/media/`. The screen asks again as the person types (a short wait after the last key, through client navigation with `replaceState`, so no new endpoint), and a late answer to an older search is dropped. States as drawn: `#searchstart` blank ("Find a game", "Type the name of a game, a maker or a member."), `#searchwait` looking, `#search.gamesonly` and `#search` results (Games, Makers; no Members group until slice 7), `#searchnone`, `#searchfail` ("Search isn't working", Try again), Clear back to blank. A game opens `/g/<slug>`.

### `GET /healthz/feed`

V1's: `{ "ranker": "private" | "open", "health": "private" | "partial" | "defaults" }` with `cache-control: no-store`. It names no setting and no game. RukenPrivate's deploy reads it.

### The root

`src/lib/server/root.ts` stays in `src/lib/server` and imports no feature (`src/features/*`). It remains the only file that reads Cloudflare bindings and exposes platform-level ports on `Root`: `files` (a `FileStore` over `GAME_FILES`), `privateFeed()` (returning `null` without `PRIVATE`, otherwise the per-request raw RPC handle over `env.PRIVATE.feed` read on each request so a binding is never remembered as missing), and `feedPublic` (the `FEED_PUBLIC` secret's text). Feature wiring lives inside `src/features/feed/feed.ts` (which routes import with `locals.root`): `feed.ts` builds `src/features/feed/repository.ts` over the request-scoped `prisma()` client and wraps `root.privateFeed()` into a typed `Ranker` checked by `isRankedPageOrBadCursor`.

### The RukenPrivate switch-over

A follow-up pull request in `RukenApp/RukenPrivate`, opened only after unit A is on this repo's `main` (its own queue row):

1. `.github/workflows/private-worker.yml`: both "check out RukenApp main" steps change `repository: mcthaydt/RukenApp` to `RukenApp/Ruken` (same `ref: main`, `path: worker/.app`, sparse `/src/`), and the comments and step names that say RukenApp say Ruken.
2. `worker/scripts/app.mjs`: the clone address changes the same way.
3. The last deploy step reads `/healthz/feed` on ruken.io, which stays on `ruken-offline` until slice 6 and would fail every deploy. It reads the app's health address from a repository variable instead (the `ruken` Worker's workers.dev address now, ruken.io from slice 6), with the same two accepted answers.
4. Nothing else: the Worker's code, its imports under `.app/src/`, `wrangler secret put FEED_PUBLIC --name ruken`, the daily run and the runner stay as they are.

Proof: the pull request's `check` is green against `RukenApp/Ruken` `main` (type check and tests over the four pinned files). Merging it deploys `ruken-private` and loads `FEED_PUBLIC` into `ruken`, which are a production deploy and a production secret write: the owner's yes first. It merges only after unit F's production deploy answers `/healthz/feed`. Until then RukenPrivate keeps checking against the archived V1, which is green and harmless.

## 4. Database and the preview seed

### What the slice reads (no change)

`Game` (`state = live`, `livePullId`, `slug`, `name`, `oneLine`, `ageRating`, `makerUserId`), `GamePull.createdAt`, `GameReview` and `DecisionDay` (for `liveSince`, V1's rule: the earliest accepted review that took effect, else the live pull), `GameClip`, `MakerPage` (handle, name, photo, listed), `PlaySession` and `PlayBeat` (members' attentive beats; V1's one bounded query), `User` (`adultOn`, `feedPersonal`, `feedResetAt`, for `playDays`, sent only to the private ranker), `GameMark` (counts by kind). `FeedTaste`, `GoodPickAsked`, `ParentAsk`, `MakerFollow`, `GameSend`: untouched until slices 3 and 5.

### One migration: `clip_ladders` (additive)

```prisma
model GameClip {
  // …V1's fields…
  /// Its place among the game's clips of this shape, from 0. One clip per shape until slice 4 lets a maker add more.
  position   Int       @default(0)
  /// The sizes its ladder was made at (short sides), ascending. Empty until the ladder is made; the feed shows a clip only then.
  ladder     Int[]     @default([])
  /// The source's size as it plays, and its length. Null until the ladder is made.
  width      Int?
  height     Int?
  durationMs Int?
  encodedAt  DateTime? @db.Timestamptz
}
```

By hand in the migration, covered by a `.pg.ts` test: `GameClip_position_check` (0 to 4), `GameClip_ladder_check` (every entry one of the five sizes; `ladder` empty exactly when `encodedAt` is null).

- It only adds columns with defaults, so V1-shaped code and the live rows are untouched, and the rollback is dropping the columns (written as SQL in the pull request and rehearsed on the local Postgres and the Neon `preview` branch; Neon point-in-time restore stays the last resort).
- `@@unique([gameId, shape])` **stays** in this slice. Slice 4, which first writes a second clip of a shape, replaces it with `(gameId, shape, position)` in its own migration. `GameHeldClip` is not changed here.
- Up to 5 clips of each shape "taking turns" is therefore ready in the read path (`slots`, the slot rule) and waits for slice 4's writer. The game pictures table from plan row 79 is deferred to slice 3 so no unused table goes to the live database.
- A `.pg.ts` test fails if the schema and the migrations disagree, in place of the removed byte pin on `games.prisma`.

### The preview seed (`scripts/seed-preview.ts`)

Synthetic only, as today (ids `seed-…`, names `Test …`, `@test.ruken.invalid`), and still idempotent.

- `scripts/sample-clips.sh` makes, with the encoder's own `ffmpegArgs`, a ladder for each sample: `tall` (360x640 source: sizes 240 and 360) and `wide` (640x360 source: 240 and 360), each with `poster.jpg` and `facts.json`, committed under `src/stories/clips/ladder/` (a few hundred KB). One extra pair from a 1080 source exists only as a test fixture for the cap rule, not committed to the seed.
- Each seeded clip row gets `position: 0`, its `ladder`, `width`, `height`, `durationMs`, `encodedAt` (a fixed time), and the seed uploads the original, the ladder files, the poster and `facts.json` to `ruken-preview-games` under the keys above. A put of the same key replaces it.
- Games grow from 3 to 6 so swiping, loading more and the end can be walked: the three today, one with a wide clip only and one with an upright only (the other shape's box falls back to the shape it has), and one rated 18+ (never shown). One game's clip row has no ladder (never shown). `MakerPage` rows give one maker a photo key and one `listed: false`.
- For local journeys the same files go into `wrangler dev`'s local bucket by a test-kit step, so `/media/` serves real bytes with no network.
- `tests/scripts/seed.pg.ts` keeps "at least 3 games, 2 makers and 3 accounts" and "a second run changes nothing", and adds: every shown clip has a ladder that matches its files.

## 5. Feature architecture

```
src/lib/clock.ts, src/lib/random.ts        V1's, byte for byte (the PRIVATE contract)
src/lib/files/                             store.ts (the FileStore port), r2-store.ts, byte-range.ts, tar.ts, content-types.ts: V1's, with tests
src/lib/machines/player.ts                 + ready, + the watchdog
src/lib/ui/ClipPlayer.svelte               + active, loop, preload, sound, failed
src/lib/words/en.ts                        + feed.*, search.*; shape.ts follows
src/lib/server/root.ts                     + files, privateFeed, feedPublic (infrastructure ports only; no feature imports)
src/features/shell/Frame.svelte            + fullBleed mode, connection context, /feed Back fallback
src/features/games/ladders.ts              makeLadder, recordLadder, the key rules (isLadderKey, ladderFolderOf)
src/features/feed/
  ranker.ts, public-ranker.ts              V1's, byte for byte
  feed-public.ts, service.ts, search.ts    V1's rules, ported with their tests
  ports.ts                                 FeedRepository (below), Ranker (from ranker.ts), the media address maker
  repository.ts                            the Prisma adapter, wired only inside feed.ts
  feed.ts                                  what routes import (server); wires repository and root.privateFeed() into service
  feed.browser.ts                          what screens may import (no server code reachable)
  pick-size.ts, sound.ts, tabs.ts, share.ts, item-list.ts (the keyed list, replayed keys and later rounds, the end)
  FeedScreen.svelte, FeedPager.svelte, ClipInfo.svelte, FeedEnd.svelte, SoundCue.svelte, SearchPage.svelte
src/routes/
  +page.server.ts                          the redirect
  feed/+layout.svelte, feed/+page(.server), feed/followed/+page, feed/your-turn/+page
  g/[slug]/+page(.server), search/+page(.server), sign-in/+page.svelte, sign-up/+page.svelte
  api/feed/+server.ts, healthz/feed/+server.ts, media/[...key]/+server.ts
cloudflare/encoder/                        ladder.ts and server.ts for MP4; durable-object.ts in place of standby.ts
scripts/reencode-clips.ts, scripts/sample-clips.sh, scripts/seed-preview.ts
```

**The repository port** (`ports.ts`; routes and use cases see only this, `repository.ts` is the only feed file that imports Prisma):

```ts
interface FeedRepository {
  liveGames(): Promise<ListedGame[]>;                                  // with liveSince and each shape's encoded clips in position order
  liveGameBySlug(slug: string): Promise<ListedGame | null>;
  makersOf(userIds: readonly string[]): Promise<Map<string, { handle: string; name: string; photoKey: string | null; listed: boolean }>>;
  memberBeatsByGame(since: Date, now: Date): Promise<Map<string, number>>;
  playDays(since: Date, now: Date, gameIds: readonly string[]): Promise<PlayDayRow[]>;
  markCounts(gameIds: readonly string[]): Promise<Map<string, { likes: number; saves: number; reposts: number }>>;
}
```

These reads belonged to V1's games, pages, play and marks services. They sit in the feed's one port now because the feed is their only reader; a later slice that builds one of those features moves its read behind that feature's own port without changing the use case (which takes plain functions, as V1's `createFeedService` does). Each is one statement, as V1's were (a test counts them).

**Layers.** `tests/architecture.test.ts` adds `src/lib/files` below `src/lib/server` (alongside `src/lib/words`), and above `src/lib/server` in order: `src/features/shell`, `src/features/games`, `src/features/feed`, `src/features/pages`, `src/routes`. Existing `src/lib imports no feature` and `LAYERS` rules stand (`root.ts` imports nothing from `src/features/*`); `tests/architecture.test.ts` narrows the Prisma check so only `src/features/*/repository.ts` adapters may import `generated/prisma` or `lib/server/db`, while `src/routes/**`, `src/features/shell/**`, `src/features/pages/**`, and all other `src/features/**` files stay forbidden from touching Prisma or the database client. New rules: the four contract files import only each other and `@js-temporal/polyfill`; `feed.browser.ts` reaches no file that imports `src/lib/server`, Prisma or `repository.ts`; nothing outside `src/features/feed/` imports a file in it except `feed.ts` or `feed.browser.ts`; `cloudflare/encoder/durable-object.ts` imports only `src/features/games/ladders.ts` and `src/lib/files/`. `root.ts` remains the only file naming a binding (`HYPERDRIVE`, `GAME_FILES`, `PRIVATE`, `ENCODER` in use). V1's private-boundary test is ported.

**Library and tokens.** Screens are composed only of `src/lib/ui` blocks: AppShell (over a clip), MenuBar, Wordmark, Tabs, IconButton, PlayButton, FollowButton, ActionRail, Face, ClipPlayer, Card, Dim, ShareCard, QRBox, SignInAskCard, SearchField, GameTile, PersonRow, EmptyState, FailedState, NoConnectionCard, Spinner, Toast, GamepadHelpButton, GamepadHelpCard, GamepadKeyboard, FocusRing. The feed-only pieces (FeedPager, ClipInfo, FeedEnd, SoundCue, SearchPage) live in the feature and use only tokens: every size, colour, glass value, breakpoint and the pulse's timing they need is added to `tokens.css` by name, and `scripts/library-lint.ts` keeps raw values out. Where a library block lacks something the mockup draws (ActionRail's row form and its Sound and More items, Tabs over a clip, ShareCard's signed-out state), the block is extended in `src/lib/ui` with a story, not worked around in the feature. Glass only on controls over the clip.

**Words.** Every string above comes from `en.ts` (`feed.tabs`, `feed.end`, `feed.signedOut`, `feed.clipFailed`, `search.*`, the share message), with the mockup's words; `format.ts` shortens counts ("1.2k") by language. The existing typed-words lint and the missing-key type check cover them.

**State on the screen.** The feed root carries `data-state` from the Loader (`loading`, `ready`, `loadingMore`, `moreFailed`, `end`, `failed`) plus `offline`; each clip its Player state and `data-muted`; each card its Card state; search its own (`blank`, `looking`, `results`, `nothing`, `failed`). The pager says when a move has stopped (`data-moving="no"`), and tests wait on that, never on a clock.

**Analytics.** With "Shows what people like" on: "clip viewed" once per item `id` when it reaches `playing` on screen, and "Play tapped". Off or unanswered: nothing, as slice 1 proves.

## 6. Acceptance criteria

Each is observed by a program unless it says "the owner".

1. **Contract.** The four files match V1 byte for byte (pinned); they import only each other and `@js-temporal/polyfill`; V1's `ranker.test.ts`, `order.test.ts` and the 329-page fixture pass unchanged but for the test runner's import.
2. **Ranking.** With a stand-in private ranker: its page is used; slow (past 800 ms on an injected clock), throwing or misshapen, the open order answers and one line is logged; cursors only go back to their maker. With none bound, the open order. 18+ games and clips with no ladder never appear.
3. **Identity.** Prefetch across two more pages with stable entry keys and no scroll jump. Drop replayed keys and preserve later rounds. Watch them again resets a genuinely finished list.
4. **Endpoints.** `/api/feed` (next page, missing `after` 400, bad address 400, no-store), `/healthz/feed`, `/search?q=` and `/media/` (200, 206 for `bytes=0-1`, a middle range and a suffix range, 304, 416, 404 for an original, a mark and a made-up key, headers as written) answer as specified.
5. **Ladder.** For an upright and a wide source at 360, 720 and 1080 short sides, the encoder image makes exactly `versionsFor`'s sizes, each passing the six file rules by `ffprobe`; a source with no sound makes video-only files.
6. **Player.** On Chromium and WebKit: the first clip reaches `playing` from 0 with no seek; only the clip on screen plays; the next is `ready` before it is reached; a clip that never loads becomes `failed` within the budget and shows the card with Try again and Next game; Try again picks one size down.
7. **Auto.** `pickSize`'s table (screen sizes, pixel ratios, Save-Data, measured and unmeasured rates, short ladders).
8. **Sound.** Muted on load; the pulse is on with the first clip and off after a tap or after leaving the first clip; after one tap the next clips have sound; a reload is muted again; nothing is written to cookies or storage.
9. **Layouts.** At 360x640, 820x1180, 844x390 and 1440x900 on both engines: the right shape of clip, each piece where the table puts it, nothing spilling, no overlap, every state in "Routes" and "Taps" reachable.
10. **Taps.** Each row of the taps table does what it says; no click, key or pad press on any control leads to a 404 (a journey follows every control on the feed, the cards and search).
11. **Share.** Signed out: the link is `/g/<slug>` on the app's origin, Copy link shows Copied, More ways and QR open and go Back, `navigator.share` is never called.
12. **Keys and gamepad.** The input table, on the feed, each card and search, with the ring only for keyboard or pad focus and focus returning from cards for those inputs. Dismissing Sign in first by touch leaves You without a ring.
13. **Edges.** Network gone at the end of the loaded clips: they stay, NoConnectionCard shows, Try again carries on. Leaving while a page loads and coming back opens `ready`. A slow first page shows loading, then failed with Try again within the budget.
14. **Migration.** Forward and back on the CI Postgres; the checks hold; schema and migrations agree.
15. **Seed.** As section 4, twice, the same.
16. **Job.** Against a local bucket with planted HLS keys and marks: `plan` changes nothing; `encode` is idempotent; `clean-hls` refuses without a green `verify`, removes only HLS keys of verified clips, and leaves originals, ladders and stills; `--production` without the approval flag refuses before connecting.
17. **Budget.** The app's own script on first load of `/feed` is under 150 KB compressed; the first clip is `playing` within 2.5 s on the 4G profile at 360x640 (Chromium, throttled, seeded 240 and 360 files).
18. **Boundary and layers.** The architecture test with its new layers and rules; the private-boundary test.
19. **Feature map.** `docs/superpowers/features.md` has a line per journey below, and `tests/features-map.test.ts` passes.
20. **The owner** walks the preview at the slice end, and gives the two production yeses.

## 7. Plan: ordered units

Eight pull requests, each one branch, one writer (Astra), one independent review (Neon, per REVIEW.md), a preview link, and a merge commit. Each starts with its failing tests. Before each merge to `main` the coordinator confirms with the owner whether the production deploy runs or is skipped.

| # | Unit | Waits on | Owns | Proves |
|---|---|---|---|---|
| A | Contract files and the open order | this spec | `src/lib/clock.ts`, `src/lib/random.ts`, `src/features/feed/{ranker,public-ranker}.ts`, their V1 tests and fixture, the four pins and header in `tests/v1-copies.test.ts`, the contract-imports rule, the ported private-boundary test | criteria 1, 18 (its part) |
| B | Migration, repository, feed use case | A | `prisma/` (the migration, `games.prisma`), `tests/v1-copies.test.ts` (the `games.prisma` row), `src/features/feed/{ports,repository,service,feed-public,feed}.ts`, `root.ts` (`privateFeed`, `feedPublic`), `/api/feed`, `/healthz/feed`, `tests/architecture.test.ts` (layers, `repository.ts` Prisma exemption, feed barrel rule), `.pg.ts` tests | 2, 3 (server side), 4 (two endpoints), 14 |
| C | Encoder to MP4 and the ladder pipeline | this spec | `cloudflare/encoder/{ladder,server,durable-object}.ts` (and `standby.ts` removed), `cloudflare/worker.ts` (the export), `src/lib/files/`, `src/features/games/ladders.ts`, `tests/cloudflare/`, the encoder rows in `tests/v1-copies.test.ts`, the `ffprobe` test over the built image | 5, 18 (its part) |
| D | Media route, fixtures and seed | B, C | `src/routes/media/`, `root.ts` (`files`), `scripts/sample-clips.sh`, `src/stories/clips/ladder/`, `scripts/seed-preview.ts`, `tests/scripts/`, the local-bucket test-kit step | 4 (media), 15 |
| E | Player, Auto and sound | D | `src/lib/machines/player.ts`, `ClipPlayer.svelte` and its stories, `pick-size.ts`, `sound.ts`, `SoundCue`, `tokens.css` (the pulse), their unit tests and stories on both engines | 6, 7, 8 |
| G | Search | B, D | `search.ts`, `SearchPage`, `src/routes/search/`, its words, stories, journeys and feature-map lines (verifies game links point to `/g/<slug>` before F adds `/g/<slug>`) | 4 (search), 9 to 12 for search |
| F | The feed screens | B, D, E, G | `src/features/shell/Frame.svelte`, `src/routes/{+page.server.ts,feed/,g/,sign-in/,sign-up/}`, `FeedScreen`, `FeedPager`, `ClipInfo`, `FeedEnd`, `item-list.ts`, `tabs.ts`, `share.ts`, library extensions (ActionRail, Tabs, ShareCard) with stories, `en.ts`, `tests/journeys/{frame.pw.ts,feed*.pw.ts}`, `features.md` | 3, 9, 10, 11, 12, 13, 17, 19 |
| H | The one-off job | C, D | `scripts/reencode-clips.ts`, its tests, the local and preview runs with their summaries | 16 |

A and C start side by side; E, G and H run in parallel once B, C and D are merged; F follows once B, D, E and G are merged so every link (including Search) resolves with zero 404s. After H's preview run and F on `main`: the owner's first yes, production `encode` and `verify`, a production walk, the owner's second yes, production `clean-hls`. After F's production deploy answers `/healthz/feed`: the RukenPrivate pull request (section 3), with the owner's yes for its deploy. Then the slice end (walk, one design round against the mockup, the owner's walk, the retrospective).

Review focus for Neon, beyond REVIEW.md: A, byte equality and that nothing private is named; B, one statement per read and the fallback's log line; C, the six file rules on real output and streaming into the bucket; D, the Range table on WebKit; E, no mid-play source change; F, the taps table against a 404 crawl and measured overlap at 360x640; H, the production gate and that `clean-hls` cannot touch a non-HLS key.

## 8. Verification matrix

| What | Where | How |
|---|---|---|
| Lint, types, words, tokens | every unit | `pnpm lint`, `pnpm check` |
| Rules with fakes: rankers, use case, search, `pickSize`, sound, tabs and swipe, share targets, the item list, Range parsing, ladder keys, the machines, the job's steps | Bun | `bun test` (injected clock and seed; no network) |
| The contract pins, layers, private boundary, feature map | Bun | `bun test` |
| Repository reads, the migration both ways, the checks, schema against migrations, the seed twice | Postgres | `pnpm test:pg` |
| The encoder's output | Docker and `ffprobe` | the image built from the `Dockerfile`, run in the unit's test and in the job; not in PR CI's fast checks if Docker is not there, then run locally and on `main` with its result in the pull request |
| ClipPlayer at each state and with `active`, `loop`, `failed`; the extended ActionRail, Tabs, ShareCard; SoundCue | Storybook, Chromium and WebKit | `pnpm stories` at the four sizes, looks and gamepad suites |
| Journeys (below) | Chromium (Linux) and WebKit (macOS), four layouts | `pnpm journeys` over the built app on `wrangler dev` with a local Postgres and a seeded local bucket; state waits only; 20 green runs on Chromium before merge |
| Build and budget | every unit | `pnpm build`; the first-load and first-clip journeys |
| Preview | every pull request | the preview link walked by the reviewer at real sizes, with shots against the mockup |
| Production | after the owner's yeses | `/healthz/feed`, the job's `verify`, a walk on the workers.dev address |

Journeys added to `docs/superpowers/features.md` under "The feed (slice 2)", each with its test title:

- opening Ruken lands on Fresh and the first clip plays muted from the start; `/` goes to `/feed`;
- swiping (and the keys, the Previous and Next buttons, the gamepad) moves one clip at a time and only the clip on screen plays;
- the list never swaps a clip under the finger: new rounds append and replayed keys are dropped;
- a terminal page shows FeedEnd, and Watch them again starts over;
- turning sound on carries to the next clips and a reload is quiet; the Sound button pulses on first open and stops;
- a clip that won't play keeps its game, maker and Play, with Try again and Next game;
- Followed and Your turn show their signed-out screens; sideways swipes and the shoulders step through the tabs;
- Play, Like, Save, Repost, Follow, More or less, Studio, Inbox and You ask to sign in first;
- Share opens the share card signed out: copy the link, More ways, QR code;
- a shared link opens that game's clip first and carries on; a wrong or 18+ game says there is nothing here;
- search: blank, looking, results, nothing, not working and Try again, Clear; a game opens its clip;
- the network going away keeps the loaded clips and Try again carries on; leaving mid-load and coming back opens ready;
- the feed fits every layout with no overlap; keys and the gamepad reach every control with the ring only for them; no control leads to a missing page;
- the first load stays small and the first clip starts in time;
- a clip is served in parts (Range) and a file that is not a clip is not served;
- the feed answers from the open order when the private ranker is missing, slow or wrong; `/healthz/feed` says which;
- the seed's clips have ladders; seeding twice changes nothing;
- the re-encode makes every clip's MP4s once, and the HLS clean-up removes only verified clips' HLS files.

## Open questions

None. All five questions resolved with the recommended choices (2026-12-17 05:42 UTC):

1. **SignInAskCard buttons before slice 3:** `/sign-in` and `/sign-up` open a small `MessagePage` saying sign-in is coming soon, with Back to `/feed` (visible on `workers.dev` only; `ruken.io` stays offline until slice 6).
2. **`@js-temporal/polyfill` `0.5.1`:** approved (server-only, zero client bundle impact, keeps `src/lib/clock.ts` byte-pinned for `RukenPrivate`).
3. **Game pictures table:** deferred to slice 3 so no unused table lands on live Postgres.
4. **Sound pulse persistence:** not stored across visits; pulses on each fresh load until Sound is tapped or the first clip is left.
5. **Shared `/g/<slug>` in slice 3:** keeps opening that clip at the top of the feed with the game page opening over it (recorded for slice 3's spec).
