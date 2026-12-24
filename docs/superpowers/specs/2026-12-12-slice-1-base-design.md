# Slice 1: Base — design and plan

Roadmap "Slice 1: Base" in `docs/superpowers/plan.md` (section 1) and its queue row (lane 3, waits on "component library approved"). Staged path (`staged-path`) and the Gauntlet loop (`gauntlet`): it is lane 3 (Worker bindings, `prisma/`, CI workflow files, the first deploy), so this one document is the brief: outcome, criteria, boundaries, plan. It merges on green once its plan audit passes. **The build waits for the owner's yes to the component library** (the queue row's wait; the coordinator says when).

## Outcome

The Ruken app runs on the `ruken` Cloudflare Worker, built from the component library, with everything every later slice stands on:

- SvelteKit on the Worker, with Hyperdrive (Neon), R2 (game files), Media and the encoder bound, read only by one composition root;
- `prisma/` copied from V1 byte for byte, and the app reading the live Neon database through Hyperdrive;
- the app frame built from `src/lib/ui` (tokens, fonts served by the app, AppShell, TopRow, MenuBar, the gamepad layer);
- every word from one words file per language, checked by a test;
- CI running the app's journeys on Chromium (Linux) and WebKit (macOS) at the four layouts (360 by 640 as phone portrait), against a real Postgres;
- a preview per pull request with seeded test data, and a deploy after green on `main` with a one-command rollback;
- PostHog (EU) behind the cookie yes and Sentry on browser and Worker, named on the Privacy and Cookies pages;
- the test kit later slices use: state waits, one wait budget, the shared phone fixture;
- rollback written down, for code and for data.

Not here: the cookies notice itself and its gating of routes (slice 3, "Cookie consent notice and gating (ported)"), sign-in, any feed, play or maker feature, the landing (slice 6), ruken.io itself (it stays on `ruken-offline` until slice 6, plan "ruken.io switch"), any other language's words (only the mechanism and English).

## What is the owner's and what is ours

- The owner's, already decided: the stack and services (spec section 6, CLAUDE.md Stack), PostHog EU behind the consent yes with its six events (spec section 3, 22:23 and 22:24 UTC), Sentry on browser and Worker named on the Privacy page (spec section 8, 22:27 UTC), deploy after green with a preview per PR (22:08 UTC), migrations on live Neon after one review and green CI (standing permission, `history.md`), $0 new spend (owner-rules 2026-12-04 22:42 UTC), the app easy to translate (2026-12-05 17:25 UTC), Privacy and Cookies name the analytics service (spec section 3, 22:23 UTC).
- Privacy and Cookies words: the approved `site.html` pages, which already name Sentry and PostHog, win over V1's (the mockups are newer than the spec's "ported as they are", and the map says the mockups win).
- Ours: everything about how it is built below.
- **The bar** (Gauntlet): for the screens, the approved mockups (`docs/mockups/player/`: the frame as drawn in `feed-a-reels.html`, Privacy and Cookies in `site.html`), judged blind A/B by a critic; for the rest, the spec's own measurements: the app's own script under 150 KB compressed on first load (spec section 8), every layout and both engines green, no flake across 20 runs, a deploy live and a rollback done on a preview, timed. Both are already the owner's (spec and approved mockups), so no new bar goes to the owner.

## Facts read for this spec (2026-12-12, read only)

- Cloudflare account (API, scoped token): Workers `ruken`, `ruken-games`, `ruken-offline`, `ruken-preview`, `ruken-private` exist; Hyperdrive `ruken-db` `eb64483c638e4f5eab2ce9dd1b7ea081` and `ruken-preview` `263c7772ae634c6ba022b4950d0cd689`; R2 `ruken-games` and `ruken-preview-games`.
- Worker secret names on `ruken` include `PUBLIC_POSTHOG_KEY` and `SENTRY_DSN` (the owner made both projects already), plus the sign-in, Twilio, GitHub and money names the spec lists. `ruken-preview` has neither `PUBLIC_POSTHOG_KEY` nor `SENTRY_DSN`; it has `DIRECT_DATABASE_URL` (the Neon `preview` branch).
- GitHub Actions secrets and variables cannot be read from a cloud session (the proxy refuses `actions/secrets`), so the owner's batch below confirms them.
- Versions on npm today that fit SvelteKit 3.5 and Vite 8: `@sveltejs/adapter-cloudflare` 10.0.0 (peer kit ^3.4), `@sentry/sveltekit` 11.27.0 (peer kit 2.x or 3.x), `@sentry/cloudflare` 11.27.0 (peer vite up to 8, wrangler 4), `posthog-js` 1.458.9, `wrangler` 4.173.1. Prisma stays on V1's 7.10 line (`prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`): 8.0 is a release candidate.
- V1 at `fc1b05c`: `wrangler.jsonc`, `cloudflare/worker.js` (wraps the adapter's worker, adds crons), `src/lib/server/db.ts` (Prisma 7 over `pg` per request), `.github/workflows/deploy.yml` (deploy after CI on `main`, version id, live check), `cloudflare/preview/wrangler.jsonc`, `tests/browser/support/` (the wait helpers, `pad.ts`, the phone fixture), 32 migrations.

## Boundaries

- **Dependencies added** (all named in the approved spec or CLAUDE.md's Stack): `@sveltejs/adapter-cloudflare`, `wrangler`, `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `@types/pg`, `@sentry/sveltekit`, `@sentry/cloudflare`, `posthog-js`. Nothing else; a need for anything else is a card first.
- **Spend:** none. PostHog and Sentry free tiers; previews and CI on existing Workers, buckets and free runner minutes (public repo).
- **ruken.io is not touched.** `wrangler.jsonc` has no `routes` and no custom domain; the `ruken` Worker answers on its workers.dev address only. A test fails if a route or domain appears.
- **Data:** no new migration. The deploy runs `prisma migrate deploy` against live Neon, which must find nothing to apply (all 32 already ran); the deploy stops if `prisma migrate status` reports drift or a pending migration it did not expect. The preview seed writes only to the Neon `preview` branch, never production.
- **Bindings** (lane 3): `HYPERDRIVE`, `GAME_FILES` (R2), `MEDIA`, `ENCODER` (Durable Object + container, production only, as V1), `PRIVATE` (service, production only, as V1). Existing secrets are reused by name; no secret value is read, printed or changed by a session.
- **The encoder is kept as it is.** The live `ruken` Worker holds the Durable Object namespace `ruken_ClipEncoder` and the container application `ruken-clipencoder-production` (read 2026-12-12 13:30 UTC). So `cloudflare/encoder/Dockerfile`, `server.ts` and `ladder.ts` are copied from V1 at `fc1b05c` byte for byte (they import nothing from `src/`); V1's `durable-object.ts` is not, because it imports V1's games and file code (`src/features/games/streams.ts`, `src/lib/files/r2-store.ts` and their chain), which would build games code ahead of its user. Instead `cloudflare/encoder/standby.ts` holds a small `ClipEncoder` (a plain `DurableObject` from `cloudflare:workers`, as V1's) that keeps the namespace and answers every request with 503 until slice 2 brings the real one; `cloudflare/worker.ts` exports it, and `wrangler.jsonc` env.production keeps V1's `containers` block (`ClipEncoder`, `./cloudflare/encoder/Dockerfile`, 3 instances, `standard-2`) and the `encoder-1` migration tag unchanged. No `deleted_classes` migration, ever, in this slice. The deploy runner builds the encoder image (Docker on `ubuntu-latest`). Slice 2 changes the encoder to MP4.
- **Crons.** The live `ruken` Worker runs V1's crons (`17 9 * * *`, `0 * * * *`: the account purge and decision day). The first deploy keeps both schedules, and `scheduled()` does nothing until the accounts (slice 3) and review (slice 4) slices bring their jobs.
- **workers.dev and logs.** The live `ruken` Worker has workers.dev off today; `wrangler.jsonc` sets `workers_dev: true` so the deploy's health check and the uptime check have an address. `observability` stays off, as V1 (nothing about a visitor kept before their yes).
- **Words:** no English typed anywhere under `src/` outside the words files.

## Where it lives

```
wrangler.jsonc                    the ruken Worker: bindings, crons, production env (no routes)
cloudflare/worker.ts              wraps the adapter's worker, exports ClipEncoder; scheduled() knocks on the jobs (none in slice 1 but the hook)
cloudflare/encoder/               Dockerfile, server.ts, ladder.ts copied from V1 byte for byte; standby.ts, the ClipEncoder that answers 503 until slice 2
cloudflare/preview/wrangler.jsonc the preview Worker: preview Hyperdrive and bucket, the app plus the catalogue at /catalogue/
prisma/, prisma.config.ts         copied from V1 at fc1b05c byte for byte
src/hooks.server.ts               builds the request's root, Sentry's handle
src/lib/server/root.ts            the composition root: the only file reading platform.env
src/lib/server/db.ts              Prisma over pg through Hyperdrive, one client per request
src/lib/words/<locale>.ts         one words file per language; en.ts is the source shape, index.ts picks one
src/lib/words/format.ts           dates, times, numbers and prices by the player's language and country (Intl)
src/features/shell/               the app frame from the library, connection, consent read, analytics, errors
src/features/pages/               LongRead (Privacy and Cookies)
src/routes/                       +layout (the frame), / (the frame's empty page), /health, /privacy, /cookies
tests/journeys/                   Playwright over the built app on wrangler dev with a local Postgres
tests/support/                    wait.ts (state waits, one budget), phone.ts (the shared fixture), pad.ts (moved from stories)
scripts/seed-preview.ts           the preview seed
docs/superpowers/rollback.md      rollback, written down
docs/superpowers/features.md      the feature map: one line per journey with its test
```

## Acceptance criteria

Each is observed by a program unless it says "the owner".

1. **Worker.** `pnpm build` makes the SvelteKit Cloudflare build; `wrangler deploy --dry-run` of `wrangler.jsonc` and of `--env production` lists exactly the bindings in Boundaries, and the production config names the `ClipEncoder` class, V1's `containers` block and the `encoder-1` migration tag; the built `cloudflare/worker.ts` exports `ClipEncoder` (a test imports it), and a unit test shows the standby `ClipEncoder` answers 503 to any request. `src/lib/server/root.ts` is the only file under `src/` that reads `platform.env` or names a binding (a test greps for it). `wrangler.jsonc` has no `routes` or `custom_domain` (a test).
2. **Database.** `prisma/`, `prisma.config.ts` and `cloudflare/encoder/{Dockerfile,server.ts,ladder.ts}` match V1 at `fc1b05c` byte for byte (a test compares each file's SHA-256 with a list taken from V1 and kept in the test). `/health` answers `{ "ok": true, "db": "ok" }` after a `SELECT 1` through the request's Prisma client, and `{ "ok": false, "db": "failed" }` with status 503 when the database is unreachable (journey against a stopped Postgres). Routes never import Prisma (architecture test).
3. **Library.** Every screen is composed only of `src/lib/ui` blocks and the tokens; the existing token and words lint covers `src/routes/` and `src/features/` too. Fonts load from the app's own address (journey: no request leaves the app's origin for a font).
4. **Frame.** `/` shows the AppShell (TopRow, Wordmark, LanguageButton, MenuBar) with `data-state="ready"` on the page root. At 360x640, 820x1180, 844x390 and 1440x900, on Chromium and WebKit: nothing spills past the screen edge and no two controls overlap (measured from boxes, as the catalogue test does); Tab and the stand-in gamepad reach every control and the ring shows only for keyboard or pad focus.
5. **Words.** Every word on every screen comes from `src/lib/words/<locale>.ts`. A test fails when a route, feature component or the shell renders an English literal (the existing `typedWords` rule, widened). A second language is one new file: a test adds a fixture locale file of the same shape and the app picks it with no other change. A type check fails when a language file misses a key `en.ts` has. `format.ts` formats a date, a time, a number and a price for `en-US` and one other locale, and a release time in Central Time (owner 2026-12-05 16:47 UTC), each unit-tested with an injected clock.
6. **CI.** CI runs `journeys (chromium N/6)` on Linux and `journeys (webkit)` on macOS over the built app on `wrangler dev` with a Postgres service, at the four layouts (360x640, 820x1180, 844x390, 1440x900; 360x640 is phone portrait, as in the catalogue), each added to `gate`; a `postgres` job runs the database tests. Each passes as "nothing to run" only while there is no `wrangler.jsonc` at the root, and fails if `wrangler.jsonc` exists without `tests/journeys/`. Sized runs follow `this-repo`.
7. **Preview.** Every pull request's preview link opens the app, with the catalogue at `/catalogue/`. Before upload, preview migrations run on the Neon `preview` branch and the seed puts in at least 3 games (one with clips of both shapes), 2 makers and 3 accounts, all marked as test data; a second run changes nothing (the seed is idempotent, checked by running it twice against the CI Postgres and comparing row counts and ids).
8. **Deploy.** After CI is green on `main`, `deploy.yml` checks `prisma migrate status` (nothing unexpected), runs `prisma migrate deploy`, deploys `ruken --env production`, and calls `/health` on the workers.dev address until it says ok or the wait budget ends (then the job fails and names the version). `gh workflow run deploy.yml -f rollback=<version>` redeploys an earlier version. An uptime workflow calls `/health` on a schedule and opens one issue per outage, assigned to the owner, closing it on recovery (`release`); like the deploy, it does nothing until the first deploy has succeeded, so no outage issue opens before there is an app. All three are actionlint clean.
9. **Consent record and analytics.** The owner's two switches (card 2026-12-11 22:55 UTC; `sheets.html` `#consent`, both off; `site.html` Cookies page) are "Finds what breaks" (errors) and "Shows what people like" (analytics); sign-in cookies are always on. The consent record holds both choices and the day: the `rk_consent` cookie with a new versioned value, `v2.<day>.<errors 0 or 1><analytics 0 or 1>`. V1's one-yes value `v1.<day>` reads as both off, so the person is asked again. From the day "Shows what people like" speaks of games (`COVERED_SINCE`), an answer is saved as `v3`: a `v2` yes to that switch then counts for screens only and is asked about once more, and a `v2` no stays a no. The shell's consent port reads each choice; slice 3's port of the notice and route gating keeps V1's gate rules and builds on this record. PostHog (EU host) starts only when "Shows what people like" is on; with no record, `v1.<day>` or the switch off, no request goes to any PostHog host and nothing is written to cookies or storage by it (journey, both ways). The six events (clip viewed, Play tapped, play started, signed up, followed, sent) exist as one typed list in `src/features/shell/analytics.ts`; slice 1 sends none of them (no feature exists yet), and a unit test pins the list. PostHog's script loads only after the switch, so it is not in the first-load budget.
10. **Errors.** Sentry on the Worker catches an error thrown in a route, always (the server's own errors; nothing on the device). Sentry in the browser starts only when "Finds what breaks" is on (owner card 2026-12-11 22:55 UTC); with it off, no request goes to the Sentry host (journey, both ways). Each report carries its environment (`production` or `preview`) and release (the commit); proven against a stand-in Sentry endpoint in a journey (no real Sentry call in CI). No IP address, cookies or replay are sent (`sendDefaultPii: false`, no replay integration). Browser Sentry's script loads only after the switch, so it is not in the first-load budget.
11. **Privacy and Cookies.** `/privacy` and `/cookies` show the approved mockup's pages (`site.html` `#privacy` and `#cookiep`, the LongRead block: "The short version", then parts with chips that jump to each), whose words already name Sentry and PostHog (lines 882 and 913 at this spec's commit); the mockup's words win over V1's older ones (the map: mockups win). Their words live in the words file. The Cookies page's two switches and Save write the consent record of criterion 9 (Form and Command, `#cookiep.saved`), which is what browser Sentry and PostHog wait for; turning a switch off later stops it from the next page load; the cookies notice and route gating stay in slice 3. LongRead lives in `src/features/pages/` (the `pages` slice folder, started here).
12. **Test kit.** `tests/support/wait.ts` holds the one wait budget and the state waits (`waitForState(locator, state)` on `data-state`, never a sleep); a test fails if any journey or story calls `waitForTimeout` or sets its own timeout. `tests/support/phone.ts` is the one fixture that opens the app the way a person does at each device profile. Every journey runs 20 times green on Chromium in a container before merge, and the WebKit job is green in CI.
13. **Budget.** The app's own script on first load of `/` is under 150 KB compressed, measured by a journey summing the transferred JavaScript.
14. **Rollback.** `docs/superpowers/rollback.md` gives the code rollback (`gh workflow run deploy.yml -f rollback=<version>`, which runs `wrangler rollback`), and the data rollback (Neon point-in-time restore) with the restore window of the Neon plan as measured by the owner's command below, not typed. A rollback is done once on a preview and timed.
15. **Checks.** `pnpm install --frozen-lockfile`, `bun lint`, `bun check`, `bun test`, `pnpm build` and the journeys pass, in CI, inside the gate.
16. **Feature map.** `docs/superpowers/features.md` lists one line per journey with its test: B adds the frame, `/health` (both ways) and no connection; C adds Privacy and Cookies (save, read back, change, take back). `tests/features-map.test.ts` fails when a line names a test that does not exist, or a journey test is on no line.
17. **The owner** walks the preview at the slice end (`staged-path` Slice end).

## Edge cases

- **Leaving mid-request.** `/health` answered while the page is closed leaves no open connection behind (the per-request Prisma client is closed in `finally`, unit test with a fake client). A journey closes the page while `/` loads and reopens it: it reaches `ready`.
- **Slow or failed network.** The shell's connection state (on, off) follows `navigator.onLine` and failed fetches; a journey takes the network away and the frame shows NoConnectionCard with Try again, and Try again with the network back returns to `ready`. `/health` with the database down: criterion 2.
- **Smallest phone.** Criterion 4 at 360x640.
- **WebKit.** `journeys (webkit)` on the macOS runner; the squircle fallback and fonts are checked there.

## Plan

Five units in two waves. Each unit is one lane, one input, one output.

**Why five pull requests and not one.** The slice rule is one pull request; three rules make one impossible here: a CI workflow change lands first in a pull request with no product code (`build`), each builder thread writes only its own branch and one writer per branch at a time (`staged-path`), and the owner asked for parallel work (2026-12-12 13:19 UTC, via the coordinator). So the workflow change is its own pull request, and the code is split where files do not overlap. The reviewer may merge them into one review if the coordinator prefers fewer reviewer threads.

| # | Unit | Lane | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|---|
| A | CI, preview, deploy and uptime workflows | 3 | this spec merged; the owner's library yes | `.github/workflows/ci.yml`, `preview.yml`, `deploy.yml` (new), `uptime.yml` (new), `cloudflare/preview/` | criteria 6, 7 (workflow side: migrate + seed steps, app upload, catalogue at `/catalogue/`), 8; each new job "nothing to run" until `wrangler.jsonc` exists; deploy does nothing until `wrangler.jsonc` exists | actionlint; `wrangler deploy --dry-run` of both configs; the gate on its own PR; B's first run is the first real run, and a fault there in A's files is a new lane 3 PR first |
| B | App on the Worker | 3 | spec merged; the owner's library yes; merges after A | `package.json`, lockfile, `vite.config.ts`, `wrangler.jsonc`, `cloudflare/worker.ts`, `cloudflare/encoder/`, `prisma/`, `prisma.config.ts`, `src/hooks.server.ts`, `src/lib/server/`, `src/features/shell/` (frame, connection), `src/routes/+layout*`, `/`, `/health`, `tests/support/`, `tests/journeys/` (frame, health), `playwright.config.ts`, the architecture test's layers, `docs/superpowers/features.md` and `tests/features-map.test.ts`; all slice dependencies in one go | criteria 1, 2, 3, 4, 12, 13, 15, 16 (its lines) | `bun lint`, `bun check`, `bun test`, `pnpm build`, journeys on Chromium locally 20 times and both engines in CI; `verify` drives `/` and `/health` |
| W | Words per language | 2 | spec merged; the owner's library yes | `src/lib/words/` (index, format, en shape and type), `scripts/library-lint.ts` widened to `src/routes` and `src/features`, `tests/lib/words/`, `tests/scripts/` | criterion 5 | `bun lint`, `bun check`, `bun test` |
| C | Analytics, errors, Privacy and Cookies | 2 | B and W merged | `src/features/shell/` (consent record, analytics, errors), Sentry in `hooks.server.ts` and `hooks.client.ts`, `src/features/pages/` (LongRead), `/privacy`, `/cookies`, their words, their journeys, their lines in `features.md` | criteria 9, 10, 11, 16 (its lines) | the same, plus `visual-check` against `site.html` |
| D | Preview seed and rollback | 2 (rollback doc lane 1) | B merged, A merged | `scripts/seed-preview.ts` (rows, plus small sample clips made by the test kit uploaded to `ruken-preview-games`, never real makers' clips), `tests/scripts/seed.test.ts` (Postgres job), `docs/superpowers/rollback.md` | criteria 7 (seed side), 14 | seed twice against Postgres in CI; one rollback on a preview, timed |

**Words between B and W.** W owns the shape of `src/lib/words/` and the lint widening; B adds no new keys. The frame's words are already in `en.ts` (the library's); the shell's connection words (NoConnectionCard's, which `en.ts` on `main` lacks) and any other key B needs are added by W. W merges first and B merges `main` into its branch before its review, so criterion 3's widened lint runs on B's screens.

Wave 1: A, B and W side by side (3 writers, the code-writing limit; 3 open pull requests, so PR 80 and this spec's PR merge first). Wave 2: C and D side by side once B merges. Builders on Opus 5.5 medium; one reviewer per pull request on Fable 5.2 medium (lane 2 and 3); the plan audit on Opus 5.5 medium. The coordinator starts every thread.

**Estimated duration:** A half a day, B a day, W half a day, C half a day, D half a day; about two days end to end with the waves. The overrun in Settings is twice that.

### Gauntlet pieces

The lead (this thread) only reads; each piece gets a builder and a separate critic on fresh context. At most 2 critique rounds per piece (Settings); what is left goes to the queue in `plan.md`.

| Piece | Unit | Bar | Critic inspects |
|---|---|---|---|
| The frame (Game Pass, as the library's frame) | B | `feed-a-reels.html` frame, blind A/B | shots at the device matrix on the preview |
| Privacy and Cookies (Linktree, plain reading pages) | C | `site.html` legal pages, blind A/B | shots at the device matrix on the preview |
| Pipeline | A, D | merge to live under the wait budget; rollback on a preview, timed; no deploy touches ruken.io | the run logs and timings |
| Test kit | B | 20 green runs on Chromium, WebKit green, no sleeps | the runs and a grep |
| First load | B, C | under 150 KB compressed | the journey's measure |

### Steps inside each unit (B shown; the others follow the same shape)

1. The failing tests first: the frame journey at the four sizes on `data-state`, `/health` both ways, the byte-for-byte Prisma test, the root-only-reads-bindings test, the no-routes test.
2. Dependencies and adapter; `wrangler.jsonc` from V1's, trimmed to Boundaries; `cloudflare/worker.ts`.
3. Copy `prisma/`, `prisma.config.ts` and `cloudflare/encoder/{Dockerfile,server.ts,ladder.ts}` from V1, write `cloudflare/encoder/standby.ts` at `fc1b05c` (`git show fc1b05c:<path>`), then `db.ts` and `root.ts`.
4. Test kit: move `pad.ts` from `tests/stories/support/` to `tests/support/`, add `wait.ts` and `phone.ts`; the stories use the same budget.
5. The shell and routes; widen the architecture layers (`src/lib` below `src/features/shell` below `src/routes`).
6. `verify`: `wrangler dev` with a local Postgres, drive `/` and `/health` at the four sizes with keys and the stand-in pad.
7. Draft pull request with `## Lane`, `## Acceptance criteria`, `## Reaches` (Graphify, `RukenApp/Ruken`; the index is pre-`src`, so Reaches also come from grep until it is rebuilt), the preview link; the one review; fixes; auto-merge with a merge commit.

## Steps only the owner can run (one batch)

Sessions cannot read GitHub Actions secrets, set Worker secrets without the owner's word, or see Neon's plan. Run once, before unit A merges:

```sh
gh secret list --repo RukenApp/Ruken      # need: CLOUDFLARE_API_TOKEN, CLOUDFLARE_PREVIEW_TOKEN, DIRECT_DATABASE_URL, GAMES_ROUTE
gh variable list --repo RukenApp/Ruken    # need: CLOUDFLARE_ACCOUNT_ID
gh secret set PREVIEW_DIRECT_DATABASE_URL --repo RukenApp/Ruken   # paste the Neon preview branch's direct address
npx wrangler secret put SENTRY_DSN --name ruken-preview           # paste the same DSN as on ruken; previews report as "preview"
npx neonctl projects list --output json | jq '.projects[] | {name, history_retention_seconds}'   # the restore window
```

## Open product questions

None. Browser error reports wait for the "Finds what breaks" switch, as the owner decided (card 2026-12-11 22:55 UTC). Nothing waits on the owner before the build beyond the component library yes and the batch above.
