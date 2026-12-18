# Slice 3: Accounts and play — design and plan

Roadmap "Slice 3: Accounts and play" in `docs/superpowers/plan.md` (section 1, lines 89–105: the heading and its 16 items) and its queue row (line 210, lane 3, waits on slice 2 merged). This one document is the brief: outcome, governance gates, boundaries, contracts, database migrations, preview policy, architecture, acceptance criteria, ordered PR units, verification matrix, plan coverage (section 12), and the open owner decisions (section 13).

References for every screen here: **Xbox Game Pass** (Play, the edge R tab, the Play card, loading screens, gamepad layer), **Instagram Reels** (tapping a clip in the feed, sheets over the feed), and **Linktree / Steam** (the bento game page, Settings). Pictures of record (all approved): `docs/mockups/player/sheets.html`, `loading.html`, `play.html`, `game.html`, `join.html`, and `profile.html` (Settings and account cards), read with their map pages `docs/superpowers/map/{getting-in,play,game,join,profile}.md`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec, then V1. A screen or state that no approved mockup draws is listed in section 13 and is not merged before the owner has looked at it (`AGENTS.md`).

## Outcome

A visitor can create an account or sign in, choose optional cookies, join Ruken for `$0`, open any game's bento page, and play games inside a sandboxed cross-origin frame:

- **Accounts and auth:** phone + password sign-up and sign-in via `better-auth` `1.7.7` with the phone-number plugin (existing V1 accounts, hashes, and tables keep working), 6-digit text codes through Twilio Verify, `"What should friends call you?"` (display name + `ruken.io/@<handle>`), `"About you"` (birthday kept as the 18th-birthday date only; country and subdivision guessed and editable), under-13 refusal storing zero rows, password reset by text, and a return straight to the interrupted action.
- **Single country allowlist:** one table in one file combining Coinflow payment countries and Twilio Verify text countries; anyone in a closed country sees `"Ruken isn't open in your country yet"` with `"Tell me when"`.
- **18+ age check (Didit):** face age estimate first (about $0.10), full ID check (about $0.33) only when borderline, plus the free banned-faces search, behind an `AgeVerifier` port with a deterministic fake adapter so CI and previews spend $0 and hold no live credentials.
- **Cookie notice and gating:** first-visit `CookiesNotice` over the feed (with the Language button) offering the two optional switches (`Finds what breaks`, `Shows what people like`); sign-in, language, and save cookies are always on.
- **Play and the games Worker:** tapping Play grows the clip into a sandboxed iframe served from a separate origin by `cloudflare/games/worker.ts` under signed play passes; a draggable see-through `R` tab on either edge opens the `PlayCard` (`Keep playing`, `Back to game page`, `Start over`, `Report a problem`, sound, full screen); signed-out Play asks to sign in, non-member Play opens `/join`, and both go straight on to the game.
- **Bento game page:** opens from the `PlayCard`, from tapping a clip in `/feed` (the tap Slice 2 reserved), and over `/g/<slug>` with the shared clip at the top of the feed behind it; shows about, what's new, release date (CST), facts (controls, players, languages, size), genres and moods, a scrolling media gallery marking each thumbnail as a picture or a video (with the `GamePicture` table deferred from Slice 2), an achievements tile showing what a game offers until Slice 9, and the deleted-maker handoff.
- **Loading screens:** `OpeningScreen` (Ruken opening) and `GameLoadingCard` (a game getting ready, with retry and `"Tell the maker about it"` on a second failure).
- **Membership at `$0` (`/join`):** Join → Pay (Coinflow's checkout inside Ruken's page, with a deterministic fake adapter for local and preview) → You're in (`Play <Game>`).
- **Settings, sign out, and account deletion:** `/settings/*` (name and `@handle`, phone change with password + code + old-number notice, password change, where you're signed in and CLI computers, language, cookies, sign out, Delete my account with the 14-day wait and the daily purge cron in `cloudflare/worker.ts`).
- **`/api/v1` CLI endpoints:** `POST /api/v1/sign-in/start`, `POST /api/v1/sign-in/finish`, `GET /api/v1/me`, `DELETE /api/v1/me/key`, and the `/me/link` approval page, keeping V1's `packages/ruken` CLI contract and tests.
- **Parent's yes and learned-feed wiring:** a texted link at `/parent/[token]` for under-18s' learned feed, wired into Slice 2's `feed-public.ts` (`askingOf` / `learnerOf`).
- **Preview database policy (`plan.md:255` resolved):** synthetic preview accounts work end to end on the shared Neon `preview` branch without wedging `seed-preview.ts` or weakening its guard against production.

Not here: maker game submission, GitHub connect, `/api/v1/games`, `Make it yours`, studios and teams, playtests, the version picker (`game.html#ruken.editions`), and `Report this game` on the game page (Slice 4); Like, Save, Repost, Follow, the bell, Taste, sends, `Your turn` and `Followed` content, Wishlist and not-out-yet games (`game.html#soon`), reviews, talks, the inbox, and the rest of Your feed (Slice 5); the `ruken.io` landing, new legal pages, and cutover (Slice 6); profile pages `/@<handle>`, block, mute, restrict, What friends see, and Video quality (Slice 7); the staff portal (Slice 8); the store, Extras while playing, the achievement pop-up, achievement reporting through Ruken hooks, and Membership in Settings with cancel and refund (Slice 9); maker money (Slice 10); fan clips and streams (Slice 10a); notice texts and apps (Slice 11). A control drawn for a later slice is left out or guarded as in Slice 2 and never reaches a missing page (section 13, decision 9).

## Governance: buildable now vs explicit owner approval gates

Standing directive (`owner-rules.md`, 2026-12-17 05:42 UTC): when the owner does not answer a question, the recommended choice is taken; explicit owner approval still applies to production data writes and deletes, production secrets, external spend, and irreversible actions. `AGENTS.md` adds: ask before adding dependencies, changing workflows or protections, spending money, or changing accounts; show new screens before building them; confirm allow or skip before a merge that deploys.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | All nine units' code and tests: Prisma migrations with rollback rehearsed on local Postgres and the Neon `preview` branch; the `accounts`, `membership`, `games`, and `play` features; fake adapters for texts, mail, Didit, and Coinflow; `cloudflare/games/worker.ts` run locally by the journeys; the `/api/v1` endpoints and CLI contract tests; stories; Chromium and macOS WebKit journeys | Reversible. Proceed unit by unit without routine confirmation. |
| **Gate 1: dependency** | Adding `better-auth` pinned at `1.7.7` to `package.json` (V1's version; named in the fresh-start spec section 4 and in `AGENTS.md`'s stack, but not installed today). No other npm package is added: Twilio, Resend, Didit, and Coinflow are called with `fetch`. | Owner's yes, recorded in `owner-rules.md`, before Unit A's PR merges (as `@js-temporal/polyfill` was for Slice 2). |
| **Gate 2: workflows and the Cloudflare account** | Editing `.github/workflows/preview.yml` and `deploy.yml` to upload a games Worker; creating the new Worker `ruken-preview-games` (the R2 bucket of that name already exists) | Owner's yes before Unit C's PR touches a workflow or creates the Worker. Until then Unit C's code and its local cross-origin journeys still merge; a PR preview cannot run a game. |
| **Gate 3: vendor accounts, secrets, and spend** | Creating Didit and Coinflow accounts (Didit's free plan, Coinflow's sandbox first); any live Twilio Verify text (each is billed); setting or changing secrets on `ruken`, `ruken-games`, or `ruken-preview` (names only: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `JOBS_SECRET`, `PLAY_PASS_SECRET`, `GAME_ADDRESS_PATTERN`, `SITE_ORIGIN`, `PATH_HOST`, `TWILIO_*`, `TEXT_ALLOWLIST`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_ALLOWLIST`, `PARENT_ASK_LIMITS`, and the new `DIDIT_API_KEY`, `DIDIT_WEBHOOK_SECRET`, `DIDIT_WORKFLOW_ID`, `COINFLOW_API_KEY`, `COINFLOW_MERCHANT_ID`, `COINFLOW_WEBHOOK_SECRET`, `COINFLOW_ENV`) and the GitHub secret `GAMES_ROUTE` | Owner's explicit yes for each account, each secret, and any charge. Local, CI, and previews run only the fakes: $0 and no live credential. Production never uses a fake: a feature whose live secret is missing answers its own didn't-load state and lets nobody through. |
| **Gate 4: production database and deploys** | A green merge to `main` deploys `ruken` and runs `prisma migrate deploy` against production Neon, so merging Unit A applies the three migrations to production; later merges turn on the purge cron's job and the new routes. Deploying `ruken-games` to its route is a separate production deploy. Any hand-run write to production data. | Owner's explicit allow or skip before every merge to `main` (`AGENTS.md`), and a separate yes before the first `ruken-games` deploy. No migration in this slice inserts, updates, or deletes a production row. |
| **Gate 5: screens no approved mockup draws** | The 18+ check card's Didit states, the CLI computers rows and the `/me/link` page, and the smaller items in section 13 | Built on a branch from library blocks; the owner looks at real device sizes on the PR preview before the unit merges. |
| **Unchanged** | `ruken.io` stays on `ruken-offline` until Slice 6 | Out of scope. |

## Facts read for this spec (2026-12-18, read only)

- **This repo at `4b5e427`** (`main`, PR 110 merged): Slices 1 and 2 are on `main`.
  - `package.json`: dependencies `@js-temporal/polyfill` `0.5.1`, `@prisma/adapter-pg` and `@prisma/client` `~7.10.1`, `pg`; `bits-ui`, `posthog-js`, and `@sentry/*` are devDependencies; no `better-auth` and no animation library.
  - `src/lib/server/root.ts` is the only reader of `cloudflare:workers`; `rootOf()` returns `{ root, client, afterAnswer }` and `Root` holds `files`, `feedPublic`, `privateFeed()`, `askDatabase()`, and `services`. Its `Env` names `GAME_FILES`, `FEED_PUBLIC`, `PRIVATE`, `HYPERDRIVE`, `SENTRY_DSN`, `PUBLIC_POSTHOG_KEY`.
  - `src/hooks.server.ts` sets `event.locals.root` only. `src/features/shell/consent.ts` reads and writes `rk_consent=v2.<YYYY-MM-DD>.<errors><analytics>` (`readConsent`, `consentValue`, `consentCookie`); `src/features/shell/errors.ts` names the environment (`environmentOf(hostname)`: `"preview"` for local and `ruken-preview` addresses, else `"production"`).
  - `src/features/feed/share.ts` holds in-memory `rememberPress(game, kind, address)` / `takePress()`. `src/features/feed/feed-public.ts` exports `readFeedPublic`, `askingFor`, and `askingOf`; no route calls `askingOf` yet (`/feed` and `/api/feed` call `feedOf(root).page(after)`, `/g/[slug]` calls `pageForSlug(slug)`). `service.ts` already accepts `page(after, asking?, viewerId?)` and drops `age_18` games for everyone.
  - `/sign-in` and `/sign-up` are coming-soon `MessagePage`s. `cloudflare/worker.ts` maps `"17 9 * * *"` and `"0 * * * *"` to empty job lists; `wrangler.jsonc` already has both crons.
  - `scripts/seed-preview.ts` throws `RealAccountsFound` when any `User.email` does not end with `@test.ruken.invalid`; its accounts have no phone numbers yet. The 18+ seed game is `seed-game-night` (`test-night`).
  - Prisma (`prisma/schema/`): `User` has `adultOn`, `feedPersonal`, `feedResetAt`, `status`; `MakerPage` has unique `userId` and `handle` and `listed`; `MakerPage_handle_check` is `^[a-z0-9]+(-[a-z0-9]+)*$` with length 3 to 30 (`prisma/migrations/20261114120000_pages/migration.sql`); `AgeRating` is `age_3 | age_7 | age_12 | age_16 | age_18`; `GameClip` keeps `@@unique([gameId, shape])`; `PremiumPlan` is `monthly | annual`; the Stripe id columns on `BillingCustomer`, `PremiumMembership`, `CheckoutIntent`, and `MembershipStart` are required, and `MembershipStart` is append-only by trigger; `GameReport` is one row per person and game with a `ReportReason`; `PlayPass`, `PlaySession`, `PlayBeat`, `ParentAsk`, `DeletionRequest`, `ComputerKey`, `ComputerSignIn`, `PendingSignUp`, `SignInGuard`, `RateLimit`, and `TextSent` exist unchanged from V1.
  - `tests/v1-copies.test.ts` pins 31 V1 migrations and every schema file except `games.prisma`. `tests/architecture.test.ts` has `LAYERS` ending `src/lib/server`, `src/features/shell`, `src/features/games`, `src/features/feed`, `src/features/pages`, `src/routes`, the Prisma rule, the feed barrel rule, and the binding rule. `tests/features-map.test.ts` fails when `docs/superpowers/features.md` names a missing journey test.
  - The journeys serve the built app with `wrangler dev` on `http://localhost:4173`.
  - Library blocks this slice uses already exist in `src/lib/ui/`: `Card`, `Dim`, `CookiesNotice`, `LanguageButton`, `LanguageCard`, `PhoneField`, `PasswordField`, `BirthdayField`, `CodeBoxes`, `AddressField`, `PickerList`, `TextField`, `CardForm`, `QRBox`, `MediaStrip`, `MediaViewer`, `ClipPlayer`, `PlayButton`, `Tile`, `Chips`, `GameTile`, `Face`, `MessagePage`, `SignInAskCard`, `ShareCard`, `ReportCard`, `ConfirmCard`, `ProgressBar`, `Toast`, `GamepadKeyboard`, `MenuBar`, `AppShell`, `TopRow`; the shared machines in `src/lib/machines/` include `form`, `code`, `command`, `loader`, `payment`, `player`, `card`. Not yet built: `OpeningScreen`, `GameLoadingCard`, `GameFrame`, `EdgeTab`, `PlayCard`, `GrownUpGate`.
- **V1 at `RukenApp/RukenAppV1@fc1b05c37a8d881c2c0ed75fd501446e98122d1b`:** `better-auth` `1.7.7` with the `phoneNumber` plugin (`otpLength: 6`, `expiresIn` 10 minutes, `allowedAttempts: 3`, `getTempEmail` giving `<uuid>@phone.ruken.invalid`), `PUBLIC_ROUTE_HEADER` and `PUBLIC_AUTH_PATHS = ["/ok", "/get-session", "/sign-out"]`, 30-day sessions renewed after a day, `cookieCache` off, `__Host-rk_session` on https and `rk_session` on localhost, `rk_welcome_back`; `src/features/accounts/` (`auth.ts`, `phone.ts`, `age.ts`, `cookies.ts`, `pending-sign-up.ts`, `sign-up-account.ts`, `sign-in-guard.ts`, `auth-limits-plugin.ts`, `sign-in-pause-plugin.ts`, `changed-hands.ts`, `deletion.ts`, `computer-keys.ts`, `handle.ts`); `src/lib/server/{text,mail,rate-limit,job-secret}.ts` (`isMadeUpNumber` is `^\+1\d{3}55501\d\d$`); `src/features/feed/parent-asks.ts`; `src/features/consent/{gate,routes,device-store}.ts`; `src/features/moderation/{reports,reasons,limits}.ts`; `cloudflare/games/{worker.ts,wrangler.jsonc}` and `src/features/play/{gate,pass,passes,frame,may-play,sessions,attention,time,menu-tab}.ts`; routes `api/auth/[...path]`, `api/v1/{sign-in/start,sign-in/finish,me,me/key}`, `me/{name,password,computers,link,delete}`, `join`, `join/done`, `g/[game]/play`, `parent/[token]`, `jobs/purge-accounts`; and the CLI in `packages/ruken/` (no dependencies of its own).
- **V1 → V2 deltas recorded in `owner-rules.md` and `plan.md`:**
  1. Password minimum is **8** (`"At least 8 characters"`, 2026-12-05 00:08 UTC), down from V1's 10; longer V1 passwords keep working.
  2. Sign-in cookies are **always on** (2026-12-11 22:55 UTC): V1 ignored the session cookie until the cookie yes; V2 reads it at once, and the notice, Settings, and `/cookies` all offer the same two optional switches.
  3. A deleted maker's live games **stay up**, handed to their studio or to Ruken (2026-12-06 19:29 UTC), where V1's purge took every game off.
  4. Membership checkout is **Coinflow inside Ruken's page at `$0` during the public beta** (2026-12-05 00:10 and 09:05 UTC), replacing V1's Stripe redirect; Play for a signed-in non-member opens `/join` and then goes straight on to the game (2026-12-06 15:18 UTC).
  5. Member addresses carry `@` (`ruken.io/@name`, 2026-12-12 06:59 UTC) and allow dots, widening V1's hyphen-only handle check.
  6. The country allowlist becomes the one Coinflow ∩ Twilio Verify table with `"Tell me when"` (2026-12-05 17:25 UTC), where V1 had `US` and `CA`.
  7. The 18+ age check runs on **Didit** (2026-12-11 15:13–15:25 and 19:19–19:23 UTC): one real check before the first 18+ game. This replaces the self-answer `"I'm 18 or over"` button drawn on `game.html#adult`, which was approved earlier the same day.
  8. Changing your phone number is new in V2 (2026-12-11 01:06 UTC); V1 had no such screen.

## Boundaries

- **Dependencies.** Only `better-auth` `1.7.7` (Gate 1). Motion uses the named moves in `src/lib/ui/tokens.css` with CSS transitions, as Slices 1 and 2 shipped (section 13, decision 8).
- **Spend.** `$0` across local development, CI, and PR previews. Live Twilio Verify, Didit, and Coinflow run only on production with secrets the owner set (Gate 3).
- **Bindings.** `src/lib/server/root.ts` stays the only file that reads the platform. It gains the `Texter` and `Mailer` adapters (their ports live in `src/lib/server/`), plain settings objects for auth, age check, payments, play, jobs, and parent asks, and `placeOf(request)` from `request.cf`. It still imports no feature: each feature builds its own adapter from the settings root hands it.
- **Data.** Three backward-compatible migrations (section 7): new tables, new nullable or defaulted columns, one widened CHECK, and relaxed NOT NULLs. Each is rehearsed forward, rolled back, and reapplied on local Postgres and the Neon `preview` branch before `main`. All 31 V1 migrations stay byte-pinned.
- **Privacy.** No secret, token, phone number, text code, ID image, or face data in logs, public files, or error reports. Logs carry only safe provider codes (`textFailureCode`, `mailFailureCode`, and new `ageCheckFailureCode`, `paymentFailureCode`).
- **Words.** No raw English under `src/` outside `src/lib/words/`.

---

## 1. Accounts, auth, country allowlist, age check, cookies, and parent's yes

### 1.1 `better-auth 1.7.7` and V1 compatibility

`src/features/accounts/auth.ts` ports V1's `createAuth` with `prismaAdapter(..., { provider: "postgresql" })` and the `phoneNumber` plugin against the unchanged tables (`User`, `Session`, `Account`, `Verification`, `RateLimit`, `SignInGuard`, `PendingSignUp`, `TextSent`, `DeletionRequest`, `ComputerKey`, `ComputerSignIn`):

- **Passwords:** better-auth's default scrypt hashing, so every V1 `Account.password` signs in unchanged. `emailAndPassword` stays `{ enabled: false, minPasswordLength: 8, maxPasswordLength: 128, revokeSessionsOnPasswordReset: true }`.
- **Cookies (`cookies.ts`):** `__Host-rk_session` on `https:` (`Secure; HttpOnly; SameSite=Lax; Path=/`, no `Domain`) and `rk_session` on `http://localhost`. `cookieCache: { enabled: false }`, so a revoked session, a password reset, and a deletion take effect on the next request. Sessions last 30 days and renew after a day.
- **Public auth surface:** `src/routes/api/auth/[...path]/+server.ts` (V1's name) stamps `PUBLIC_ROUTE_HEADER` and overwrites the client-address header with `getClientAddress()`. From outside only `/ok`, `/get-session`, and `/sign-out` answer; sign-up, code check, sign-in, and reset run server-side from our own form actions, so a direct call to `/api/auth/phone-number/verify` is a 404.
- **Brute-force and enumeration guards:** V1's `authLimitsPlugin` (keyed HMAC-SHA-256 rate limits in `RateLimit`), `signInPausePlugin` (10 wrong passwords in an hour pause that number's password sign-in for an hour in `SignInGuard` and offer a texted code), `PendingSignUp` (keyed number and browser hashes holding the password hash and `adultOn` for 10 minutes), and `changed-hands.ts` (Twilio Lookup's reassigned-number check on a reset for US accounts with money history, falling back to `paperEmail` through the `Mailer`) are ported with their tests.
- **Temp email by environment:** production writes `<uuid>@phone.ruken.invalid` (V1's shape); local and preview write `<uuid>@preview.ruken.invalid` (section 7.2).
- **Texting port (`src/lib/server/text.ts`):** V1's `Texter` (`send`, `sendCode`, `codeUsed`, `changedHands`) and `createTwilioTexter` (`fetch`, Verify with `CustomCode`, the `account` and `news` Messaging Services, `TEXT_ALLOWLIST`, `isMadeUpNumber`). Root gives the Twilio texter in production, where a missing Twilio secret fails the send instead of faking it. Outside production it gives `createFakeTexter`: no network, made-up numbers only, the last code or link per number kept in memory and read at `GET /api/test-sink/texts`, a route that is a 404 in production.
- **Request hook (`src/hooks.server.ts`):** adds three locals.
  - `event.locals.viewer` (`{ userId, sessionId, name, handle, ageBand, ageVerified, isMember, isStaff } | null`, where `ageBand` is `"under16" | "under18" | "adult"` worked out from `adultOn` and the clock). An account whose `status` is not `active` is `viewer = null` everywhere, with no exception: a `pending_deletion` account is signed out to every load, action, and endpoint that reads `viewer`.
  - `event.locals.pendingDeletion` (`{ userId, sessionId, purgeAfter } | null`), a separate and narrow local for the deletion wait (section 5.2). It is set only when the session cookie names a live `Session` of an account whose `status` is `pending_deletion` and whose open `DeletionRequest` has `purgeAfter` later than now (the injected clock). It is null in every other case: no session, an `active` account, a `deleted` one, or a wait that has run out. It carries no name, handle, age, membership, or staff flag, so it cannot stand in for a viewer. Only the `/settings` load and its `Keep my account` action read it; a test fails if any other file under `src/` (apart from the hook and its type) names it.
  - `event.locals.consent` (`readConsent` of `rk_consent`).

  Under `/api/v1/` only the `Authorization` computer key is read and the session cookie is ignored, as in V1, so both `viewer` and `pendingDeletion` are null there.

### 1.2 Sign-up, sign-in, password reset, and the return

Every Getting-in screen is a glass `Card` over the feed (at `/sign-in`, `/sign-up`, `/forgot-password`, and in place over `/feed`, `/g/<slug>`, `/join`), matching `sheets.html` and `map/getting-in.md`. Each card is a Form machine; a text field opens `GamepadKeyboard` when a gamepad is in use (owner, 2026-12-06 00:58 UTC).

1. **Sign in (`#signin`):** `PhoneField` (searchable country picker) + `PasswordField` + `LanguageButton`. States `.blank`, `.typing`, `.sending`, `.badphone`, `.nophone`, `.wrongpw`, `.locked` (the main button becomes `"Text me the code"` → `#forgot`), `.noconn`.
2. **Make an account (`#signup`):** `PhoneField` + `PasswordField` (`"At least 8 characters"`) + `BirthdayField` (our own searchable Month, Day, Year lists) + `"By joining you agree to the Terms and Privacy."` States `.blank`, `.ccpick`, `.yrpick`, `.sending`, `.nobday`, `.short`, `.taken`, `.noconn`.
   - **Country first:** a country that is not open stops before any row or text and opens `#nocountry`.
   - **Under 13 second:** V1's `ageCheck(birthDate, clock)` in `America/Chicago` (Feb 29 → Mar 1 in other years). Under 13 writes zero rows, sends zero texts, and opens `#young` (`"You need to be 13 or older."`).
   - **13 or older in an open country:** hash the password, store `PendingSignUp` (10 minutes, keyed by the number hash and the HttpOnly `rk_signup_browser` cookie), send the code, open `#code`. A number that already has an account gets `#signup.taken` with `Sign in instead`, at the point and under the limits V1's `sign-up-account.ts` uses.
3. **The code (`#code`):** `CodeBoxes` on the Code machine (`.checking .wrong .old .many .resent .noconn`; 6 digits, 10 minutes, 3 tries, 30-second resend, `"Change number"`). A right code runs better-auth's phone verify and V1's `makeAccount` transaction (credential `Account`, `User.adultOn`, `User.phoneConfirmedAt`, `PendingSignUp` deleted, `texter.codeUsed`), then opens `#name`.
4. **What should friends call you? (`#name`):** display name (1 to 40 characters, `MakerPage_name_check`) + `AddressField` for `ruken.io/@<handle>` (3 to 30 characters, lowercase letters, numbers, and dots). A taken address shows three free ones (`#name.taken`); other states `.picked`, `.saving`, `.badaddr`, `.failed`. Saves `User.name` and a `MakerPage` row with `listed: false`, which reserves the address until Slices 4 and 7 give it a public page.
5. **About you (`#about`):** the birthday as typed, shown from the sign-up session and never stored (only `adultOn` is kept, so after a reload it reads `"18 or older"` or `"Under 18"`), then Country and its second field (`State`, `Province`, or none, owner 2026-12-05 19:44 UTC), guessed from the dialing code and `root.placeOf(request)`. Saves `User.countryCode` and `User.regionCode`. An adult's main button is `"Done, take me to the games"`; an under-18's is `"Next"` → `#parent` (`"Ask a parent"`, section 1.6) with `"Skip for now"`.
6. **Forgot your password (`#forgot` → `#newpw`):** the number → a 6-digit reset code (`changed-hands.ts` picks the channel) → the code and a new password → the password is reset, every session and `ComputerKey` is revoked, the `SignInGuard` pause is lifted, and `"Save and sign in"` signs in and returns. States include no account, too many codes (`.many`), wrong code, old code, and short password.
7. **The return:** extends Slice 2's `rememberPress(game, kind, address)`. Opening `/sign-in` or `/sign-up` also carries a relative `next` (`safeNext`: starts with `/`, never `//`, never a sign-in, sign-up, or sign-out address), so a full page load keeps the destination. Example: signed out, Play on `test-orbit-hop` → `SignInAskCard` → `/sign-in?next=%2Fplay%2Ftest-orbit-hop` → after signing in, `/play/test-orbit-hop`, which sends a non-member through `/join?next=%2Fplay%2Ftest-orbit-hop` and then into the game.
8. **Welcome back:** signing in during a deletion wait keeps the account (section 5.2) and shows one `Toast` from the `rk_welcome_back` cookie, with V1's words.

### 1.3 Country allowlist (one list in one place)

`src/features/accounts/countries.ts` is the only module that says which countries are open, their dialing codes, subdivisions, and languages. Sign-up, phone change, About you, and every `PhoneField` picker import it; a test fails if another country list appears under `src/`.

```ts
export interface CountryEntry {
  code: string;                 // ISO 3166-1 alpha-2, e.g. "US", "CA", "SG"
  dialing: string;              // "+1", "+65"
  open: boolean;                // true only when Coinflow takes payments there AND Twilio Verify texts arrive there
  subdivisionKind: "state" | "province" | "region" | null;
  subdivisions?: readonly { code: string; name: string }[];
  languages: readonly string[]; // BCP 47 primary tags, for later translations
}
```

- **Rule:** `open` is true only for a country both vendors support. The file records, per vendor, the published coverage page and the date it was read.
- **Starting set:** `US` and `CA` (V1's allowlist) are open; every other country is listed, searchable, and marked `"Not open yet"`. Widening the set is a data-only change once the owner confirms the list read from both vendors (section 13, decision 5).
- **Subdivisions:** listed for open countries that have them; a country with none (`subdivisionKind: null`) hides the second field.
- **`"Tell me when"` (`POST /api/accounts/country-waitlist`):** takes an E.164 number and a closed country, limits by address (10 an hour), upserts one `CountryWaitlist` row, sends no text now, and moves the card to `#nocountry.told` (`"We'll send one text to <number> when Ruken opens in your country."`).

### 1.4 The 18+ age check (Didit)

Rules from the owner's cards (2026-12-11 15:13–15:25 and 19:19–19:23 UTC):

- **Who sees what.** The chip reads `All Ages` (`age_3`, `age_7`), `13+` (`age_12`), `16+` (`age_16`), or `18+` (`age_18`). A signed-out visitor and anyone under 18 never see an 18+ game: `/g/<slug>` and `/play/<slug>` answer 404 with no stub. A signed-in 13-to-15-year-old never sees a 16+ game either, in the feed, search, `/g`, or `/play`. A signed-in adult can open an 18+ game's page by its link. The feed and search keep Slice 2's rule of showing no 18+ game to anyone in this slice (section 13, decision 3).
- **One check, once.** An adult with `User.ageVerifiedAt` null who taps Play on an 18+ game gets the grown-ups card before any `PlayPass` is made. One pass sets `User.ageVerifiedAt` and `User.ageCheckTier` (`"face"` or `"id"`) and the card never shows again.
- **The card.** `GrownUpGate` is the drawn `game.html#adult` card (`"This game is for grown-ups"`, `"It has:"` and the game's content marks, `Go back`). Its drawn main button `"I'm 18 or over"` is replaced by the start of the check, and the waiting, passed, couldn't-confirm, and didn't-load states are new. None of that is drawn, so it is Gate 5 (section 13, decision 1). The recommended build reuses the drawn `"Start with Didit"` card pattern from `studio.html` (the verified tick's photo ID step).
- **Didit's tiers.** (1) The server starts a session set for a face age estimate with the banned-faces search. (2) Clearly 18 or over and not banned → `passed`, tier `face`. (3) Borderline → the full photo ID with liveness → `passed`, tier `id`. (4) Under 18 or not confirmed → `failed`; the game stays closed. (5) A banned-face match → `banned_face`; refused with the same words as `failed`, so the list is never disclosed. Ruken stores the session id, the tier, and the outcome, and never a face or an ID.
- **Port and adapters (`src/features/accounts/age-check.ts`):**
  ```ts
  export interface AgeVerifier {
    startSession(input: { userId: string; returnUrl: string }): Promise<{ sessionId: string; url: string }>;
    parseWebhook(request: Request): Promise<
      { ok: true; sessionId: string; outcome: "passed" | "borderline" | "failed" | "banned_face"; tier: "face" | "id" } |
      { ok: false }
    >;
  }
  ```
  - `DiditAgeVerifier` (`didit.ts`): creates a session over Didit's REST API with the settings root passes (`DIDIT_API_KEY`, `DIDIT_WORKFLOW_ID`) and checks the webhook's signature with `DIDIT_WEBHOOK_SECRET` at `POST /webhooks/didit`. Its endpoint, header, and status names are written from Didit's current documentation when Unit B is built and are covered by recorded-shape unit tests; no test calls Didit.
  - `FakeAgeVerifier` (`fake-age-check.ts`): used only outside production (in production a missing Didit secret leaves the card on its didn't-load state). Its `url` is `/api/accounts/age-check/fake?session=<id>`, a plain test page with one button per outcome that runs the same completion handler, so journeys cover every outcome with no credential and no spend. The route is a 404 in production.

### 1.5 Cookie notice and gating

Reconciles V1's `src/features/consent/` with the approved design (owner card 2026-12-11 22:55 UTC, `sheets.html#consent` and `#keep`, Slice 1's `consent.ts`):

- **Always on:** the session cookie, the language cookie (`rk_lang`, new: `"Your language"` is already on the notice's `"What always stays"` list), `rk_signup_browser`, `rk_welcome_back`, and `rk_consent` itself. Sign-in, sign-up, Join, Play, and the parent link work whatever the two switches say.
- **First visit:** when `readConsent(...).day === null` (no cookie, or V1's `v1.*` value) and the route shows the notice, `Frame.svelte` opens `CookiesNotice` in a modal `Dim` (`data-consent-notice="open"`).
  - The top row carries the `LanguageButton` (owner, 2026-12-05 19:30 UTC), which opens `LanguageCard`.
  - Both switches start off. `"Save"` writes the cookie with `consentCookie`, closes the notice, puts the focus back, and calls `startTelemetry` for the switches that are on.
  - `"What always stays"` and `"Back to the choices"` keep the focus inside the notice (the PR 80 follow-up, `plan.md:242`). `"Read the whole Cookies page"` opens `/cookies`.
- **Gating:** until a yes is saved, and for each switch that is off, PostHog and Sentry never start in the browser and nothing optional is written to device storage (today only `src/features/shell/analytics.ts` touches storage; a test keeps it so). The feed is told `consented = consent.analytics`.
- **The journeys' fixture:** the notice is a modal over every `show` route, so `openApp` in `tests/support/phone.ts` sets a saved `rk_consent` (both switches off) before it opens the page, and takes an option to leave the cookie unset. The Slice 1 and 2 journeys keep passing unchanged; `consent-notice.pw.ts` and the `legal.pw.ts` cases that start with no cookie or with V1's `v1.*` value use the option. This lands in the unit that turns the notice on (Unit D).
- **Route classes:** `tests/features/shell/consent-routes.test.ts` (in the spirit of V1's `routes.ts`) requires every route to be `show`, `defer` (`/privacy`, `/cookies`, `/parent/*`, `/play/*`: the notice waits for the next ordinary page), or `machine` (`/api/*`, `/jobs/*`, `/webhooks/*`, `/health*`, `/media/*`).

### 1.6 Parent's yes by texted link, and the Slice 2 feed wiring

- **Rules (`src/features/accounts/parent-asks.ts`):** V1's `src/features/feed/parent-asks.ts` and its tests, moved behind the accounts repository: an ask stays open 5 days, at most 3 texts a day per teen, `PARENT_ASK_LIMITS` for the per-number cap. A teen's own number, a non-adult's number, a parent who already said no to this teen, and a number over its cap are all refused with one uniform answer, so nothing reveals whether a number has an account; the teen's own number alone gets the drawn `#parent.own`. One text goes out through `Texter.send({ line: "account" })` with `<origin>/parent/<token>`; only `tokenHash` (SHA-256) and `phoneHash` (HMAC-SHA-256) are stored.
- **Routes:** `POST /api/accounts/parent-ask` (answers `texted`, `own`, `bad-phone`, `too-many`, `waiting`, `has-yes`, `not-sent`) and `DELETE` to cancel an open ask. `/parent/[token]` is `ParentAnswerPage`: a card with no account, no feed, and no menu bar, with the `LanguageButton`. It shows `#parentask` (`Yes, that's fine` / `No thanks`), `#parentdone` (`.yes`, `.nope`), `#parentask.saidyes` (the link opened again: `"Change to no"`, which sets `revokedAt`, clears `FeedTaste` and `GoodPickAsked`, and stamps `User.feedResetAt`), and `#parentask.gone` for an old or unknown link.
- **Where a teen asks:** on `#parent` during sign-up, and later from the drawn teen states of the Your feed card (`profile.html#feedme.teen`, `.paskc`, `.pasked`, `.pyes`, `.pnope`), reached from Settings until the profile page exists (section 13, decision 4). The rest of Your feed is Slice 5.
- **Wiring Slice 2's callers:** `/feed/+page.server.ts`, `/api/feed/+server.ts`, and `/g/[slug]/+page.server.ts` now build `asking` and pass it with the viewer:
  ```ts
  const settings = readFeedPublic(root.feedPublic, (line) => console.warn(line));
  const asking = await askingOf(
    settings,
    { userId: locals.viewer?.userId ?? null, consented: locals.consent.analytics },
    (userId) => accountsOf(root).learnerOf(userId),
  );
  ```
  `learnerOf` reads `User.adultOn`, `User.feedPersonal`, and an active `ParentAsk` yes (`answer = 'yes'`, `revokedAt` null): an adult is `{ adult: true, learning: feedPersonal ? "on" : "off" }`; an under-18 with a yes is `{ adult: false, learning: feedPersonal ? "on" : "off" }`; an under-18 with no yes, or anyone of unknown age, is `{ adult: false, learning: "locked" }`. `page(after, asking, viewerId)` already takes both; `pageForSlug` gains the same two arguments.
- **`ageBand` in every list read:** the same unit passes `locals.viewer?.ageBand ?? null` to each caller that lists games, so a 13-to-15-year-old's lists hold no 16+ game: `page` and `pageForSlug` from `/feed`, `/api/feed`, and `/g/[slug]`, and `searchFeed` from `/search/+page.server.ts`, where `find` in `src/features/feed/search.ts` takes the band beside the query and drops `age_16` for `"under16"`. A null band (signed out) keeps Slice 2's lists, and the 18+ rule is unchanged for everyone. Section 1.4's promise about search is kept here and not in a later unit.

---

## 2. Play, the games Worker, the Play card, and loading screens

### 2.1 Sandboxed games Worker on a separate origin

Ported from V1 (`cloudflare/games/worker.ts`, `cloudflare/games/wrangler.jsonc`, `src/features/play/{gate,pass,passes,frame,may-play,sessions,attention,time,menu-tab}.ts`) with their tests:

- **Play pass (`pass.ts`, `passes.ts`):** `v1.<base64url(JSON)>.<base64url(mac)>`, HMAC-SHA-256 under `PLAY_PASS_SECRET` with the prefix `"ruken-play-pass-v1:"`, compared in constant time. Claims `{ i: passId, g: publicId, p: pullId, c: connectHosts (at most 5), exp }` and never a user id. A pass lives 24 hours (`PASS_LIFE_MS`) and is reused while 4 hours remain (`PASS_MIN_LEFT_MS`), so a browser keeps a game's files cached between plays. Each is a row in `PlayPass`.
- **The gate (`gate.ts`, `cloudflare/games/worker.ts`):** its own Worker with no database, no SvelteKit import, and no cookie read or set. It refuses a `service-worker: script` request with 403, checks the pass on every request, and serves `files/<game>/<pull>/<path>` (`index.html` for `/`) from the games bucket with the type worked out from the extension (`src/lib/files/content-types.ts`), HTTP Range (`src/lib/files/byte-range.ts`: 206 and 416), `ETag` (304), and `cache-control: private, max-age=<seconds left>`. Every game file carries:
  - `content-security-policy: frame-ancestors <the app's origin>; connect-src 'self' blob: data:` plus the maker's `https` and `wss` connect hosts
  - `cross-origin-resource-policy: same-origin`
  - `permissions-policy: gamepad=(self), fullscreen=(self), autoplay=(self), clipboard-write=(self), web-share=(self), camera=(), microphone=(), geolocation=(), payment=(), usb=()`
  - `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, `x-robots-tag: noindex`

  The gate keeps `/__ruken/health` and `/robots.txt`. Clips and pictures stay on the app Worker's `/media/<key>` (Slice 2).
- **The frame (`frame.ts`):** `sandbox="allow-scripts allow-same-origin allow-pointer-lock"` and `allow="gamepad; fullscreen; autoplay; clipboard-write; web-share"`, V1's exact values: no top navigation, pop-ups, forms, modals, or downloads.
- **Origins in each environment:**

| Environment | App origin | Games origin | Notes |
|---|---|---|---|
| **Local and the journeys** | `http://localhost:4173` | the gate on a second local port, path-shaped (`/g-<game>/<pass>/`, `PATH_HOST` set) | A different port is a different origin in Chromium and WebKit. The journeys' config starts it beside `wrangler dev`, on the same local bucket. No workflow change. |
| **PR previews** | `https://pr-<N>-ruken-preview.<subdomain>.workers.dev` | Worker `ruken-preview-games` (`cloudflare/games/preview.wrangler.jsonc`), path-shaped, on R2 `ruken-preview-games` | Gate 2. `frame-ancestors` allows only an origin matching `^https://pr-\d+-ruken-preview\.[a-z0-9-]+\.workers\.dev$`; that rule exists only in the preview config. |
| **Production** | `https://ruken.<subdomain>.workers.dev` now, `https://ruken.io` from Slice 6 (`SITE_ORIGIN`) | Worker `ruken-games` on the route in `GAMES_ROUTE`, one host per game from `GAME_ADDRESS_PATTERN` (`PATH_HOST` unset) | Gates 3 and 4. A host per game keeps games' storage apart from each other and from Ruken. |

- **Messages between the page and a game (`src/features/play/bridge.ts`):** `{ ruken: 1, type }`, accepted only when `event.origin` is the frame's origin and `event.source` is the frame's window. Page → game: `ruken:pause`, `ruken:resume`, `ruken:mute` (`{ muted }`), `ruken:restart`. Game → page: `ruken:ready`. A game that never says `ruken:ready` still plays: the frame's `load` ends the loading card, and the wait budget turns a stall into the failed state. The browser gives a page no way to mute or pause another origin's frame, so Sound is offered only for a game that has said `ruken:ready` (section 13, decision 7). `ruken:achievement` and `ruken:open-buy` are reserved for Slice 9 and ignored.

### 2.2 The play flow, the growing clip, EdgeTab, and PlayCard

- **Route:** `/play/[slug]`, `fullBleed: true`, no menu bar.
- **The decision (`may-play.ts` and the server load), in order:**
  1. No live game with that slug and a `livePullId` → 404 (`#missing` or `#gone`).
  2. Age: an 18+ game for anyone who is not a signed-in adult → 404; a 16+ game for a 13-to-15-year-old → 404.
  3. Signed out → `303 /sign-in?next=/play/<slug>`, always: an account to play (owner, 2026-12-04 21:55 UTC). A Play tap in the app opens `SignInAskCard` first.
  4. An adult not yet age-checked on an 18+ game → the grown-ups card (section 1.4).
  5. `playBasis` (V1's order: own game, staff, free game, member) is null → `303 /join?next=/play/<slug>` (owner card, 2026-12-06 15:18 UTC).
  6. Allowed → `startPlay`, under V1's play-start rate limit, makes or reuses the `PlayPass`, adds a `PlaySession` (its token is shown once; the row keeps `tokenHash`), and renders `PlayScreen`.
- **Beats (`POST /api/play/beat`):** `attention.ts` reports every 30 seconds whether the person is attending, under V1's too-soon and session-life rules, as append-only `PlayBeat` rows. A paused game or a hidden tab reports `attentive: false`.
- **The growing clip:** from `/feed` or `/g/<slug>` the clip's box grows to the whole screen (`data-moving="yes"`, then `"no"` when it stops). `prefers-reduced-motion: reduce` skips it.
- **`EdgeTab` (`src/features/play/EdgeTab.svelte`):** a small see-through pill with only the `R`, on the left or right edge (`data-edge`). V1's `menu-tab.ts` rules carry over: a drag moves it along the edge inside the safe areas and it snaps to the nearer side on release (`#closed`, `#closedlow`, `#drag`, `#closedright`); a tap, or the gamepad's Menu button, opens and closes the card. Its side and height are remembered for the visit.
- **`PlayCard` (`src/features/play/PlayCard.svelte`, `play.html#open`):** a solid felt-green card beside the tab (560 wide on an upright tablet, owner card 2026-12-11 07:59 UTC), keeping its own drop shadow and none on its icons or words. Three groups:
  1. **Who:** the `"Game paused"` bar (owner card, 2026-12-11 14:31 UTC), the game's name, and the maker's name as plain words so nobody leaves by accident. The drawn Follow button arrives in Slice 5.
  2. **Controls:** Sound (sends `ruken:mute`), Full screen (hidden where the browser has none), and the reviews line (Slice 5; left out until then, like Extras until Slice 9).
  3. **Where to go:** one solid blue **`Keep playing`** (no X), **`Back to game page`**, **`Start over`** (`#restart`, then the frame reloads and `ruken:restart` is sent), **`Report a problem`** (`#problem`, `#problem.unsafe`, `#problemsent`, `#problemsent.unsafe`).
- **Report a problem:** V1's `moderation/{reports,reasons,limits}.ts` ported into `src/features/games/reports.ts`. `POST /api/games/<slug>/report` upserts the person's one `GameReport` for that game. The drawn reasons map onto the existing `ReportReason` values (the three "it doesn't work" lines to `broken`, with which one in the note); no schema change.
- **No connection while playing:** the frame stays mounted and playable; the card says so (`#open.offline`) and `Keep playing` still works.

### 2.3 Loading screens (`loading.html`)

- **Opening Ruken (`src/features/shell/OpeningScreen.svelte`, `#app`):** the wordmark on felt green with a filling `ProgressBar` while the page root is `data-state="loading"`. Past the wait budget it becomes `#app.fail` (`"Ruken didn't open"`, `"Try again"`). Tests keep waiting on `data-state="ready"`.
- **A game getting ready (`src/features/play/GameLoadingCard.svelte`, `#game`):** the game's clip blurred behind, its name and maker, the bar, `"Getting it ready"`, and Back.
  - First failure (`#game.fail`): `"<Game> didn't load"`, `"Try again"`, `"Go back"`.
  - Second failure (`#game.fail.again`): `"<Game> still won't load"`, `"Try again"`, `"Tell the maker about it"`, `"Go back"`. Telling the maker (`POST /api/play/load-failed`) upserts the same `GameReport` with reason `broken` and shows `#game.fail.again.told` (`"Thanks, we told <Maker>"`). No text is sent. The drawn line about the inbox waits for Slice 5 (section 13, decision 9).

---

## 3. The bento game page and its data

Matches `docs/mockups/player/game.html#ruken` (Ruken's own palette; `Make it yours` is Slice 4) and `map/game.md`.

### 3.1 Ways in, and the `/g/<slug>` contract

As settled for Slice 2 (`owner-rules.md`, 2026-12-17 05:42 UTC):

1. **`/g/<slug>` directly (a shared link or a search result):** the game's clip loads at the top of the Fresh feed and `GamePageScreen` opens over it (`data-game-page="ready"`). Back or Close shows the feed on that clip, so swiping carries on; a reload shows the same view.
2. **From the feed:** tapping the clip (not Play or a button), choosing the game's name with the keyboard, or pressing the gamepad's top face button opens `/g/<slug>` over the feed; Back returns to the same clip.
3. **`"Back to game page"` on the `PlayCard`.**
4. **Inner pages:** `/g/<slug>/updates` (every What's new post) and `/g/<slug>/achievements` (`All`, `I have`, `Still to get`), solid pages with Back to the game page.

### 3.2 Tiles in this slice

Built from library blocks (`Tile`, `ClipPlayer`, `PlayButton`, `MediaStrip`, `MediaViewer`, `Chips`, `Button`, `ShareCard`, `Face`, `GameTile`, `MessagePage`):

| Tile | Data | In this slice |
|---|---|---|
| **GameTop** | `Game`, `GameClip`, `MakerPage`, `GamePull` | The trailer in `ClipPlayer` (solid unmute button, no `"Video 1 of 2"`), the name, the maker's name as plain words (or `Ruken` after a handoff), the age chip (section 1.4), genre and mood `Chips` (each opens `/search?q=<tag>`), the 2-by-2 numbers (`Out since` in CST from `releasedAt`, `Ready in` from `GamePull.totalBytes`, `This week` only when `showsPlayerCount`, `Reviews` as a dash until Slice 5), then `Play` (solid blue) and `Share` (`ShareCard`). Follow, the bell, Repost, and Wishlist arrive in Slice 5. |
| **Pictures and videos** | `GameClip`, `GamePicture` | One scrolling `MediaStrip` of the game's clips (one of each shape until Slice 4 lifts `@@unique([gameId, shape])`) and its 3 to 10 pictures. **Every thumbnail marks its kind** (owner, 2026-12-05 07:47 UTC): a video shows a play mark and its length and is spoken as `"Video"`; a picture shows a picture mark and is spoken as `"Picture"` (both words exist in `en.ts`). Any item opens `MediaViewer` (with its PR 80 focus and arrow-key follow-up fixed). Pictures are served at `/media/pictures/<publicId>/<16 hex>.<jpg|png|webp>`, immutable, `nosniff`. |
| **About** | `Game.about` | Up to 280 characters (owner, 2026-12-11 19:06 UTC); `Game.oneLine` when `about` is null. |
| **What's new** | `GameUpdate` | The newest post (title, date in CST, a few lines, its picture) and `"All updates"`; an empty state when there is none. |
| **Good to know** | `Game`, `GamePull` | The age mark and content marks, `Plays with` (Gamepad always, Touch and Keyboard and mouse when ticked, owner 2026-12-11 19:07 UTC), `Players`, `Languages`, the release date and time in CST, and the size. `Report this game` is Slice 4. |
| **Achievements** | `GameAchievement`, `PlayerAchievement` | Up to three and `"All achievements"`. No icons; the left spot shows how rare each is, or `"New"` until about 50 people have played (owner card, 2026-12-05 16:15 UTC). A hidden one hides its words until earned. Until Slice 9 lets games report them, the tile shows what the game offers. |
| **More from `<maker>`** | `Game` by `makerUserId` | `GameTile`s for the same maker's other live games the viewer's age may see; hidden when there are none. |
| **In place of the page** | `Game.state` | `taken_off` or `taken_down` → `#gone` (`MessagePage`, `"Back to the feed"`). Unknown, `draft`, `waiting`, `sent_back`, `thrown_away`, or closed to the viewer's age → `#missing` (404, `"Search for it"`). No connection → `#offline2`. |

### 3.3 A deleted maker's games stay up

Owner card (2026-12-06 19:29 UTC; `plan.md:90` and `plan.md:506`). `Game.makerUserId` is required and studios arrive in Slice 4, so until then "handed to Ruken" is a custodian account:

- A non-login `User` with the fixed id `ruken-custodian` (`name: "Ruken"`, no phone number, no `Account` row, a `MakerPage` with `listed: false`). The purge job upserts it by id inside its own transaction the first time a maker with a live game is purged; no migration inserts it (Gate 4). From Slice 4 the handoff prefers the game's studio when another Owner remains.
- A purged maker's `live` games move to the custodian with their `GamePull`, `GameClip`, `GamePicture`, `GameUpdate`, `GameAchievement`, `PlayPass`, `PlaySession`, marks, and files untouched, so people keep playing. A change that was waiting on a live game (`pendingPullId`, the held age rating and clips) is cleared, as nobody is left to answer for it.
- `waiting` games are taken off and `draft` and `sent_back` games thrown away (`slug = "x-<publicId>"`), with their files and clips removed, exactly as V1's `takeGamesOff` does. V1 had no pictures table, so this slice adds one step for those same games: their `GamePicture` rows are deleted (the foreign key restricts, and the `Game` row stays as V1 leaves it) and everything under `pictures/<publicId>/` in the bucket is removed, so no picture of a game that is gone stays reachable at `/media/pictures/...`.
- Money owed is paid out first and buyers keep what they bought (the same card); no money moves before Slice 10, so nothing here touches it.

---

## 4. Membership at `$0` (`/join`)

Matches `docs/mockups/player/join.html` (approved 2026-12-06 18:14 UTC, signed off 2026-12-11 04:58 UTC) and `map/join.md`. Joining inside the phone apps is Slice 11.

### 4.1 Routes and flow

- **`/join` (pick a plan, `#join`):** a solid `AppShell` with `TopRow` (Back, Ruken, Language, Sign in when signed out, Gamepad help).
  - `GameWall`: three real clips behind the heading, and no made-up count of games (owner, 2026-12-05 09:12 UTC).
  - `PlanPicker`: **Monthly, `$0` now** (free during the public beta, `$9.99` a month at launch, nothing ever charged without a yes: owner 2026-12-11 20:44 and 23:14 UTC), with **Quarterly** and **Yearly** shown as `"Later, when paid plans start"` (owner, 2026-12-05 09:12 and 09:17 UTC).
  - `WhatYouGet`: play any game, no ads, phone, tablet and computer. Then `"By joining you agree to the Terms and Privacy."`
  - `Continue` first and `Not now` after it; `Not now` goes back to the game's page, or the feed (V1's `backFromPaywall`, adapted: a `next` of `/play/<slug>` or `/g/<slug>` answers `/g/<slug>`, anything else `"/feed"`).
  - Signed out, `Continue` opens `SignInAskCard` (`#join.signedout.signin`) and signing in comes straight back. A member sees `#join.member`. A signed-in non-member goes on to `/join/pay?next=<dest>`.
- **`/join/pay` (pay, `#pay`):** `MembershipSummary` (the plan, `$0`, `"Nothing is charged today"`); Coinflow's checkout inside Ruken's page (owner, 2026-12-05 09:05 UTC) with Apple Pay, Google Pay, **`Pay with crypto`** (no subtitle, owner 09:25 UTC; opens `CryptoCard`: a wallet on this device, or scan a code), and the card form. The main button is `"Join free"`, usable once every field is filled.
  - The shared Payment machine drives it: `#pay.loading`, `.loadfail`, `#pay`, `.bad`, `.filled`, `.typing`, `.paying` (nothing can be tapped; the request carries an id made on the device), `.failed` (Try again or Use another card), `.offbuy`, and the crypto states (`.crypto`, `.cloading`, `.cloadfail`, `.cwait`, `.scan`, `.cfail`).
  - `POST /api/membership/checkout` with that id makes, in one transaction, the `CheckoutIntent` (`completed`, with `returnTo`), the `PremiumMembership` (`state: active`, `plan: monthly`, `isBetaFree: true`, `provider`), and the `MembershipStart`, then answers `/join/done?next=<dest>`. A repeat of the same id changes nothing.
- **`/join/done` (You're in, `#done`):** one main button, `"Play <Game>"` when `next` names that game's page or play address (V1's `gameSlugOfNext`, adapted from V1's `/g/<game>/play` to `/play/<slug>` and `/g/<slug>`), else `"Go to the feed"` (`"/feed"`).
- **Where the two helpers live:** `gameSlugOfNext` and `backFromPaywall` are pure functions over the `next` string in `src/features/membership/next.ts`, exported from the membership barrel. They name the two address shapes themselves and import nothing from `play` or `games`, which sit above `membership` in the layers (section 8). The `/join` routes call them, read the game's name through the games barrel, and hand it to the page.
- **Who is a member:** V1's `premiumAccess` (`access.ts`) with one addition: a row with `isBetaFree` is a member while its `state` is `active`, whatever `currentPeriodEnd` says, because nothing renews a `$0` period. When paid plans start, every member taps to keep their membership (owner card, 2026-12-11 23:14 UTC); that step is a later slice's.

### 4.2 The `PaymentProvider` port

```ts
export interface PaymentProvider {
  kind: "coinflow" | "fake";
  createCheckout(input: {
    userId: string;
    plan: "monthly";
    amountCents: 0;
    idempotencyKey: string;
  }): Promise<{ sessionId: string; clientToken: string; embedUrl?: string }>;
  confirmZeroDollarCheckout(input: {
    sessionId: string;
    method: "card" | "apple_pay" | "google_pay" | "crypto";
    paymentToken?: string;
  }): Promise<
    | { ok: true; customerId: string; subscriptionId: string }
    | { ok: false; reason: "declined" | "wallet_cancelled" | "unavailable" }
  >;
  verifyWebhook(request: Request): Promise<{ ok: true; deliveryId: string; payload: unknown } | { ok: false }>;
}
```

- **`CoinflowAdapter` (`coinflow.ts`):** talks to Coinflow with the settings root passes (`COINFLOW_API_KEY`, `COINFLOW_MERCHANT_ID`, `COINFLOW_ENV`), shows Coinflow's own checkout frame inside `/join/pay`, and checks webhook signatures at `POST /webhooks/coinflow`, keeping each delivery once in `WebhookInbox`. Its calls are written from Coinflow's current documentation against a sandbox the owner opens (Gate 3). Whether Coinflow can take a payment method with nothing charged is confirmed there before the live adapter is switched on (section 13, decision 6). No test calls Coinflow.
- **`FakeCoinflowAdapter` (`fake-coinflow.ts`):** used only outside production (in production missing Coinflow secrets leave Pay on `#pay.loadfail`). It drives `CardForm` and the wallet and crypto buttons in the page with fixed outcomes (a well-formed made-up card number or a wallet tap succeeds; one fixed card ending is declined; the crypto card's cancel is `wallet_cancelled`), so journeys reach every `join.html` state at $0.

---

## 5. Settings, account controls, deletion, and the daily purge

Matches the Settings cards of `docs/mockups/player/profile.html` (`#settings`, `#sname`, `#sphone`, `#scode`, `#spass`, `#sdev`, `#slang`, `#scook`, `#sdel`), `map/profile.md`, and `plan.md:102` and `plan.md:104`. The profile page those cards open over is Slice 7. Until then they open on a solid `AppShell`, and the menu bar's You opens `/settings` (signed out: `SignInAskCard`). `/me` redirects to `/settings`. This is section 13, decision 4.

### 5.1 Routes

| Route | What it shows |
|---|---|
| `/settings` (`#settings`) | The rows this slice builds, each with its value now: Name and address, Phone number, Password, Where you're signed in, Language, Cookies, Sign out, Delete my account; for an under-18, Your feed (section 1.6). The drawn rows of later slices (Membership, Texts we send, What friends see, People, Video quality, Help, About, Terms) are left out; Privacy links to `/privacy`. The load reads both locals: a `viewer` gets the rows; a null `viewer` with a `pendingDeletion` gets `#settings.deleting` (section 5.2); both null (a signed-out visitor, or a wait that has run out) → `303 /sign-in?next=/settings`. |
| `/settings/name` (`#sname`) | Display name and `@handle` with the address check and three free ones (`.taken`, `.badaddr`, `.busy`, `.nosave`, `.snamedone`). |
| `/settings/phone` (`#sphone`, `#scode`) | Password first (`.sppw`), then an open country and the new number, then the code texted to the new number; on success `User.phoneNumber` and `phoneConfirmedAt` change and the **old** number is texted that it changed (owner card, 2026-12-11 01:06 UTC). States `.shortph`, `.usedph`, `.busy`, `.toomany`, `.noconn`, `.phonedone`, and `.shutph` for a closed country. |
| `/settings/password` (`#spass`) | Old and new password (8 or more), or `Forgot your password?` (`.forgot`, the code, `.pwnew`). Signs out every other session and removes every `ComputerKey`; this session stays. |
| `/settings/devices` (`#sdev`) | Where you're signed in: each `Session` as a phone, tablet, or computer with when and roughly where, `"You're here"`, `Sign out` on each, sign out everywhere else (`.devout`, `.devall`). Below them, the CLI's computers (name, last used, rename, remove: V1's `/me/computers`), which the mockup does not draw (section 13, decision 2). |
| `/settings/language` (`#slang`) | The shared `LanguageCard`; writes `rk_lang`. Only English ships, so the list has one language until another words file is added. |
| `/settings/cookies` (`#scook`) | The same two switches, saved to `rk_consent`, and the link to `/cookies`. |
| `/settings/delete` (`#sdel`) | `"Delete your account?"` with the drawn words (the date it goes, what is lost, `"Your games stay up. Ruken looks after them."` for a maker), `Delete my account` (`.busy`, `.nosave`). Staff cannot delete their own account here (V1's rule). |
| `/me/link` | The CLI's sign-in approval (`/me/link?code=XXXX-XXXX`): the computer's name, where the ask came from (`placeWords`), a warning when that differs from here (`placeWarning`), yes or no, and the 20-computer cap, with V1's words. Looking a code up is limited to 5 wrong codes per 10 minutes per address (V1's `WRONG_CODES_PER_ADDRESS`, counted in `lookAtSignIn`), since this page is where a code can be guessed. Not drawn (section 13, decision 2). Signed out → through `/sign-in?next=`. |

Sign out is at once and returns to the feed.

### 5.2 Deleting an account (14 days) and the daily purge

- **Asking (`requestDeletion(userId, keepSessionId)`):** V1's function with one added argument. In one transaction, if no request is open, add the `DeletionRequest` (`purgeAfter` = now + 14 days), set `User.status = "pending_deletion"`, delete every `Session` of the person except `keepSessionId`, and delete all their `ComputerKey` and `ComputerSignIn` rows. `/settings/delete` passes `locals.viewer.sessionId`. A null `keepSessionId` deletes every session, which is V1's behavior and the fallback if the owner picks V1's flow (section 13, decision 4). Asking twice answers the first request's date.
- **Changing your mind:** V1 signs the person out everywhere and any sign-in within the 14 days keeps the account (`restoreOnSignIn`, in better-auth's session-created hook). The approved mockup, which is newer, keeps the person on Settings with a banner (`"Your account goes away on <date>. Until then nothing is lost."`) and `Keep my account` (`#settings.deleting`, `.kept`). Recommended, and built unless the owner says otherwise (section 13, decision 4):
  - **The kept session is not a viewer.** From the request after `requestDeletion`, the hook answers `viewer = null` and `pendingDeletion = { userId, sessionId, purgeAfter }` for that one session (section 1.1). Every route but `/settings` reads only `viewer`, so the person is signed out on the feed, Play, `/join`, the `/settings/*` sub-routes, and every API, exactly like a visitor.
  - **`/settings` during the wait (`#settings.deleting`):** the load reads the row values by `pendingDeletion.userId` and draws the card as the mockup does: the banner with the date from `purgeAfter`, the rows shown but none opening, no Sign out or Delete row, and `Keep my account` as the one main button.
  - **`Keep my account`:** a form action on `/settings` that reads `pendingDeletion`, runs `restoreOnSignIn(userId)` (the request is closed and `status` is `active` again), and shows `.kept`; the next request has a `viewer`. With no `pendingDeletion` the action answers `303 /sign-in?next=/settings`.
  - **Any new sign-in** within the 14 days also runs `restoreOnSignIn`, with the Welcome back toast (section 1.2).
  - **After `purgeAfter`:** `pendingDeletion` is null even before the daily job runs, so `/settings` redirects to sign in, and nothing restores the account.
- **The daily job (`POST /jobs/purge-accounts`):** answers only to `Authorization: Bearer <JOBS_SECRET>`, compared in constant time; a missing, wrong, or unset secret is a 404, as in V1. `cloudflare/worker.ts` gains the one line:
  ```ts
  "17 9 * * *": ["/jobs/purge-accounts"],
  ```
  Each due request is finished on its own, in V1's order: the bucket files first (the page's photo, and the files, clips, and `pictures/<publicId>/` pictures of games that are not staying: `waiting`, `draft`, and `sent_back`), then one transaction that claims the request (`purgedAt`), deletes everything V1's `purgeOne` deletes (`Session`, `Account`, `GitHubInstallation`, `Wishlist`, the person's `GameReport`s, `FeedTaste`, `GoodPickAsked`, `ParentAsk`, `GameMark`, `MakerFollow` and `GameSend` on both sides, `Playtester` and playtest links, `MakerPage`, `Verification`, `PendingSignUp`) plus the new `AgeCheckAttempt` and `PlayerAchievement` rows and the `GamePicture` rows of the games that are not staying, hands over or removes the games (section 3.3), and leaves the tombstone (`status = "deleted"`, `email = "deleted-<id>@deleted.invalid"`, `name = "Deleted"`, and the phone, paper email, image, `adultOn`, country, region, and age-check fields cleared). Rows that other people made on a game that stays (marks, tastes, playtesters) stay with it. One account that fails is left for the next run and the run reports the failure.

---

## 6. `/api/v1` CLI endpoints and contract tests

V1's wire contract (`packages/ruken/commands/account.js`, `src/routes/api/v1/`), so `npx ruken sign-in`, `whoami`, and `sign-out` work unchanged:

| Endpoint | Auth | Contract |
|---|---|---|
| `POST /api/v1/sign-in/start` | none | Body `{ name?: string }`; 10 an hour per address. `200 { code: "XXXX-XXXX", deviceSecret, link: "<origin>/me/link?code=<code>", secondsLeft, wait }`. |
| `POST /api/v1/sign-in/finish` | none | Body `{ code, deviceSecret }`; one ask per code every 5 seconds (V1's `FINISH_PER_CODE`). `202 { waiting: true }`, `429 { problem }` (asked again too soon), `403 { problem }` (No was pressed), `404 { problem }` (old or wrong), or `200 { key, handle, phoneEnding }`. The key is shown once; the row keeps its SHA-256. |
| `GET /api/v1/me` | `Bearer <key>` | An active account and a key used in the last 90 days: `200 { handle, phoneEnding }`, else `401 { problem }`. |
| `DELETE /api/v1/me/key` | `Bearer <key>` | Deletes that `ComputerKey`: `200 { signedOut: true }`. |

The wrong-code limit (5 per 10 minutes per address) belongs to the `/me/link` lookup, not to `finish` (section 5.1). Every problem is `{ "problem": "<plain words>" }` with V1's words. `packages/ruken/` is copied from V1 byte for byte and pinned in `tests/v1-copies.test.ts`. `tests/api/v1-cli.pg.ts` runs the real `sign-in`, `whoami`, and `sign-out` against the app with `RUKEN_URL`, `RUKEN_KEY_FILE`, `RUKEN_POLL_MS`, and `RUKEN_NO_BROWSER` set, and pins each status, key, problem line, the 90-day rule, the hourly `lastUsedAt` update, and the 20-computer cap. The games, GitHub, and page commands get their endpoints in Slice 4.

---

## 7. Database migrations, rollback, and the preview database

### 7.1 Migrations

Three migrations on top of `20261217063000_clip_ladders`. In Unit A the rows for `prisma/schema/accounts.prisma` and `membership.prisma` leave `tests/v1-copies.test.ts` (as `games.prisma` did in Slice 2) and the `.pg.ts` test `migrations match the complete Prisma schema` covers them; `pages.prisma` stays pinned, since a CHECK is not in the Prisma schema.

#### Migration 1: `slice3_accounts_country_age`
- `User`: nullable `countryCode`, `regionCode`, `ageVerifiedAt` (`Timestamptz`), `ageCheckTier`. Hand-written CHECKs: `User_countryCode_check` (`^[A-Z]{2}$`), `User_regionCode_check` (1 to 64 characters), `User_ageCheck_check` (both null, or a time with a tier of `face` or `id`).
- `MakerPage_handle_check` widens from `^[a-z0-9]+(-[a-z0-9]+)*$` to `^[a-z0-9]+([.-][a-z0-9]+)*$`, still 3 to 30 characters: every V1 handle stays valid and `dana.plays` becomes valid.
- New `CountryWaitlist`: `id`, `countryCode`, `phoneNumber`, `createdAt`, `notifiedAt?`, `@@unique([phoneNumber, countryCode])`, `@@index([countryCode])`, CHECKs on the country code and on E.164 (`^\+[0-9]{8,15}$`).
- New enum `AgeCheckStatus` (`pending`, `passed`, `borderline`, `failed`, `banned_face`) and `AgeCheckAttempt`: `id`, `userId` (cascade), `provider` (`didit` or `fake`), `providerSessionId` (unique), `tier`, `status`, `createdAt`, `completedAt?`, `@@index([userId, createdAt])`. No face or ID data.

#### Migration 2: `slice3_game_page_data`
- `Game`: `about String?`, `releasedAt DateTime? @db.Timestamptz`, `controls String[] @default(["gamepad"])`, and `playerModes`, `languages`, `genres`, `moods` as `String[] @default([])`. CHECKs: `Game_about_check` (at most 280 characters) and `Game_controls_check` (gamepad always present; only `gamepad`, `touch`, `keyboard_mouse`).
- New `GamePicture` (deferred from Slice 2): `id`, `gameId` (restrict), `position`, `key` (unique), `contentType`, `bytes`, `width?`, `height?`, `alt`, timestamps, `@@unique([gameId, position])`. CHECKs: position 0 to 9, key `^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$`, bytes above 0.
- New `GameUpdate`: `id`, `gameId` (cascade), `title` (1 to 120), `body` (1 to 2000), `pictureKey?` (the same `pictures/<publicId>/` key shape as `GamePicture.key`, so one prefix serves and clears a game's pictures), `publishedAt`, timestamps, `@@index([gameId, publishedAt])`.
- New `GameAchievement`: `id`, `gameId` (cascade), `code`, `title`, `description`, `hidden`, `retired`, `position`, timestamps, `@@unique([gameId, code])`, `@@index([gameId, position])`.
- New `PlayerAchievement`: `id`, `achievementId` (cascade), `userId` (cascade), `earnedAt`, `@@unique([achievementId, userId])`, `@@index([userId])`.

#### Migration 3: `slice3_coinflow_membership`
- `BillingCustomer`: `stripeCustomerId` nullable; add `provider String @default("stripe")`, `providerCustomerId String? @unique`.
- `PremiumMembership`: `stripeSubscriptionId` nullable; add `provider`, `providerSubscriptionId String? @unique`, `isBetaFree Boolean @default(false)`.
- `CheckoutIntent`: `stripeCheckoutSessionId` nullable; add `provider`, `providerSessionId String? @unique`.
- `WebhookInbox`: add `provider`.
- `MembershipStart`: `stripeSubscriptionId` nullable (a `DROP NOT NULL`, which the append-only trigger does not see); add `provider`, `providerSubscriptionId String?`.
- CHECKs: `provider IN ('stripe', 'coinflow', 'fake')` on each, and one of the Stripe id or the provider id present.
- `PremiumPlan` is not changed: Quarterly is only a greyed-out row in this slice, and an enum value cannot be rolled back.

#### Rollback
Each migration's rollback SQL sits beside its test and is run forward → back → forward in a `.pg.ts` test, as Slice 2's `clip_ladders` rollback is in `tests/features/feed/repository.pg.ts`. It drops the new tables, columns, and checks, restores the old handle check, and restores the NOT NULLs. The last two can only be rolled back while no dotted handle and no Coinflow or fake membership row exists; past that point the undo is Neon's point-in-time restore (`docs/superpowers/rollback.md`).

### 7.2 Preview accounts and `seed-preview.ts` (`plan.md:255` resolved)

`plan.md:255`: every PR shares the Neon `preview` branch, and the seed refuses a database holding a non-test account, so sign-ups on previews would block it. **Decision:** keep the one shared branch (no new spend) and make every preview account synthetic, with a stricter guard:

1. **Preview sign-ups are synthetic.** Outside production, better-auth writes `<uuid>@preview.ruken.invalid`, and sign-up and phone change accept only made-up numbers (`isMadeUpNumber`) and send through the fake texter. No real person's number and no live text reaches a preview (`AGENTS.md`).
2. **The guard fails closed.** `seed-preview.ts` throws `RealAccountsFound` when any `User.email` does not end in `@test.ruken.invalid`, `@preview.ruken.invalid`, or `@deleted.invalid`, or when any phone number is not made-up. Production holds `@phone.ruken.invalid` accounts and real numbers, so it is always refused. The custodian (section 3.3) is seeded with a test address, so the purge job finds it by id on a preview.
3. **Hygiene.** Preview accounts made in the last 7 days are left alone, so a review in progress keeps its accounts. Older ones are finished with the app's own purge (a tombstone, never a row delete: `MembershipStart` is append-only and the play rows restrict), so the branch never fills up.
   - **Which unit lands what.** The purge lives in `src/features/accounts/deletion.ts`, which Unit B writes, so the script cannot call it in Unit A. Unit A lands points 1, 2, and 4 in `scripts/seed-preview.ts`: the fail-closed guard (`@test.ruken.invalid`, `@preview.ruken.invalid`, `@deleted.invalid`, made-up numbers only) and the new seeded rows and files. Until Unit B, `@preview.ruken.invalid` accounts are accepted by the guard and left as they are, which is safe because no route makes one before Unit B either. Unit B adds the 7-day step to the script, calling the accounts barrel's purge for each `@preview.ruken.invalid` account older than 7 days, with its `.pg.ts` test. The same split holds for the made-up-number rule: `isMadeUpNumber` arrives with `src/lib/server/text.ts` in Unit B, so Unit A's guard holds V1's pattern (`^\+1\d{3}55501\d\d$`) as its own constant, and Unit B replaces that constant with the import so one definition is left.
4. **Seed additions.** Made-up phone numbers (`+13125550101` to `+13125550105`), one fixture password hashed with scrypt, `adultOn`, `countryCode: "US"`, and a `MakerPage` each for:
   - `seed-member-one`: adult, `$0` beta member, age-checked (plays everything, the 18+ `seed-game-night` included).
   - `seed-member-two`: adult, not a member, not age-checked (exercises `/join` and the 18+ check).
   - `seed-member-three`: 15 years old, `$0` beta member, no parent's yes (exercises `#parent` and the 16+ and 18+ rules).
   - `seed-maker-pixel`, `seed-maker-moss`: makers; and `ruken-custodian`.

   Every seeded game gets its page data (`about`, `releasedAt`, `controls`, `playerModes`, `languages`, `genres`, `moods`), three sample pictures, two `GameUpdate` posts, three `GameAchievement` rows, and a tiny playable canvas game (`files/<publicId>/<pullId>/index.html`, keyboard and gamepad, answering the bridge's messages) uploaded to the preview bucket and the local test bucket. The seed stays idempotent.

---

## 8. Feature architecture, `root.ts`, layers, and words

```
src/lib/server/
  root.ts                         + texter, mailer, placeOf, and plain settings for auth, ageCheck, payments, play, jobs, parentAsks
  text.ts                         Texter port, Twilio adapter, fake adapter (V1)
  mail.ts                         Mailer port, Resend adapter, sink adapter (V1)
  rate-limit.ts, job-secret.ts    (V1)
src/lib/ui/                       CookiesNotice focus fix and Language button, MediaViewer focus and arrow fix, MediaStrip at 360, an AppShell slot for Frame (PR 80 and PR 86 follow-ups)
src/lib/words/en.ts               + accounts, country, ageCheck, parent, playCard, loading, gamePage, join, settings, computers
src/features/shell/
  Frame.svelte                    + the first-visit notice, OpeningScreen, LanguageCard, the Welcome back toast, You → /settings
  OpeningScreen.svelte
src/features/accounts/
  auth.ts, cookies.ts, phone.ts, countries.ts, age.ts, age-check.ts, didit.ts, fake-age-check.ts,
  pending-sign-up.ts, sign-up-account.ts, sign-in-guard.ts, auth-limits-plugin.ts, sign-in-pause-plugin.ts,
  changed-hands.ts, deletion.ts, computer-keys.ts, handle.ts, parent-asks.ts, safe-next.ts,
  ports.ts, repository.ts, accounts.ts (server barrel), accounts.browser.ts
  GettingInSheets.svelte, ParentAnswerPage.svelte, SettingsScreen.svelte, DevicesCard.svelte, LinkComputerPage.svelte
src/features/membership/
  plans.ts, access.ts, next.ts, checkout.ts, coinflow.ts, fake-coinflow.ts, webhook.ts,
  ports.ts, repository.ts, membership.ts, membership.browser.ts
  JoinPage.svelte, PayPage.svelte, DonePage.svelte, CryptoCard.svelte
src/features/games/
  ladders.ts (exists), pictures.ts, game-page.ts, reports.ts,
  ports.ts, repository.ts, games.ts, games.browser.ts
  GamePageScreen.svelte, GameTop.svelte, GoodToKnow.svelte, UpdatesList.svelte, AchievementsList.svelte, GrownUpGate.svelte
src/features/play/
  gate.ts, pass.ts, passes.ts, frame.ts, may-play.ts, sessions.ts, attention.ts, time.ts, menu-tab.ts, bridge.ts,
  ports.ts, repository.ts, play.ts, play.browser.ts
  PlayScreen.svelte, GameFrame.svelte, EdgeTab.svelte, PlayCard.svelte, GameLoadingCard.svelte
cloudflare/
  worker.ts                       "17 9 * * *": ["/jobs/purge-accounts"]
  games/worker.ts, wrangler.jsonc, preview.wrangler.jsonc
src/routes/
  api/auth/[...path]/+server.ts
  api/v1/{sign-in/start,sign-in/finish,me,me/key}/+server.ts
  api/accounts/{country-waitlist,parent-ask,age-check/start,age-check/fake}/+server.ts
  api/membership/checkout/+server.ts
  api/games/[slug]/report/+server.ts
  api/play/{beat,load-failed}/+server.ts
  api/test-sink/texts/+server.ts  (404 in production)
  webhooks/{didit,coinflow}/+server.ts
  jobs/purge-accounts/+server.ts
  sign-in, sign-up, forgot-password, sign-out
  parent/[token], join, join/pay, join/done
  g/[slug], g/[slug]/updates, g/[slug]/achievements, play/[slug]
  me (redirect), me/link, settings, settings/{name,phone,password,devices,language,cookies,delete}
  media/pictures/...              (through the existing media/[...key] route)
packages/ruken/                   the V1 CLI, byte for byte
```

### Architecture rules (`tests/architecture.test.ts`)

- **Layers.** `LAYERS` today ends `src/lib/server` → `src/features/shell` → `src/features/games` → `src/features/feed` → `src/features/pages` → `src/routes`. This slice inserts three: `shell` → **`accounts`** → **`membership`** → `games` → **`play`** → `feed` → `pages` → `routes`. A lower feature never imports a higher one; routes pass a viewer or a game between them. So `membership` imports nothing from `games` or `play`: its `next.ts` reads the `/play/<slug>` and `/g/<slug>` addresses as plain strings (section 4.1).
- **One entry per unit.** The layer test lists the files of every `LAYERS` entry, and a directory that does not exist yet fails it with `ENOENT`. Each unit therefore adds its own entry, at its place in the order above, in the PR that creates the directory: Unit B adds `src/features/accounts`, Unit C adds `src/features/play`, and Unit G adds `src/features/membership`. No unit names a directory another unit has yet to create.
- **Prisma.** Only `src/features/<slice>/repository.ts` (not in `shell` or `pages`) imports the generated client or `src/lib/server/db.ts`. better-auth's Prisma adapter is built in `src/features/accounts/repository.ts` and handed to `auth.ts`.
- **Root.** `src/lib/server/root.ts` imports no feature and stays the only file that reads the platform or names a binding.
- **Barrels.** The existing feed barrel rule is widened to `accounts`, `membership`, `games`, and `play`: outside a feature, only `<slice>.ts` or `<slice>.browser.ts` is imported, and every browser barrel is graph-checked to reach no server file, repository, or Prisma. Both checks run over a list of features that grows as `LAYERS` does, since the browser-barrel walk opens `<slice>.browser.ts` and fails on a missing file: Unit B turns the two feed-only tests into that list and enters `accounts` and `games` (adding `games.ts` and `games.browser.ts` beside the existing `ladders.ts`, and moving its importers onto them), Unit C enters `play`, and Unit G enters `membership`. The games-Worker rule below lands with Unit C.
- **The games Worker.** `cloudflare/games/worker.ts` imports only `src/features/play/{gate,pass}.ts` and `src/lib/files/`, as the encoder rule does for its own files. `gate.ts` and `pass.ts` name no binding; the Worker file passes its bucket in.

### State attributes (`data-state`)

Every screen, form, card, and moving part writes its state; no journey sleeps or waits on a clock.

- `CookiesNotice`: `choices | keep | saving | failed` (`data-consent-notice="open|closed"` on the frame).
- `OpeningScreen`: `opening | failed`.
- Getting-in cards: the Form and Code machines' states, one per drawn hash (`blank`, `typing`, `sending`, `wrong`, `locked`, `taken`, `too-young`, `country-closed`, `told`, `noconn`, `checking`, `old`, `many`, `resent`).
- `GamePageScreen`: `loading | ready | gone | missing | adult-gate | offline` (`data-moving` on the growing clip).
- Join and Pay: `pick | signed-out | member | loading | loadfail | blank | bad | filled | paying | failed | offbuy | crypto | done`.
- `PlayScreen`: `getting-ready | playing | paused | failed | failed-again | told-maker` (`EdgeTab`: `data-edge`, `data-dragging`).
- Settings cards: `rest | saving | saved | failed | code | deleting`.

---

## 9. Acceptance criteria

Each is proven by automated tests unless it says "the owner":

1. **Auth and V1 compatibility:** a V1 password hash and a new 8-character password both sign in with phone and password; `__Host-rk_session` on https and `rk_session` on localhost; a call from outside to `/api/auth/phone-number/verify` is a 404; 10 wrong passwords pause the number for an hour in `SignInGuard`; a reset by text revokes every session and `ComputerKey` and lifts the pause.
2. **Sign-up, age, and the return:** an under-13 birth date (America/Chicago, Feb 29 → Mar 1) shows `#young` and writes no row and sends no text; a 13-or-older sign-up runs code → name (three free addresses on a clash) → About you (only `adultOn` kept; no second field where a country has none) → `#parent` for under-18s only → straight back to the remembered Play, feed, or Join destination, after a full page load too.
3. **Country allowlist:** the one `countries.ts` table drives sign-up, phone change, and About you; a closed country shows `#nocountry`, sends no text, and `"Tell me when"` stores one `CountryWaitlist` row however often it is tapped.
4. **The 18+ check:** signed-out and under-18 viewers get a 404 with no stub on an 18+ game, and 13-to-15-year-olds on a 16+ game; an unchecked adult gets the grown-ups card and each `AgeVerifier` outcome (face pass, borderline then ID pass, failed, banned face) ends as specified with no face or ID stored; a checked adult plays without being asked again.
5. **Cookies:** a first visit, or V1's `v1.*` cookie, opens the notice with both switches off and the Language button; sign-in works with both off; Save writes `v2.<day>.<e><a>` and gates PostHog, Sentry, and the feed's `consented`; the focus stays in the notice across `"What always stays"`.
6. **The games Worker and play:** the gate serves files only under a valid pass, refuses an old or wrong-game pass and `service-worker: script` with 403, sends the exact headers of section 2.1, and reads and sets no cookie; the frame has V1's exact `sandbox` and `allow` on a different origin from the app; `PlayPass`, `PlaySession`, and `PlayBeat` rows are written as V1 wrote them.
7. **Play and the loading screens:** the clip grows into the game (not under reduced motion); the tab drags along an edge and snaps to a side; a tap or the gamepad's Menu button opens the `PlayCard` with `Keep playing`, `Back to game page`, `Start over`, and `Report a problem` (one `GameReport` row), sound, and full screen; losing the connection keeps the game; `OpeningScreen` and `GameLoadingCard` cover loading, a failure, and a second failure with `"Tell the maker about it"`.
8. **The game page:** it opens from the `PlayCard`, from a clip in `/feed` (and the game's name by keyboard and the gamepad's top button), and over `/g/<slug>` with the shared clip behind it; it shows about, what's new, the release date in CST, the facts, genres and moods, the gallery with every thumbnail marked picture or video, the fixed `MediaViewer`, the achievements tile (`"New"` under about 50 players), more from the maker, and `Ruken` for a handed-over game.
9. **Membership at `$0`:** a signed-in non-member's Play lands on `/join` → `/join/pay` (card, Apple Pay, Google Pay, crypto against the fake; Quarterly and Yearly greyed) → `/join/done` → `"Play <Game>"` opens the game; a repeated checkout id makes no second membership; a beta-free member is still a member past `currentPeriodEnd`.
10. **Settings and deletion:** name and `@handle`; phone change (password, code to the new number, a text to the old); password change (other sessions and computers gone); sessions and computers listed, renamed, and removed; language and cookies; Delete my account (the 14-day wait; the kept session is `viewer = null` on every route and reaches only `/settings` through `pendingDeletion`; every other session and every computer key gone; `Keep my account` or a sign-in keeping it with Welcome back; a signed-out visitor and a run-out wait both redirected to sign in; staff refused) and the daily `POST /jobs/purge-accounts` leaving a tombstone, handing live games to `ruken-custodian`, and removing the rest as V1 did, with the removed games' `GamePicture` rows and `pictures/<publicId>/` files gone too.
11. **The `/api/v1` contract:** the real `packages/ruken` CLI runs `sign-in` (approved on `/me/link`), `whoami`, and `sign-out` against the app with every V1 assertion passing.
12. **Parent's yes and the learned feed:** a teen asks → the texted `/parent/[token]` → Yes (the feed may learn when `FEED_PUBLIC` allows), No, or the link opened again and `"Change to no"` (the yes revoked and `FeedTaste`, `GoodPickAsked`, and `feedResetAt` reset).
13. **Migrations, seed, and the preview policy:** the three migrations apply, roll back, and reapply on CI Postgres; the schema matches the migrations; the seed runs twice the same, keeps recent `@preview.ruken.invalid` accounts, purges those over 7 days old, and refuses any database with a `@phone.ruken.invalid` or other real account.
14. **Layouts, access, edges, and budgets:** all four layouts (`820x1180`, `360x640`, `844x390`, `1440x900`) on Chromium and macOS WebKit with no overlap or overflow; keyboard and gamepad reach every control, with the ring only for them; leaving mid-request, a slow or failed network, `360x640`, and WebKit are each covered; `/feed`'s first-load script stays under 150 KB compressed; the architecture and words checks pass; `docs/superpowers/features.md` matches the journeys.
15. **The owner's walk and gates:** the owner walks the PR previews and the slice-end preview, looks at the screens of Gate 5, and gives each yes of Gates 1 to 4 before the step it covers.

---

## 10. Plan: ordered PR-sized units

Nine units, each one branch and one PR with a playable preview link, written by **Astra**, reviewed independently by **Neon** against `REVIEW.md`, with UI units also reviewed at real device sizes against the mockups by **Opus**, and merged with a merge commit after the owner's allow-or-skip on the deploy (Gate 4). Units of this slice run in parallel only where the graph allows (owner, 2026-12-12 14:01 UTC).

```mermaid
flowchart LR
  A[Unit A: Migrations, seed, better-auth] --> B[Unit B: Accounts, auth, CLI API, purge]
  A --> C[Unit C: Games Worker & play backend]
  B --> D[Unit D: Consent, loading, parent's yes]
  B --> F[Unit F: Bento game page & media]
  C --> F
  D --> E[Unit E: Getting-in sheets & the return]
  E --> G[Unit G: /join at $0 & Coinflow port]
  E --> I[Unit I: Settings, /me/link, deletion]
  F --> H[Unit H: Play screen, EdgeTab, PlayCard]
  G --> H
```

| # | Unit | Waits on | Owns | Proves |
|---|---|---|---|---|
| **A** | Migrations, the `better-auth` pin, and the preview seed | this spec, Gate 1, Gate 4 before merge | `package.json`, the three migrations and their rollbacks, `prisma/schema/{accounts,games,membership}.prisma`, `tests/v1-copies.test.ts`, `scripts/seed-preview.ts` (the fail-closed guard of section 7.2, the sample game, page data, pictures, test accounts; not the 7-day purge, which is Unit B's), the `.pg.ts` migration, rollback, and seed tests | 13 (all but the 7-day purge) |
| **B** | Accounts backend, the Didit port, `/api/v1`, the purge | A | `src/lib/server/{root,text,mail,rate-limit,job-secret}.ts`, `src/features/accounts/*` (no screens), `src/hooks.server.ts`, `src/routes/api/{auth,v1,accounts,test-sink}`, `src/routes/webhooks/didit`, `src/routes/jobs/purge-accounts`, the `cloudflare/worker.ts` job line, `packages/ruken` and its contract tests, the 7-day `@preview.ruken.invalid` purge step and the `isMadeUpNumber` import in `scripts/seed-preview.ts` with their test, `src/features/games/{games,games.browser}.ts`, and in `tests/architecture.test.ts` the `accounts` entry in `LAYERS` and the barrel and browser-barrel checks widened to `accounts` and `games` | 1, 3 and 4 (backend), 10 (purge), 11, 13 (the 7-day purge) |
| **C** | The games Worker and play backend | A *(beside B)*; Gate 2 for its workflow and Worker part | `cloudflare/games/*`, `src/features/play/*.ts`, `src/routes/api/play/*`, the journeys' local games gate, and in `tests/architecture.test.ts` the `play` entry in `LAYERS`, `play` in the barrel and browser-barrel checks, and the games-Worker rule | 6 |
| **D** | The cookie notice, `OpeningScreen`, and parent's yes with the feed wiring | B | the `CookiesNotice` fix and Language button, `OpeningScreen`, the `Frame.svelte` wiring, `/parent/[token]`, `askingOf` and `ageBand` in `/feed`, `/api/feed`, `/g/[slug]`, and `/search` (with `src/features/feed/search.ts`), `tests/features/shell/consent-routes.test.ts`, the `tests/support/phone.ts` saved-consent default that keeps the Slice 1 and 2 journeys green under the notice, journeys | 5, 7 (opening), 12 |
| **F** | The game page, its gallery, and the handoff | B, C *(beside D)*; Gate 5 for the 18+ card | `src/features/games/*`, `/media/pictures/*`, the `MediaStrip` and `MediaViewer` follow-ups, `/g/[slug]` and its inner pages, the feed's clip tap, `GrownUpGate`, stories and journeys | 4 (screens), 8 |
| **E** | The Getting-in sheets and the return | D | `GettingInSheets` (`#signin`, `#signup`, `#code`, `#name`, `#about`, `#young`, `#nocountry`, `#forgot`, `#newpw`, `#parent`, `#parentsent`), `/sign-in`, `/sign-up`, `/forgot-password`, `/sign-out`, the `rememberPress` and `next` wiring, the Slice 2 journeys that expected the coming-soon pages, stories and journeys | 2, 3 (screens) |
| **G** | Membership at `$0` | E *(beside I)* | `src/features/membership/*` (`next.ts` with `gameSlugOfNext` and `backFromPaywall` included), `/join`, `/join/pay`, `/join/done`, `/api/membership/checkout`, `/webhooks/coinflow`, the `membership` entry in `LAYERS` and in the barrel and browser-barrel checks, stories and journeys | 9 |
| **I** | Settings, `/me/link`, deletion | E *(beside G)*; Gate 5 for the computers rows and `/me/link` | `/settings/*`, `/me`, `/me/link`, the menu bar's You, `SettingsScreen`, `DevicesCard`, `LinkComputerPage`, stories and journeys | 10 (screens), 11 (`/me/link`) |
| **H** | The play screen | C, F, G | `/play/[slug]`, `PlayScreen`, `GameFrame`, `EdgeTab`, `PlayCard`, `GameLoadingCard`, the signed-out → sign in → Join → Play journey, playing with no connection, Start over, Report a problem, the last `features.md` sync | 7, 14 |

### Review focus

- **Neon (code, security, tests):**
  - **A:** the rollback keeps every V1 row; the handle check keeps V1's hyphens; the seed refuses `@phone.ruken.invalid` and any real number, and imports nothing that Unit B has yet to write.
  - **B:** only the three public auth paths answer from outside; no number, code, or biometric in a log; the purge hands live games over without touching play history and leaves no `GamePicture` row or `pictures/` file of a removed game; a `pending_deletion` session is never a `viewer`; `/api/v1` answers as V1 did; `tests/architecture.test.ts` names no directory that does not exist yet.
  - **C:** the gate sets no cookie, refuses `service-worker: script`, checks the pass in constant time, sends `frame-ancestors` and `connect-src`, and never serves a key outside `files/<game>/<pull>/`.
  - **D:** the ranker is told a viewer's id only with the analytics yes and, for a teen, a parent's yes; nothing optional starts before a saved yes; search drops 16+ games for a 13-to-15-year-old.
  - **E, G, I:** `safeNext` allows no open redirect; a phone change needs the password, the code, and the old-number text; a reset revokes every session and key; a repeated checkout id makes one membership; `membership` imports nothing from `games` or `play`; only `/settings` and `Keep my account` read `pendingDeletion`.
  - **F, H:** 18+ games are a 404 to the signed-out and under-18; the bridge trusts only the frame's own origin; no Prisma outside a repository; the first-load budget holds.
- **Opus (against the approved mockups, Chromium and WebKit, four layouts):**
  - **D, E:** the notice, the opening screen, and every `sheets.html` card (no overlap, squircle corners, solid blue main buttons on solid panels, the gamepad ring).
  - **F:** `game.html`'s bento grid, picture and video marks, `MediaViewer`, the grown-ups card, `#gone` and `#missing`.
  - **G:** `join.html` (`#join`, `#pay`, `#done`, the crypto card, the greyed plans).
  - **H:** `play.html` and `loading.html#game` (the 560-wide tablet card, the `"Game paused"` bar, the see-through tab, no shadow on icons or words).
  - **I:** `profile.html`'s Settings cards.

---

## 11. Verification matrix and feature map

| What | Where | How |
|---|---|---|
| Lint, types, words, tokens | every unit | `pnpm lint`, `pnpm check`, `git diff --check` |
| Pure rules with fakes: `age.ts`, `phone.ts`, `countries.ts`, `safe-next.ts`, `pass.ts`, `gate.ts`, `may-play.ts`, `attention.ts`, `menu-tab.ts`, `bridge.ts`, `didit.ts`, `coinflow.ts`, `access.ts`, `parent-asks.ts`, `computer-keys.ts` | Bun | `bun test` (injected clock and seed, no network) |
| Layers, barrels, the games Worker rule, V1 pins, the feature map | Bun | `bun test` |
| Migrations forward, back, and forward; CHECKs; schema parity; better-auth with V1 hashes; deletion, purge, and handoff; the seed and its guard; the real CLI | Postgres | `pnpm test:pg` |
| Changed and new blocks (`PhoneField`, `CookiesNotice`, `MediaViewer`, `MediaStrip`, `EdgeTab`, `PlayCard`, `GameLoadingCard`, `OpeningScreen`, `GrownUpGate`) | Storybook, Chromium and WebKit | `pnpm stories`, four layouts and the gamepad suite |
| The journeys below | Chromium (Linux) and WebKit (macOS), four layouts | `pnpm journeys`: the built app on `wrangler dev` (`localhost:4173`), the local games gate on its own port, local Postgres, the seeded local bucket; state waits within `WAIT_BUDGET_MS`; the four edge cases |
| Build and size | every unit | `pnpm build`; `/feed` first-load script under 150 KB compressed |
| Preview | every PR | the PR's preview link walked at real sizes on Chromium and macOS WebKit |

### Journeys for `docs/superpowers/features.md`

Each line is added in the PR that adds its test (the feature-map test fails on a line with no test). The Slice 1 line saying the Language card comes in Slice 3, and the Slice 2 journeys that expect the coming-soon sign-in pages, are updated in Units D and E.

Under **Accounts and getting in (slice 3)**:
- First-visit cookies notice saves choices, switches language, and gates telemetry: `tests/journeys/consent-notice.pw.ts` › `the first-visit cookie notice saves choices, preserves focus across What always stays, and gates telemetry`
- Sign up with phone, password, birthday, code, name, and about you: `tests/journeys/accounts-signup.pw.ts` › `an adult visitor signs up with code, name, handle suggestions, and country then returns to their destination`
- Under-13 sign-up is refused without saving anything: `tests/journeys/accounts-signup.pw.ts` › `an under-13 birth date shows the age refusal and stores nothing`
- A closed country shows Tell me when: `tests/journeys/accounts-signup.pw.ts` › `a closed country shows Tell me when and records the waitlist request without texting`
- Sign in, the wrong-password pause, and password reset by text: `tests/journeys/accounts-signin.pw.ts` › `sign in works for existing accounts, pauses after ten wrong tries, and password reset by text signs back in`
- A teen asks a parent by texted link and the parent says yes or turns it off: `tests/journeys/parent-yes.pw.ts` › `a teen texts a parent link, the parent says yes to unlock the learned feed, and Change to no turns it off`

Under **The game page and the 18+ check (slice 3)**:
- Tapping a feed clip and opening `/g/<slug>` shows the game page over the clip: `tests/journeys/game-page.pw.ts` › `tapping a clip opens the bento game page with about, facts, updates, achievements, and media marks`
- The gallery marks pictures and videos and opens the viewer with keyboard and gamepad: `tests/journeys/game-page.pw.ts` › `media thumbnails mark screenshots and videos and the viewer navigates with keyboard and gamepad`
- 18+ games stay hidden from signed-out and under-18 viewers and ask an adult once: `tests/journeys/age-check.pw.ts` › `18+ games return 404 to signed-out and teen viewers and run the age check once for adults`

Under **Membership and play (slice 3)**:
- Signed-out Play asks to sign in, a non-member joins for $0, and the game opens: `tests/journeys/join-and-play.pw.ts` › `tapping Play signed out signs in, joins for $0 through checkout, and launches the game`
- A game plays in a cross-origin sandboxed frame with the R tab, the Play card, Start over, and Report a problem: `tests/journeys/play.pw.ts` › `a game loads in a cross-origin sandboxed iframe with draggable R tab, Play card, restart, and problem report`
- The loading screens recover from slow, failed, and offline states: `tests/journeys/play-edges.pw.ts` › `game loading handles failure, retry, Tell the maker, and offline play without losing the game`

Under **Settings, deletion, and the CLI (slice 3)**:
- Settings changes name, `@handle`, phone, password, language, and cookies: `tests/journeys/settings.pw.ts` › `Settings updates name, handle, phone with old-number notice, password, language, and cookies`
- Sessions and CLI computers: `tests/journeys/devices-and-cli.pw.ts` › `Where you're signed in manages browser sessions and CLI computers approved through /me/link`
- Delete my account, keeping it, and the purge: `tests/journeys/account-deletion.pw.ts` › `Delete my account starts the 14-day wait, a sign-in keeps the account, and the purge hands live games to Ruken`

---

## 12. Plan coverage

The 16 items under "Slice 3: Accounts and play" (`plan.md` lines 90–105), in order:

| Plan item | Section | Criterion |
|---|---|---|
| As V1: the code screen, "What should friends call you?", About you; change name, phone, password; a deleted maker's games stay up; thumbnails marked picture or video | 1.2, 5.1, 3.3, 3.2 | 2, 10, 8 |
| Sign up and sign in with phone and password; birth date; under-13s refused | 1.1, 1.2 | 1, 2 |
| One country list; "Tell me when" | 1.3 | 3 |
| The 18+ check on Didit | 1.4 | 4 |
| Cookie notice and gating | 1.5 | 5 |
| Play: the growing clip, the sandboxed frame, the R tab, the Play card | 2.1, 2.2 | 6, 7 |
| The bento game page, opened from the Play card and the feed clip; achievements tile | 3.1, 3.2 | 8 |
| Game page data V1's database lacks | 7.1 (migration 2), 7.2 | 8, 13 |
| Loading screens | 2.3 | 7 |
| Membership at $0 through Coinflow inside our page | 4 | 9 |
| Play asks a signed-out person to sign in, then goes on | 1.2 (7), 2.2 | 2, 9 |
| Password reset by text | 1.2 (6) | 1 |
| You page: the account part (name, phone, password, computers, sign out) | 5.1 | 10 |
| `/api/v1` sign-in and me, with CLI contract tests | 6 | 11 |
| Delete my account, the 14-day wait, the daily purge | 5.2 | 10 |
| Parent's yes by texted link | 1.6 | 12 |

---

## 13. Open owner decisions

None blocks the buildable work. Each has a recommended choice that is taken if the owner does not answer (2026-12-17 05:42 UTC), except the five gates above, which always wait for an explicit yes.

1. **The 18+ check's screens (Gate 5).** `game.html#adult` draws a self-answer button that the later age-check cards replaced, and no mockup draws the Didit start, waiting, passed, or couldn't-confirm states. Recommended: the drawn card with its main button changed to the drawn `"Start with Didit"` pattern from `studio.html`, plus plain result states; the owner looks before Unit F merges.
2. **The CLI's computers and `/me/link` (Gate 5).** `profile.html#sdev` draws browser sessions only, and `/me/link` is not drawn (`plan.md` marks computers "Part"). Recommended: computers as further rows on the same card with V1's rename and remove, and `/me/link` on the standard `Card` with V1's words; the owner looks before Unit I merges.
3. **18+ games in the feed and search for adults.** Recommended: unchanged from Slice 2 (no 18+ game in either, for anyone); an adult reaches one by its link. Showing them to signed-in adults is a later, separate change.
4. **Settings before the profile page, and Delete's two flows.** (a) Recommended: You opens `/settings` on a solid page, with a Your feed row for under-18s, until Slice 7 puts the profile page behind it. (b) V1 signs the person out everywhere on Delete; the newer mockup keeps them on Settings with `Keep my account`. Recommended: the mockup's flow as written in section 5.2 (`requestDeletion` keeps the one session, which is never a `viewer` and reaches only `/settings` through `pendingDeletion`). If the owner picks V1's flow, `requestDeletion` is called with no session to keep and `pendingDeletion` is never set.
5. **The open countries.** Recommended: start with `US` and `CA`; the owner confirms the wider list read from Coinflow's and Twilio Verify's coverage pages before it is switched on.
6. **Coinflow at `$0`.** The drawn Pay step takes a payment method while charging nothing. Whether Coinflow supports that, and its cost, is checked in a sandbox the owner opens (Gate 3). Recommended: until that check is done, Pay on production stays on its drawn didn't-load state (`#pay.loadfail`), so nobody joins or plays there yet, while previews run the whole flow on the fake. The owner's other choice is `$0` joining with no payment method taken.
7. **Sound and pause for games without the Ruken kit.** A page cannot mute or pause another origin's frame. Recommended: Sound shows only once a game has said `ruken:ready`; the kit and its guides are Slice 4.
8. **Motion library.** The owner asked for anime.js micro-animations (2026-12-05 00:05 UTC) and the component library spec lists it, but it is not installed and Slices 1 and 2 shipped on CSS with the tokens' named moves. Recommended: the same here; installing anime.js is one more yes under Gate 1.
9. **Controls for later slices, now that people can sign in.** Slice 2 answered them with the sign-in card. Recommended: a signed-in person's tap on a later-slice control (Like, Save, Repost, Follow, Wishlist, feed Settings) is left out or shows one short "coming soon" toast, with words the owner approves; the loading screen's inbox promise is left off until Slice 5.
10. **Privacy page words.** Didit, Coinflow, and the waitlist's phone number are new things Ruken shares or keeps. Recommended: one line each on the current `/privacy` page, taken from the approved `site.html` words, approved by the owner before production takes its first live check, payment, or waitlist number.
