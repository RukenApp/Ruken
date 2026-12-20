# Slice 6: ruken.io switch — design and plan

Roadmap "Slice 6: ruken.io switch" in `docs/superpowers/plan.md` at `main` `5384775`, read again at `2ba2c52` where the file is unchanged (section 1, lines 137–142: the heading and its five checklist items) and its queue row (line 223, "Slice 6: ruken.io switch (legal pages, ruken.io switch, RukenApp archived)", lane 3, waits on slice 5 merged and 20 green runs on main). At `fc5d672` the same lines were 135–140 and 221; two lines were added above them since. This one document is the brief: outcome, governance gates, facts, boundaries, page-by-page contracts, the cutover and rollback runbook, architecture, security invariants, acceptance criteria, ordered PR units, verification matrix, plan coverage with scope rulings (section 14), and the recommended defaults and open owner decisions (section 15).

The slice has two halves that must not be confused. The first is ordinary work: pages, tests, stories, journeys, a stability audit, and runbook documents, all reversible and all buildable now. The second is a short list of actions on live systems that no builder takes without the owner's explicit yes: live secrets and spend (Gate 3), the production re-encode, the hostname switch, and the archive (Gate 4), and the legal words real people will read (Gate 6). Every section below says which half a thing is in.

References for every screen here: **Lyft's home page** (the landing's order, the owner's card of 2026-12-11 21:04 UTC), and for the long reads and Help the approved pictures themselves, which were drawn against V1's pages. Pictures of record (all approved, topic 12 signed off 2026-12-12 03:47 UTC): `docs/mockups/player/site.html` (`#home`, `#home.rateon`, `#terms`, `#privacy`, `#cookiep`, `#help`, `#ans`, `#htopic`), read with its map page `docs/superpowers/map/site.md`. The same file also draws `#chat`, `#decide`, `#texts`, `#apps`, and the store pages; those belong to later slices (section 14.2).

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec, then V1. "As V1" in the roadmap means V1's pages at the pinned commit `fc1b05c37a8d881c2c0ed75fd501446e98122d1b` of `RukenApp/RukenAppV1`: their structure, their words, and their tests' promises, changed only where V2 differs (each change is listed as a V2 delta beside the page). The fresh-start spec's card of 22:04 adds the rule this slice is held to: "About, Terms, Privacy, Cookies and Help are ported as they are, words unchanged, in the new glass styling. About lists only what the first version does."

## Outcome

`ruken.io` answers with the new app, and a stranger who lands there can learn what Ruken is, read what they agree to, find help, and get in:

- **The landing.** `/` shows a signed-out visitor the About page for players and makers, in V1's order as `site.html#home` draws it: hero, players, makers, price, how it works, safety, makers' pay, two closing cards, built in the open, and a foot of links. A signed-in person opening `/` lands on the feed. `/about` shows the same page to anyone.
- **The long reads.** `/terms`, `/privacy`, and `/cookies` carry V1's full text in glass, with each V2 change made and listed, a short version first, a contents list, and a `Last updated` date.
- **Help.** `/help` has a search that filters on the device, four topics, the answers that are true today, V1's three guides for makers, How the feed works, and Why we check games. Nothing on it leads to a feature that is not built.
- **Every page** uses library blocks from `src/lib/ui/`, tokens from `src/lib/ui/tokens.css`, and words from `src/lib/words/`; works on the four layouts in Chromium and macOS WebKit; reaches WCAG 2.2 AA; and has no dead link.
- **One address.** Once the site origin is `https://ruken.io`, a page asked for on the `workers.dev` address goes to the same page on `ruken.io`; search engines get a sitemap and are kept off every other host; V1's old page addresses land somewhere friendly.
- **Steady.** Every journey passes on all four layouts on both engines with no retry, the two flaky-test records are closed by a fix or a deletion, and the last 20 runs of the full suite on `main` are green.
- **A runbook.** `docs/superpowers/cutover.md` holds the pre-flight checklist, the switch, the smoke checks, and the way back, and `scripts/smoke.ts` runs the read-only checks against any origin.
- **After the owner's yes, and only then:** `ruken.io` moves from `ruken-offline` to `ruken`; the CLI's default address works again; the V1 repository is confirmed archived with its open PRs left unmerged.

Not here: the help chat, `Ask Ruken`, `Text HELP`, the texts page, the apps and store pages (Slice 11); How we decide (Slice 8); the inbox and its notices (Slice 5b); answers about cancelling, refunds, and extras (Slice 9); the answer about pay days (Slice 10); the engine guides (Slice 4b); the public launch (Slice 12). Section 14.2 rules on each.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-19 00:44 UTC** (`owner-rules.md` line 384, the standing instruction), in full:

  > "Lets not stop for my approval until the website is back up (we're back where we left off pre-project restart)" Finish Slice 3 and proceed through Slices 4–6 without waiting for routine owner approvals or Gate 5 screen sign-off. Keep independent Neon code reviews and Opus design reviews. Existing safety and approval requirements still apply to credentials, live accounts, spend, production data, production deploys and irreversible actions.

  - **What it changes here:** no unit of the buildable half waits for the owner to look at a screen or to approve a merge. Every unit merges on Neon's independent code review, and every UI unit also on Opus's visual design review at real device sizes (Gate 5).
  - **What it leaves alone:** this slice is where "the website is back up" happens, and the act that makes it so is a production change to a live hostname. The instruction lifts routine waits on the way there. It does not stand in for the yes that Gates 3, 4, and 6 need.
- **2026-12-18 18:14 UTC** (lines 379 and 383): automatic `workers.dev` deploys after green `main` CI are allowed without asking per PR; "Keep `ruken.io` on `ruken-offline` until Slice 6"; the `RukenPrivate` workflow switchover PR and the live production `reencode-clips` run are approved "once run credentials are available".
- **2026-12-17 05:42 UTC** (line 375): when the owner does not answer a question, the recommended choice is taken; explicit owner approval still applies to production data writes and deletes, production secrets, external spend, and irreversible actions.
- `AGENTS.md` adds: ask before adding dependencies, changing workflows or protections, spending money, or changing accounts; "Keep `ruken.io` on `ruken-offline` until slice 6" (line 77).

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to G: the landing, `/about`, `/terms`, `/privacy`, `/cookies`, `/help` and its pages in glass from Bits UI library blocks, `src/lib/ui/tokens.css`, and `src/lib/words/`; consent, search-engine, accessibility, and no-raw-words rules as tests; Storybook stories; Chromium and macOS WebKit journeys on all four layouts; the flake audit and its fixes; the cutover and rollback runbook documents and the read-only smoke script | Reversible. Proceed unit by unit without routine confirmation. None of it touches `ruken.io`: the two tests that forbid a `ruken.io` route stay as they are until Unit H. |
| **Gate 1: dependency** | None is needed. The landing's motion is CSS with `prefers-reduced-motion` honoured (V1 used an animation package that V2 does not have); the help search is a filter over words already on the page; pictures are committed files. | A unit that finds it needs a package stops and asks, naming the exact version. |
| **Gate 2: workflows and the Cloudflare account** | Units A to G change no workflow file and nothing in the Cloudflare account. Unit H changes `deploy.yml` and `uptime.yml` so the health checks also ask `https://ruken.io/health`, and reads the zone's routes and domains. The optional rehearsal of section 9.3 adds and removes one throwaway hostname. | Hard stop. Each is asked for with the cutover's own yes (Gate 4) and done in the same sitting. |
| **Gate 3: vendor accounts, secrets, and spend** | Live Didit, Coinflow, Twilio Verify, Resend, Sentry, and PostHog EU with the secrets the owner sets on `ruken` (names only: `DIDIT_*`, `COINFLOW_*`, `TWILIO_*`, `RESEND_API_KEY`, `MAIL_FROM`, `SENTRY_DSN`, `PUBLIC_POSTHOG_KEY`, the `GITHUB_APP_*` set); the two address secrets `SITE_ORIGIN` and `BETTER_AUTH_URL`, and the games host's `GAMES_ROUTE`, `GAME_ADDRESS_PATTERN`, and `PATH_HOST`; every address a vendor holds for Ruken (webhooks, the GitHub App's callback, the hosts PostHog and Sentry accept); each billed text, check, or encode spent on the pre-flight walk; a longer Neon history window if the owner wants one | Hard stop: the owner's explicit yes for each account, each secret, and each spend. Local, CI, and previews run only the fakes: `$0` and no live credential. No test or script in this slice reads a secret's value. |
| **Gate 4: production data, deploys, and the irreversible** | (a) The live production MP4 re-encode, then the HLS clean-up after a second yes (plan line 87). (b) The `RukenPrivate` workflow switchover and its health-address variable (plan lines 91 and 216). (c) Reading that the last 20 runs of the full suite on `main` are green. (d) Moving `ruken.io` from `ruken-offline` to `ruken`. (e) Publishing `packages/ruken` to npm, if the owner wants it published. (f) Confirming the V1 repository is archived, with PRs #508 and #512 to #517 left unmerged. | Hard stop for (a), (b), (d), and (e): the owner's explicit yes, by name, at the time. (a) and (b) carry the owner's approval of 2026-12-18 "once run credentials are available"; the credentials are the owner's to give. (c) and (f) are read-only checks that anyone may run; a red answer stops the cutover. |
| **Gate 5: screens no approved mockup draws** | `/about` for a signed-in person; the landing with the lines for features not built left out; Help without its `Still stuck?` card; the makers' guides and How the feed works inside the help answer layout; Why we check games; the smaller items in section 15 | Built from library blocks against the nearest approved mockup. Each unit merges on Neon's code review and Opus's visual design review at real device sizes on the PR preview, with no wait for the owner. |
| **Gate 6: the owner's words** | Every word of Terms, Privacy, Cookies, About, and Help that a real person will read as Ruken's promise: the parts V1 left "Waiting for a lawyer" (refunds, liability, governing law, disputes, how to reach Ruken); the draft line; the Privacy lines for what Slices 4 and 5 keep (Slice 4 decision 16, Slice 5 section 15 decision 14); the maker agreement's full text (Slice 4 decision 6); the membership words while Ruken is free | Hard stop before the switch, not before the build. The recommended words in sections 2 to 6 are built and reviewed on previews. `ruken.io` is not switched until the owner has read the pages on the `workers.dev` address and said yes; a test ties the two together (section 10, invariant 9). |
| **Unchanged** | V1's 31 migrations and every `FROM_V1` file stay byte-equal; no migration is added; `/feed`'s first-load budget is not spent | Out of scope. |

## Facts read for this spec (2026-12-19 UTC, read only)

**This repository, read at `main` `5384775` and read again at `2ba2c52`** (Slice 5's Unit A merged, PR #140). `plan.md`, `owner-rules.md`, `AGENTS.md`, `wrangler.jsonc`, `tests/workflows.test.ts`, and `src/lib/words/en.ts` are byte-equal at both commits, so every line number cited from them holds. What Unit A changed is in the bullets on consent, layers, and matchers below.

- **The roadmap.** `plan.md` line 137 is the heading; 138 "As V1: the About page for players and makers, and How the feed works"; 139 "About, Terms, Privacy, Cookies and Help ported in glass"; 140 "Every journey passes on all four layouts, Chromium and Safari, with no flakes"; 141 "ruken.io switches to the new app; the CLI works again"; 142 "RukenApp archived (its open PRs #508 and #512 to #517 are left unmerged; archiving freezes them)". The queue row is line 223 and the slice-end row line 224. No "Slice 5b" row exists yet: Slice 5's Unit L adds it.
- **Routes that exist:** `/` (`src/routes/+page.server.ts` answers `307` to `/feed`; its `+page.svelte` says "The server redirects to Fresh until the landing page ships"), `/privacy` and `/cookies` (each a `LongRead` with `menu: false`), `/legal/maker-agreement`, `/me` (`303` to `/settings`), `/me/link`, `/settings`, `/settings/[section]` (sections `name`, `phone`, `password`, `devices`, `cookies`, `language`, `delete`, `feed`). `/health` and `/healthz/feed` exist, and nothing answers at `/healthz` itself. `/me` is a `+page.server.ts` with no `+page.svelte`. `src/routes/+error.svelte` draws the app's 404 page inside the frame.
- **Routes that do not exist:** `/about`, `/terms`, `/help`, anything under `/help/`, `/me/computers`, `/robots.txt`, `/sitemap.xml`. There is no `static/` folder, no favicon, and no web manifest.
- **The Terms today** are a seven-part summary, `gettingIn.termsParts` in `src/lib/words/en.ts` (line 137), shown as a card inside sign-up (`src/features/accounts/GettingInSheets.svelte`) and Join (`src/features/membership/JoinPage.svelte`). It matches `site.html#terms`. No page holds it.
- **The Privacy page today** has six parts (`keep`, `age`, `share`, `texts`, `choices`, `delete`) and a four-line short version (`en.ts` lines 429–461). It names Didit, Coinflow, the App Store and Google Play, Twilio, Sentry, and PostHog. `src/features/pages/changed.ts` dates both pages `2026-12-11`, each written as midday UTC (`2026-12-11T12:00:00Z`), "so the date is the same in every time zone".
- **Consent.** `src/features/shell/consent-routes.ts` sorts every route id into `show` (the notice is shown), `defer` (`/cookies`, `/privacy`, `/play/[slug]`, `/parent/…`: no notice on that page), or `machine`. `tests/features/shell/consent-routes.test.ts` works out the expected class of every route file with two patterns (`defer`, then `machine`, else `show`) and fails on a route whose class differs. At `2ba2c52` the `show` set already holds `/`, `/[handle=at]`, and Slice 5's ids. `Frame.svelte` reads the class from `page.route.id`, so a 404 drawn by `+error.svelte` takes the class of the route that threw it. `src/features/shell/consent.ts` keeps `rk_consent` as `v2.<day>.<errors><analytics>` for one year; V1's `v1.<day>` reads as both off, so a returning V1 member sees the notice once more. Only `features/shell/analytics.ts` may touch the browser's storage (a test).
- **Words.** `src/lib/words/en.ts` is 653 lines and is carried by every page's first load. `src/lib/words/maker/` and `src/lib/words/profiles/` show the pattern for words that only some pages need: `shape.ts`, `en.ts`, `index.ts` with a `pick…Words(wanted)` over `import.meta.glob`. Three keys of `en.ts` are read only by the reading pages: `privacy` (`src/routes/privacy/+page.svelte` and `+page.ts`), `cookiePage` (`src/routes/cookies/+page.svelte` and `+page.ts`, and `src/features/pages/CookieChoices.svelte`), and `longRead` (`src/features/pages/LongRead.svelte`). `tests/journeys/legal.pw.ts` reads all three.
- **The feed's budget.** `tests/journeys/site/feed-budget.pw.ts` holds `/feed`'s first-load script under `150 * 1024` bytes compressed and its first clip under 2.5 seconds on 4G. Slice 5's spec measured 149,857 bytes at `fc5d672`: 3,743 to spare.
- **Layers.** `tests/architecture.test.ts` (428 lines at `2ba2c52`) orders the layers; `shell` is the lowest feature layer and `pages` the last, with no barrel and no path to Prisma. The file has two readers of a file's imports: `imports()` (line 55), which also reads a dynamic `import()`, and `staticImports()` (line 60), which reads static ones only. Two walks start at `src/features/feed/feed.browser.ts`. The barrel walk (line 195, on `imports()`) may not reach `features/(profiles|checks|studio|staff)` or `lib/words/(maker|staff)`. The first-load walk that Slice 5's Unit A added (line 215, "keeps tap-only cards and their words out of the feed's first load", on `staticImports()`) may not reach `features/(sends|reviews|talks|you)` or `lib/words/(actions|sends|gamepage|reviews|talks|you)`.
- **Matchers.** `src/params/index.ts` registers every matcher with `defineParams` from `@sveltejs/kit/params` (`at`, `id`, `post`, and `question` today). A new matcher is registered there as well as written in its own file, as Slice 5's Unit A did for `id` and `post`. Kit loads every matcher on `/feed` (the comments in `at.ts` and `question.ts`), and the test at line 268 holds `id.ts` and `post.ts` to no import at all.
- **GitHub addresses.** The test at line 396, "only the GitHub adapters name GitHub addresses in application code", fails on any file under `src/` that holds `github.com`, other than `src/features/gamefiles/github*.ts` and `src/features/profiles/social.ts`.
- **The frame.** `src/features/shell/Frame.svelte` reads `title`, `topRow`, and `menu` from the page's data (`topRow: false` draws no top row, `menu: false` no menu). Its `back()` goes back in history when the person has moved inside Ruken, and otherwise to `/feed`.
- **Journeys that lean on today's addresses.** `tests/journeys/feed.pw.ts` line 40 expects `307` from a signed-out `GET /`, and line 42 the feed after it. `tests/journeys/legal.pw.ts` line 187 and `tests/journeys/frame.pw.ts` line 171 expect `/feed` after Back from `/cookies` and from `/privacy`. `tests/journeys/not-found.pw.ts` opens `/no-such-place` and expects `404` with the app's own page: its `h1`, one `main`, and a button to the feed.
- **The four layouts** are in `tests/support/phone.ts`: `360x640` (phone), `820x1180` (tablet), `844x390` (a phone held sideways), `1440x900` (computer). `openApp(page, path = "/", consent = "saved")` opens `/` by default and waits for `ready`; many journeys call it with no path. `playwright.config.ts` has `retries: 0`, and every wait is on `data-state` within `WAIT_BUDGET_MS` (`tests/test-kit.test.ts`).
- **The Worker.** `wrangler.jsonc` names `ruken`, sets `workers_dev: true` explicitly at the top level only (`env.production` does not repeat it, and the test reads `config.workers_dev`), and has no `routes`; its comment on line 14 says "ruken.io stays on ruken-offline until slice 6: no routes and no custom domain here, ever (a test)". The test is `tests/cloudflare/wrangler.test.ts`, "has no route and no custom domain anywhere": the file may not contain `"route"`, `"routes"`, `custom_domain`, or `ruken.io`. `tests/workflows.test.ts` line 477, "names no ruken.io address (it stays on ruken-offline until slice 6)", holds the workflows and `cloudflare/preview/` to the same.
- **The deploy.** `.github/workflows/deploy.yml` runs after a green `CI` push run on `main` (and by hand with `-f rollback=<version id>`). After `wrangler deploy --env production` it fails unless the log holds a `workers.dev` address (line 205), then asks `/health` there for up to 120 seconds. The games Worker deploys only when the `GAMES_ROUTE` secret is set. The rollback job runs `wrangler rollback` and asks `/health` on `workers.dev`. `.github/workflows/uptime.yml` asks `/health` every 10 minutes on the last production deployment's address, which is the `workers.dev` one.
- **CI.** `.github/workflows/ci.yml` runs every suite on a push to `main` (`postgres`, `stories` and `stories-webkit` in six pieces each, `journeys`, `journeys-webkit`), and its `gate` job fails unless each is `success`. So one green `CI` push run on `main` is one green run of the full suite.
- **The app's idea of its own address.** `src/lib/server/root.ts`: `baseURL: env.BETTER_AUTH_URL || origin` and `siteOrigin: env.SITE_ORIGIN || origin`. `src/features/shell/errors.ts`: `environmentOf(hostname)` is `preview` for `localhost` and `ruken-preview.`, else `production`. `src/hooks.server.ts` has no rule about hosts and sets `no-store` only on Studio paths. `cloudflare/worker.ts` runs the cron jobs by calling the app on `http://ruken.internal`.
- **The CLI.** `packages/ruken/lib/settings.js` defaults to `https://ruken.io` (`RUKEN_URL` overrides it), so today every command meets `ruken-offline`'s `503`. `commands/account.js` sends a person to `<address>/me/link`, which exists. The pinned `words/account.js` and `README.md` send a person to `ruken.io/me/computers` to remove a computer; V2 keeps that list at `/settings/devices`, so that address is dead in V2 today.
- **The runbook that exists.** `docs/superpowers/rollback.md`: the code rollback command, "Only a version Cloudflare still keeps can be rolled back to", what a rollback does not undo, and Neon's restore with a history window read as 21,600 seconds (6 hours) on 2026-12-12. `plan.md` lines 273 and 274 record two faults in it for this slice to fix.
- **`ruken-offline`** has no source in this repository. It is named in `AGENTS.md`, `wrangler.jsonc`, `deploy.yml`, the two tests above, `owner-rules.md`, `plan.md`, and the specs. How it holds `ruken.io` (a Custom Domain or a zone route) is written nowhere here; section 9.1 reads it first.

**GitHub, read only on 2026-12-19:**

- **The soak.** Of the last 20 completed `CI` push runs on `main`, 15 were green, all on their first attempt. The newest eight are green in a row (from `50d98a7` to `bedf979`); the run before them, `299f877`, was red. The run for `5384775` was queued, and the runs since, through `2ba2c52`, were not read again for this revision; pre-flight check 2 reads them on the day. Twenty in a row needs at least twelve more green runs, which Slice 5's merges supply if each is green.
- **The V1 repository** `RukenApp/RukenAppV1` already reads `archived: true`. Its open PRs are #508, #512, #514, #515, #516, and #517; #513 reads `MERGED`. The organisation holds three repositories: `Ruken` (public), `RukenPrivate`, and `RukenAppV1`. There is no repository named `RukenApp`; the roadmap's "RukenApp" is the V1 repository.

**V1, read only at the pinned commit through GitHub's API (no clone was made):**

- **Pages:** `/about` (with `sections.ts` and a 3 by 2 wall of clips from the feed's first page), `/terms`, `/privacy`, `/cookies`, `/help`, `/help/how-the-feed-works`, `/help/get-your-game-on-ruken`, `/help/github`, `/help/record-screen`, `/legal/maker-agreement`. V1's feed lived at `/`, so its landing lived at `/about` and was linked as "What is Ruken?".
- **Terms** ("Last updated 22 November 2026"): What Ruken is; Who can join; Your account; Membership; Games on Ruken; What no game may have; Play fair; If you make games; Waiting for a lawyer; Changes. It opens with "**This is a draft.** A lawyer has not checked it yet…", and its lawyer section says refunds, liability, governing law, disputes, and contact "aren't written yet".
- **Privacy** ("Last updated 4 December 2026", the same draft line): The short version; Your account; Keeping your account safe; Texts; Your membership; Which maker brought you; What you play; Your feed; Games you want; Playtesting; If you make games; Cookies and your browser (every cookie by name); Who helps us; Logs; How long we keep it; Your choices; Under 18; Changes.
- **Cookies:** one yes, `I agree`, and `Take it back`.
- **Help:** "Help for makers", three numbered guides, and links to How the feed works and "What is Ruken?".
- **How the feed works** ("Last updated 27 November 2026"): How it works today; Coming soon (the learned feed); What we never do.
- **Tests whose promises carry over:** `tests/browser/about.test.ts`, `tests/browser/legal-pages.test.ts`, `tests/browser/help-guide.test.ts`, and `tests/routes/privacy/cookies.test.ts`, whose rule is that every cookie and every value the code keeps in the browser is named on the Privacy page.

**Cloudflare's documentation, read 2026-12-19** (Custom Domains, Routes, Rollbacks, Wrangler configuration, `workers.dev`):

- A Custom Domain already on another Worker can be moved with one API call, `PUT /accounts/{account_id}/workers/domains`, which answers `409` (code `100116`) unless the body carries `"override_existing_origin": true`. Cloudflare makes the DNS record and the certificate for a Custom Domain itself. A hostname that already has a CNAME record cannot take one.
- A zone route needs a proxied DNS record for its hostname. Where a hostname has both, the route wins.
- `workers_dev` "Defaults to `true` when the configuration has no `route` or `routes`, and `false` otherwise", and "To keep the `workers.dev` URL alongside routes, set `workers_dev` to `true`".
- A rollback changes no connected resource, is refused across a Durable Object class change or a binding to a bucket that is gone, reaches only the 100 newest versions, and cannot reach a version deleted after 30 days.
- **Not stated on the pages read**, so not relied on here: what `wrangler deploy` does when a hostname in its `routes` is held by another Worker; whether a deploy removes a route or domain the file does not list; how a zone route is pointed at another Worker in one step. Section 9 reads or rehearses each before it matters.

## Boundaries

- **In:** `/` and `/about`; `/terms`, `/privacy`, `/cookies`; `/help`, its topics, answers, and guides, How the feed works, and Why we check games; the site's foot; the one-host rule, `robots.txt`, `sitemap.xml`, head tags, an icon, and V1's old addresses; the stability audit; `docs/superpowers/cutover.md`, the fixes to `rollback.md`, and `scripts/smoke.ts`; after the owner's yes, the switch and its record.
- **Out, each with its slice:** section 14.2.
- **No migration, no new table, no new binding, no new dependency, no new secret name.** `SITE_ORIGIN` and `BETTER_AUTH_URL` exist already; the switch changes their values.
- **Spend.** `$0` across local development, CI, and PR previews. The pre-flight walk on production spends what a few texts, one age check, and one encode cost, with the owner's yes (Gate 3).
- **`/feed`'s first load is not made heavier.** `src/lib/words/en.ts`, which every first load carries, leaves this slice smaller than it entered: four long keys go and four short labels come (section 10).
- **V1's words are kept where they are still true.** A sentence changes only for a reason in a "V2 delta" list below, and no sentence is added that describes something V2 has not built.

## 1. Addresses, the frame, and consent

### 1.1 Addresses

| Address | Who | Answers |
|---|---|---|
| `/` | signed out | the landing, `200` |
| `/` | signed in | `307` to `/feed` (owner, 2026-12-11 20:55 UTC: "a signed-in member opening ruken.io lands on the feed") |
| `/about` | anyone | the landing, `200`; its canonical link names `/` |
| `/terms`, `/privacy`, `/cookies` | anyone | the long read, `200` |
| `/help` | anyone | Help home, `200` |
| `/help/topic/<topic>` | anyone | one topic's answers; `<topic>` is one of `signing-in`, `playing`, `buying`, `making`; anything else is the 404 page |
| `/help/<article>` | anyone | one answer or guide; a matcher (`src/params/article.ts`, registered in `src/params/index.ts`) holds the list, so an unknown word never reaches a load function |
| `/help/how-the-feed-works`, `/help/get-your-game-on-ruken`, `/help/github`, `/help/record-screen` | anyone | V1's four addresses, kept as they were |
| `/help/why-we-check-games` | anyone | new (section 6.5) |

`/help/topic/` is a fixed folder, so a topic can never be mistaken for an article. Every address above needs no account, as in V1.

### 1.2 The frame

- **The landing** has its own top row, as drawn: the wordmark, `For players` and `For makers` (links to those parts of the page), the language button, and `Sign in`. A signed-in person on `/about` gets `Back to the feed` in place of `Sign in` (V1's "the corner button goes back to the feed from anywhere on the landing page"). Its load passes `topRow: false, menu: false`, so `Frame.svelte` draws neither its own top row nor the menu, and the landing draws the row above itself.
- **The long reads and Help** keep the reading frame `/privacy` and `/cookies` have today: `menu: false`, a top row with Back, the language button, and the gamepad help button. Back is `Frame.svelte`'s, and Unit A gives it two more steps, tried in this order: back in history when the person has moved inside Ruken (as today); else the `?from=` path when `src/features/shell/back.ts` passes it (V1's `safeNextPath`: one leading `/`, a path on this site only, never `//`, a backslash, or another host); else the page's own `backTo` from its load; else `/feed` (as today). Unit A adds the steps and sets no `backTo`, so nothing moves that day. The long reads set `backTo: "/"` (Unit B); an answer and a topic set `backTo: "/help"`, and Help home `backTo: "/"` (Unit C). Until Unit D, `/` still answers `307` to `/feed`, so Back from a long read still ends on the feed.
- **The foot** (`SiteFoot`) closes the landing and every long read and Help page, in three groups as drawn, holding only links that exist: **Players** (`Start playing`, `Join Ruken`, `Help`), **Makers** (`Add your game`, `Help for makers`, `Maker agreement`), **The small print** (`Terms`, `Privacy`, `Cookies`), then the language button and the closing line. Left out until their pages exist: `Our texts` (Slice 11), `How makers are paid` as its own link (the maker agreement link stands in for it), `How we decide` (Slice 8). V1's promise holds: the foot's links have no underline and are reached by keyboard alone.
- **Ways in.** The landing is reached from `/`; the long reads from the foot, sign-up, Join, and Settings; Help and About from new rows in `SettingsScreen.svelte` (`Help`, `What is Ruken?`, `Terms` beside the `Cookies` and `Privacy` rows that exist), and About from a `What is Ruken?` link on sign-in, on Join, and on Help. V1 linked About from Join, sign-in, You, and Help as "What is Ruken?"; V2 keeps those four, with Settings standing for You.

### 1.3 Consent

- `/`, `/about`, `/terms`, `/help`, and everything under `/help/` are **`show`**: a new visitor meets the cookie notice first, as on every other page (owner, 2026-12-05 19:30 UTC: the notice "is the first thing a new person sees"). The notice sits over the landing; the landing's first screen is still drawn behind it.
- `/privacy` and `/cookies` stay **`defer`**: they are the two pages the notice itself links to, and a notice over them would hide what it points at.
- `/robots.txt` and `/sitemap.xml` are **`machine`**.
- `/[bare=bare]` (section 7.3) is **`show`**. When no maker has the handle it draws the app's 404 page, which is a page a person reads. Unit A adds it to `consent-routes.ts` and names it in `tests/features/shell/consent-routes.test.ts`, beside `/[handle=at]`.
- V1's other old addresses are answered in `hooks.server.ts` before a route is chosen (section 7.3). They have no route file, so they have no class and need none.
- V1 left all of these pages open with no notice. V2 differs because its notice has two switches and nothing is kept until one is answered (owner, 2026-12-11 22:55 UTC). Section 15, decision 4.
- No page of this slice starts PostHog or Sentry by itself. Both stay behind `features/shell/analytics.ts` and the two switches. The landing's buttons report nothing that the frame does not already report.

## 2. The landing: `/` and `/about`

The picture of record is `site.html#home`. The owner's card of 2026-12-11 21:04 UTC sets its order: V1's `/about`, which follows Lyft's home page. The words are the mockup's, which are V1's with the owner's later cards applied (no promise to stay open source for two years, "players" kept, `No slop`, the pay dates). They live in `src/lib/words/site/`.

### 2.1 The parts, in order

| # | Part | Holds | Buttons and where they go |
|---|---|---|---|
| 1 | Hero | "Quick, fun games." / "Play anywhere.", the two lines under it, the price line, and the wall | `Start playing` → `/feed` |
| 2 | News line | one line, "New: send your game in from Studio, step by step" | → `/help/get-your-game-on-ruken` |
| 3 | For players | "You don't have to be a gamer." and its list | `Start playing` → `/feed`; `See the price` → part 5 |
| 4 | For makers | "Made with AI? Welcome. Slop? Not here." and its list | `Add your game` → `/make`; `Help for makers` → `/help/topic/making` |
| 5 | Price | "One price. Every game." | `Join Ruken` → `/join` |
| 6 | How Ruken works | three steps | none |
| 7 | Safety | "Chosen by people. Safe to play." and its list | `Start playing` → `/feed` |
| 8 | Your page | "Your clip got seen. Now send them here." | `Make your page` → `/make/page` |
| 9 | Makers' pay | "Makers' pay, in the open", the two splits | `Read the maker agreement` → `/legal/maker-agreement` |
| 10 | Closing cards | "Want to play?" and "Made a game?", each a photograph | → `/feed`; → `/make` |
| 11 | Built in the open | the two sentences as drawn | `See the code on GitHub` → `https://github.com/RukenApp/Ruken` |
| 12 | Foot | section 1.2 | |

Left out as drawn, each until its slice: `Get the apps` and its three store buttons (Slice 11). V1's news line pointed at a V1 page that is gone; the line above is the mockup's.

A signed-out person who taps `Start playing` reaches the feed and is asked to sign in at the first `Play` (owner, 2026-12-11 21:03 UTC). `Add your game` and `Make your page` meet Studio's own signed-out screen, which Slice 4 built. No button on the landing opens a card of its own.

### 2.2 Only what is true

"About lists only what the first version does." Each line of the landing names something a person can do the day `ruken.io` opens, or a term the maker agreement states. Lines for things not yet built are left out of `src/lib/words/site/en.ts`, not hidden by a switch, and come back in the slice that builds them:

| Line as drawn | Ruling |
|---|---|
| "Like a game, save it for later, or repost it."; "Send a game to a friend. It shows up in their Your turn."; "See which friends liked a game: their faces show on its clip."; "Your feed learns what you like, and you can steer it." | In. Slice 5 builds each, and Slice 6 waits on Slice 5. Unit D checks each against `main` on the day it is written and leaves out any that Slice 5 did not ship. |
| "Got a controller? Every game works with one."; "Know what you want? Search for a game or a maker by name."; the safety list | In: built in Slices 2 to 4. |
| "Keep 70% of every extra you sell."; the two splits; "Statements are final on the 10th of each month and paid on the 15th, once you're owed $25." | In as terms: the maker agreement at `/legal/maker-agreement` says the same, and the band links to it. Nothing here says a maker can sell an extra today. |
| "Bring a fan, and for their first 12 months half of their makers' share is yours, whatever they play." | Out → Slice 10 (`plan.md` line 173). V2 has no arrival record yet, so nobody could be credited. The band keeps its first sentence and `Make your page`, with "Open to work" taken out of that sentence for the same reason. |
| "12% of the games sent to Ruken this year got in." (`#home.rateon`) | Out until the number is real (owner, 2026-12-11 20:43 UTC and 2026-12-12 03:20 UTC). The landing never shows a made-up rate. The band reads without it, as `#home` draws. |
| "Free while Ruken is in public beta." and "$9.99 a month for every game."; the price band | In (owner, 2026-12-11 20:44 UTC). The numbers come from the same rules Join reads, never from a second copy in the words. |
| `Cancel any time in Settings` | Out until Settings has a Membership room (Slice 9). Section 15, decision 6. |

### 2.3 The wall and the pictures

- **The wall.** V1 built a 3 by 2 wall from the feed's first page. V2 does the same: `src/routes/+page.server.ts` asks the feed's server barrel for the public first page as a signed-out visitor of no known age sees it (so through `liveGames` and `canList`, and no 18+ game), and takes the first six games' posters. Each tile is a link to `/g/<slug>` with the game's name as its accessible name. Posters only: no clip plays on the landing, so its first load carries no player. With fewer than six games the wall shows what there is; with none, the hero stands without a wall and the page is otherwise whole.
- **`/api/still`** is not ported. Slice 2 held it for "the landing, slice 6"; the encoder's posters do the job.
- **The pictures of the app** (owner: "real app pictures") are taken from V2 itself at the unit's build, at phone size, from the seeded preview: the feed, a game page, Play, a maker's page, and the gamepad help. The mockup's `docs/mockups/player/img/landing/` files show which views and how they are cropped.
- **The two closing photographs** are copied from `docs/mockups/player/img/landing/friends-playing.png` and `friends-making.png`, already in this repository.
- **Weight.** Pictures live in `src/features/pages/landing/art/` and are imported, so each gets a hashed address. Each has `width` and `height` set (nothing jumps as it loads), everything below the first screen is `loading="lazy"`, and no picture is over 120 KB. Converting them needs no new package.
- **Motion.** V1 animated the page with a package V2 does not carry. V2 uses CSS only, from the tokens' durations, and none of it under `prefers-reduced-motion: reduce`. Nothing on the page moves by itself for more than five seconds.

### 2.4 States and rules

- `data-state` on the page: `ready`. The wall: `ready`, `empty`. There is no loading state: the wall comes with the page from the server.
- If the feed's read fails, the landing still answers `200` with `empty` on the wall. A stranger never meets an error page because a wall could not be read.
- `/` differs by who asks, so it answers `cache-control: private, no-store`. `/about` does not read the session to choose its body; it reads it only to choose the corner button.
- First load: the landing's script is under `150 * 1024` bytes compressed and its hero text is painted within 2.5 seconds on the feed budget test's 4G settings, at `360x640`. The test sits beside the feed's (`tests/journeys/site/landing-budget.pw.ts`).
- The blue button is on the first screen at every one of the four layouts and at the four landscape tablet sizes in `REVIEW.md` (V1: "the blue button is on the first screen" on a phone held sideways).

## 3. Terms: `/terms`

V1's Terms, section for section, on `LongRead`, with the mockup's short version on top and its contents list. The words live in `src/lib/words/legal/`.

**Structure.** `Last updated` and its date; the draft line (section 15, decision 1); `The short version` (the seven lines sign-up shows today, moved here); then V1's sections in V1's order: What Ruken is; Who can join; Your account; Membership; Games on Ruken; What no game may have; Play fair; If you make games; the lawyer's section; Changes. It ends with links to How the feed works, the maker agreement, and Privacy, as V1's did ("terms open for anyone, say they are a draft, and lead to the maker agreement and to privacy").

**V2 deltas, each one sentence changed and no more:**

| V1 said | V2 says | Why |
|---|---|---|
| `$9.99` a month or `$99` a year, no free trial | Free while Ruken is in public beta; `$9.99` a month from launch; the yearly price only if Join offers one | Owner, 2026-12-11 20:44 UTC. The numbers are read from Join's rules. |
| Cancel from You | Left out until a person can cancel (Slice 9); while Ruken is free there is nothing to cancel | Only what is true |
| Payments by the V1 payment company | Free public beta with no payment method | Slice 3 |
| Age is taken as typed | A person's age is checked by Didit when they join | Slice 3 |
| "What no game may have": No pornography, No gambling, No ads | The same three, word for word | Owner, 2026-12-12 03:06 UTC |
| Reviews and talks are not mentioned | "What you post": a review, an answer, a talk, or a reply is yours; Ruken may take down one that breaks these terms; a maker can answer or report it and cannot hide it | Slice 5 sections 7 and 8; the mockup's `What you post` |
| "They'll be here before Ruken opens" | Section 15, decision 1 | Gate 6 |

**The sign-up and Join cards go.** `GettingInSheets.svelte` and `JoinPage.svelte` stop opening an inline Terms card. "By joining you agree to the Terms and Privacy" keeps its two links, and `Terms` opens `/terms` in a new tab as `Privacy` does today, so a half-filled form is not lost. `gettingIn.termsParts` leaves `en.ts`. V1's promise holds: "sign-up links to the terms and to privacy, and the keyboard alone reaches them".

## 4. Privacy: `/privacy`

V1's Privacy, section for section, replacing today's six-part page. This is the page with the most V2 deltas and the one the owner must read before the switch.

**Structure.** `Last updated`; the draft line; `The short version`; then V1's sections in V1's order, renamed only where the mockup's contents list names them (`What we keep`, `Age checks`, `Who we share with`, `Texts`, `Your choices`, `Deleting your account`): Your account; Keeping your account safe; Age checks; Texts; Your membership; What you play; Your feed; What you do on a clip; Following, friends, and sends; Games you want; Reviews and talks; Playtesting; If you make games; Cookies and your browser; Who helps us; Errors and counting; Logs; How long we keep it; Your choices; Under 18; Deleting your account; Changes.

**V2 deltas:**

| Part | V1 | V2 |
|---|---|---|
| Payments | The V1 payment company; an email if you pay | Free beta membership, no payment method and no data sent to a payment company |
| Age | Keeps only the day you turn 18 | The same, plus: Didit checks an ID or a face when you join; Ruken keeps the answer and the day you turn 18 and never the picture; a parent's yes by email for a younger player (Resend) |
| Errors and counting | None; V1 counted nothing | Sentry gets error reports only with the first switch on; PostHog, in the EU, counts visits only with the second switch on; neither starts before a choice is made; both off is a full use of Ruken |
| The consent cookie | `rk_consent`, 180 days | `rk_consent`, one year, holding the day and the two switches |
| Which maker brought you | `rk_arrival`, 400 days | Left out: V2 does not keep it (Slice 10) |
| Games on their own address | Named the games' host | "Games run on their own address, apart from Ruken, and never see your sign-in." The host is not named: the deploy treats it as a secret. |
| Language | Not kept | `rk_lang`, the language you picked |
| Makers (Slice 4) | GitHub named as a helper | One line each: the GitHub account and repositories you connect and what Ruken reads from them; a report on a maker's page; a playtest's rows (Slice 4 decision 16) |
| On a clip (Slice 5) | Likes, saves, reposts | The same, plus More or less like this |
| Follows and sends (Slice 5) | Follows, sends | Makers and games you follow; friends; what you sent and to whom; a removal from Your turn, which the sender is never told |
| Wishlist (Slice 5) | Games you want | The same |
| Reviews and talks (Slice 5) | Nothing | Your stars and words, your talks and replies, shown with your name; a report you make on one, and a report made on yours |
| Command ids (Slice 5) | Nothing | "When you tap, your device sends a short id with it so a tap sent twice counts once. We keep the id for a day." |
| Who helps us | Cloudflare, Neon, the payment company, Twilio, Resend, GitHub | Cloudflare, Neon, Didit, Twilio, Resend, GitHub, Sentry, PostHog. The App Store and Google Play are named only from Slice 11. |
| How long | 14 days after deletion; what stays | Slice 3's numbers, read from the purge's own rules and never typed a second time |
| Your choices | "Before Ruken opens, this page will say how to reach us" | Section 15, decision 2 |
| Our texts | A link | Left out until the texts page exists (`plan.md` line 287, Slice 11) |

**Slice 5's lines are flagged for Gate 6.** Slice 5's section 15, decision 14 asks for "one line each on `/privacy` with its `Last updated` date, approved by the owner before Slice 6 opens `ruken.io`". The rows marked Slice 5 above are those lines. They are built here from the recommended words, the owner reads them on the preview, and the switch waits for the yes.

**Slice 5b.** If the inbox is built before the switch, Privacy gains its line in Slice 5b's own PR. If it is not, Privacy says nothing of an inbox, and no page of this slice says "will come to your inbox".

**Every cookie is named.** V1's rule is ported as `tests/routes/privacy-cookies.test.ts`: every `rk_…` name and every `cookies.set` or storage write in `src/`, `cloudflare/`, and `packages/ruken/` appears on the Privacy page with what it is for and how long it lasts, and the page names none the code does not set. Read today: `rk_consent`, `rk_session`, `rk_session_data`, `rk_account_data`, `rk_dont_remember`, `rk_signup_browser`, `rk_welcome_back`, `rk_lang`, and the device-only `rk_menu_tab`, plus whatever Slice 5 adds. The test, not this list, is the authority.

**Dates.** `changed.ts` gains `TERMS_CHANGED` and a date per help page that shows one, and every date is the day the words last changed. Dates are written by `Intl` in the reader's language (`plan.md` line 280).

## 5. Cookies: `/cookies`

The page that exists (`choices`, `use`, `long`, and `CookieChoices`) stays wired to the consent flow that exists. This slice changes its words only where V1's full text adds something still true, and adds nothing to the flow.

- **V1** had one yes (`I agree`) and `Take it back`, which signed the person out. **V2** has two switches, "everywhere" (owner, 2026-12-11 22:55 UTC), and the cookies that sign you in are always on. V1's one-yes words are not ported.
- `The cookies we use` lists each cookie by name with its purpose and its length. It is fed by the same list the Privacy page's cookie part reads (one list in `src/features/pages/legal/cookies.ts`, so the two pages cannot disagree), and the test of section 4 covers it.
- `Your choices` holds `CookieChoices` as today: the two switches, saved the moment they change, the same component Settings shows.
- `/cookies` stays `defer`. The notice's `Read the whole Cookies page` opens it.
- Turning a switch off stops that tool at once and removes what it kept in the browser, as `features/shell/analytics.ts` does today. The page's words say so.

## 6. Help: `/help`

`site.html#help`, `#ans`, and `#htopic` are the pictures. V1's Help was "Help for makers" only; the mockup widens it to four topics and keeps V1's three guides under `Making games`. The words live in `src/lib/words/help/`.

### 6.1 Help home

- **Title** "How can we help?" and a `SearchField`. Typing filters the answers' titles and first lines on the device. Nothing typed is sent anywhere or kept. No match shows "Nothing found for that" with a button back to the topics.
- **Four topics** as `Chips`: `Signing in`, `Playing games`, `Buying and membership`, `Making games`, each a link to its topic page.
- **People often ask:** up to five answers picked by hand in the words file, only from answers that exist.
- **Left out, as drawn but not built:** the `Still stuck?` card with `Text HELP` and `Ask Ruken` (Slice 11). Nothing takes its place. A help page that ends without a way to reach a person is a gap; section 15, decision 2 covers it.

### 6.2 What is answered today

An answer is on Help only if every step in it can be done on `ruken.io` that day.

| Topic | Answer (mockup key) | Ruling |
|---|---|---|
| Signing in | I didn't get my code (`acode`) | In, without its `Text HELP` step |
| Signing in | I forgot my password (`aforgot`); It says too many tries (`atries`); I have a new phone number (`anewnum`) | In |
| Playing games | A game won't start (`astart`); How do I use a gamepad? (`apad`) | In |
| Buying and membership | How do I cancel my membership? (`acancel`); Getting your money back for a membership (`arefund`); Can I get my money back for an extra? (`anoref`); Where are the extras I bought? (`aextras`) | Out → Slice 9: Settings has no Membership room and there is no store |
| Buying and membership | What does Ruken cost? | In, new: the price band's words and a link to `/join`. Without it the topic would be empty, and an empty topic is a dead end. |
| Making games | My game shows a black screen (`mblack`); Why was my game sent back? (`msent`) | In. `msent` says "Open Studio, then your game. The note says what to fix", not "Open your Studio inbox". |
| Making games | When do I get paid? (`mpaid`) | Out → Slice 10. The topic links to the maker agreement, which states the dates. |
| Making games | Get your game on Ruken; Put your game on GitHub; Record your screen | In: V1's three guides (6.4) |
| Making games | Why we check games | In (6.5) |
| Every topic | How the feed works | In (6.3), listed under `Playing games` and `Making games` |

### 6.3 An answer, and How the feed works

- **An answer** (`HelpAnswer`): the topic as a link back, the title, numbered steps, and at most one button that opens the place the answer is about (`Open Settings`, `Open Studio`). `More about this` lists other answers of the same topic. An address the matcher does not know shows the 404 page, with `Go to Help`.
- **Left out:** `Did this help?` with `Yes` and `No`. Its `No` leads to `Ask Ruken`, and its count would be kept nowhere.
- **How the feed works** keeps V1's address and V1's three parts. V2 deltas:

| V1 | V2 |
|---|---|
| "How it works today": everyone sees the same feed | The feed is picked for you when you have said yes to that; without a yes, or when the picker cannot answer, everyone sees the same feed in V1's order. V1's lines on new games, real play only, makers' and staff's play adding nothing, the daily swap, and adult games stay as they are. |
| "Coming soon": the learned feed | Folded into "How it works today". The bullets that are now true keep V1's words: "Good games rise…", the fair start, "Your feed is yours", "You're in charge", "Nothing before you say yes", "If you're under 18", "For makers", "What we keep to ourselves". A bullet that is not yet true stays under "Coming soon". Unit C checks each against `main` and against the `PRIVATE` contract's public words; it never describes how the private picker works. |
| "What we never do" | Word for word: nobody can pay to move up; no ads; we don't sell your data; real numbers. |
| One yes for cookies | "You're in charge" points to Your feed in Settings (Slice 5) and to the two switches. |

### 6.4 The makers' guides

V1's three guides keep their addresses and their headings: **Get your game on Ruken** (Let an AI helper do it; What you need; Step by step, five steps; Change it later; If Ruken can't start your game), **Put your game on GitHub**, and **Record your screen** (phone or tablet, computer, Too big?). V1's promises hold: "every guide is listed on the help page and opens" and "the guide needs no account, and its how-tos come back to it".

- **V2 deltas.** Each step names V2's Studio as Slice 4 built it (the questions, clips of each shape, Check and send, the playtest, the maker agreement). A step V2 does differently is rewritten to what V2 does; a step that is the same keeps V1's words. The clip lengths and counts are read from Studio's rules, never typed again.
- **The AI helper's prompt** (V1's `agent-prompt.ts`) is ported as words with a `CopyButton`. It names `npx ruken` only if the package is published; until then it gives the steps for Studio in a browser (section 15, decision 8).
- **GitHub's addresses.** Put your game on GitHub links to GitHub's public pages, and the landing links to Ruken's repository. Both are plain links held in the words folders, which rule 7 of section 10 allows. No page of this slice calls GitHub.
- **The engine guides** stay with Slice 4b.

### 6.5 Why we check games

Slice 4 handed this to Slice 6 "with the other long reads" (`plan.md` line 327: "Why we check games; How it works"). One answer page at `/help/why-we-check-games`, linked from Studio's Check and send and from `Making games`: a person plays every game before it goes out; what they look for (it starts, it is a game, it is what its page says, nothing the Terms forbid); what happens next (accepted, or sent back with the reasons); how long it takes, as Slice 4's rules state it. It promises no number Slice 4 does not keep. The words are a recommended default (Gate 6).

## 7. One address, search engines, old addresses, and cache

### 7.1 One host

- A single constant names the public host, `ruken.io`, in `src/features/shell/host.ts`.
- **The rule.** On production, when `SITE_ORIGIN`'s host is `ruken.io` and a `GET` or `HEAD` arrives on a `workers.dev` host for a route whose consent class is not `machine`, the app answers `308` to the same path and query on `https://ruken.io`. Everything else is served where it was asked.
- **How the address is built.** `host.ts` copies the request's URL, sets the copy's `protocol` to `https:` and its `host` to the constant, and changes nothing else. The path and the query are never read, joined, or decoded. It answers only when the copy's `origin` is exactly `https://ruken.io`, with the whole copy as an absolute `Location`. A unit test asks for `//evil.com`, `/\evil.com`, and `/%2F%2Fevil.com`, each with a query, on a `workers.dev` host and expects a `Location` whose origin is `https://ruken.io` every time.
- **Why it is cut this narrowly.** It can only ever send a browser from `workers.dev` to `ruken.io`, never the other way, whatever the secrets say. `/health`, `/healthz/…`, `/jobs/…`, `/webhooks/…`, `/api/…`, and `/media/…` are `machine`, so the deploy's health check, the uptime check, the cron jobs on `ruken.internal`, a vendor's webhook, and the CLI with `RUKEN_URL` set all keep working on any host. Previews and `localhost` are not production and never redirect.
- **`/healthz` is named outright.** It is one of V1's old addresses and has no route file, so its `event.route.id` is `null` and it has no class. The rule lists the path itself as exempt, so a check that still asks `/healthz` is answered on the host it asked (`308` to `/health` there, section 7.3) and is never sent to another host. Any other path with no route is a person's mistyped address: it goes to `ruken.io`, which draws the 404 page.
- **Before the switch** `SITE_ORIGIN` on production is the `workers.dev` address (Slice 3), so the rule does nothing, and the whole app can be walked there.

### 7.2 Search engines

- `GET /robots.txt`: on `ruken.io`, allows the public pages, disallows `/api/`, `/jobs/`, `/webhooks/`, `/settings`, `/me`, `/make`, `/studio`, `/staff`, `/join`, `/play/`, and names the sitemap. On any other host it disallows everything.
- `GET /sitemap.xml`: `/`, `/terms`, `/privacy`, `/cookies`, `/help` and every help page, and `/legal/maker-agreement`, each with `https://ruken.io` in front. Games and makers' pages are not listed in this slice (section 15, decision 9).
- Every page answered on a host other than `ruken.io` carries `x-robots-tag: noindex`. So the `workers.dev` address and every preview stay out of search results; today nothing stops them.
- Each page of this slice has a `<title>`, a description from its words file, a canonical link on `https://ruken.io` (`/about` names `/`), and the Open Graph title, description, and picture a shared link shows. The picture is one committed file.
- An icon and a web manifest: V2 has neither. Unit E adds an SVG icon from the wordmark and a manifest with the name and the icon only. Nothing in it makes the site installable ahead of Slice 11.

### 7.3 V1's old addresses

V1's feed lived at `/` and its makers' pages had no `@`. A link someone kept should land somewhere friendly. Each is a `308` (a page) or as stated, and `tests/routes/v1-addresses.test.ts` lists every V1 page address and fails on one with no ruling:

| V1 address | V2 |
|---|---|
| `/about`, `/terms`, `/privacy`, `/cookies`, `/help`, the four `/help/…` pages, `/legal/maker-agreement`, `/sign-in`, `/sign-up`, `/forgot-password`, `/join`, `/join/done`, `/search`, `/g/<game>`, `/make…`, `/me/link`, `/me/saved`, `/me/reposts`, `/p/<token>`, `/parent/<token>`, `/settings/feed` | The same address. `/me/saved` and `/me/reposts` are Slice 5's locked addresses for those lists (its section 15, decision 8). |
| `/followed`, `/your-turn` | `/feed/followed`, `/feed/your-turn` |
| `/g/<game>/play` | `/play/<game>` |
| `/<handle>` (no `@`) | `308` to `/@<handle>` when a maker's page has that handle; `404` with the app's own 404 page when none does. A matcher admits only the shape of a handle, and every fixed address wins over it. This one is a route, not a row of the table (below). |
| `/me/computers` | `/settings/devices`. The CLI's pinned words and README send people here. |
| `/me/name`, `/me/password`, `/me/delete` | `/settings/name`, `/settings/password`, `/settings/delete` |
| `/settings/feed/parent`, `/settings/video` | `/settings/feed`, `/settings` |
| `/goodbye` | `/` |
| `/healthz` | `/health`, on the host that was asked and never on another (section 7.1) |
| V1's addresses that only took a form post (`/<handle>/follow`, `/g/<game>/wishlist`, `/your-turn/send`, and the like) | No ruling needed: nothing links to them |

**Where the table runs.** `old-addresses.ts` is a pure table from a V1 path to a V2 path. `hooks.server.ts` asks it first, before the one-host rule and before a route is chosen, for `GET` and `HEAD` only, and answers `308` with a path on the host that was asked. The target is a fixed path from the table, with at most one segment copied across after the table's own pattern has admitted it (`<game>`), and the query is kept. So an old address asked for on `workers.dev` takes two steps, to its V2 path and then to `ruken.io`, and `/healthz` takes only the first.

**`/<handle>` is the one old address that is a route,** because only the database knows whether a maker has the handle. It is `src/routes/[bare=bare]/+page.server.ts` with no `+page.svelte`, the shape `/me` has today. Its load asks the profiles barrel for the page as a stranger may open it (`makerPage` with no viewer, the read `/[handle=at]` uses), answers `308` to `/@<handle>` when there is one, and otherwise throws `error(404)`.

- **Why a page load and not a `+server.ts`.** An error thrown from an endpoint is answered as JSON or Kit's bare fallback page and never draws `+error.svelte`. One thrown from a load draws `+error.svelte` inside the frame. Every mistyped one-word address has the shape of a handle (`/no-such-place` has), so this route is where most 404s will come from. `tests/journeys/not-found.pw.ts` passes through it with no edit, and so does every journey in `tests/journeys/frame.pw.ts`.
- **The matcher.** `src/params/bare.ts` admits what `at.ts` admits less the `@` (3 to 30 characters), imports nothing, and is registered in `src/params/index.ts`. A test of Unit E's holds the two shapes together.

### 7.4 Cache

- `/` answers `private, no-store`. No HTML page of this slice answers `public` or `s-maxage`: a page that reads the session for its corner button must never be kept by a shared cache.
- `/robots.txt` and `/sitemap.xml` answer `public, max-age=3600`. They depend on the host and nothing else, and say so with `vary: host`.
- Hashed pictures and scripts keep the long cache the build gives them.

## 8. Steady: every journey, four layouts, two engines, no flakes

Roadmap line 140 and the queue row's "20 green runs on main" are one requirement seen twice: the suite has to be something a switch can be trusted to.

- **"Steady"** is the fresh-start spec's word (section 8): the last 20 runs of the full suite on `main` all passed. Here that is read as: the last 20 completed `CI` runs for a push to `main` each have `conclusion: success` and `run_attempt: 1`. A run that went green on a second attempt is a flake that was retried, and it resets the count.
- **The audit** (Unit F) reads every red `CI` push run on `main` since `2026-12-12`, names the test that failed, and for each either fixes the cause or deletes the test with a reason, as `docs/superpowers/flaky/README.md` asks. It never adds a retry, a longer wait, or a sleep. `playwright.config.ts` keeps `retries: 0`.
- **The two open records**, `2026-12-12-postgres-connection-count-lag.md` and `2026-12-12-report-card-sending-overlap-webkit.md`, are each closed with what was done.
- **Four layouts, both engines.** The audit lists every journey file against the four layouts and both projects and adds what is missing, so that no journey passes at only one size. A journey that is truly about one size (the sideways hero button, the phone's first-load budget) says so in its title. For `legal.pw.ts`, `frame.pw.ts`, and `feed.pw.ts`, which Units B and D own, the audit names what is missing and the owning unit adds it.
- **The fixture.** `openApp`'s default path becomes `/feed`. With the landing at `/`, a signed-out `openApp(page)` would wait on the wrong page. Unit A makes this change before any page moves, with `/` still redirecting, so it is a no-op the day it lands. The frame journey "the frame redirects to Fresh with the top row, tabs and menu" is renamed and re-pointed by Unit D, with its line in `features.md`.
- **The three assertions the landing makes false** are changed by Unit D, in the PR that makes `/` answer `200`, and by no unit before it: `feed.pw.ts` line 40 (a signed-out `GET /` is `200` and the journey opens `/feed` itself; the signed-in `307` is proved in `landing.pw.ts`), and the Back assertions at `legal.pw.ts` line 187 and `frame.pw.ts` line 171 (Back from a long read ends on `/`). Until that PR each of the three passes untouched (section 1.2).
- **No workflow change is needed for any of this.** If the audit finds a suite that should be cut differently, that is Gate 2 and waits for a yes.

## 9. Cutover and rollback runbook

This section is the design of `docs/superpowers/cutover.md`, which Unit G writes and Unit H follows. Everything in 9.1 marked "read" is read-only and may be run by anyone. Every other step changes a live system and is taken only in a sitting where the owner has said yes to that step by name. No token, account id, or zone id is ever written in the runbook, a PR, a log, or a commit; the commands read them from the environment of the person running them.

### 9.1 Pre-flight

Each line is ticked with its evidence (a command's output, a link to a run, or the owner's dated words) in the cutover issue. One line not ticked stops the switch.

| # | Check | Kind |
|---|---|---|
| 1 | Slice 5 is merged, and Slice 5b is either merged or ruled later by the owner (section 15, decision 12) | read |
| 2 | **Steady:** the last 20 `CI` push runs on `main` are green on their first attempt (command below) | read, Gate 4 (c) |
| 3 | Units A to G are merged and the newest deploy to `workers.dev` is green | read |
| 4 | **The owner's words:** the owner has read `/`, `/terms`, `/privacy`, `/cookies`, `/help` and its pages, and `/legal/maker-agreement` on the `workers.dev` address and said yes; decisions 1, 2, and 3 of section 15 are answered | Gate 6 |
| 5 | **Clips:** the production `encode` and `verify` of `scripts/reencode-clips.ts` have run and every clip on the production feed plays as MP4. The `clean-hls` step may follow the switch; it needs its own second yes either way. **PASS (2026-12-20, read-only, production):** 4/4 clips exist with full MP4 ladders matching DB, Range requests verified on `workers.dev`, `moov` before `mdat` and start `0` (`hls: 138`; no `encode` needed; `clean-hls --delete` not run; 2/4 `verify` hit a `ffprobeJson` `pipe:0` EPIPE bug on files > ~64 KB, fixed separately). | Gate 4 (a) |
| 6 | **The private Worker:** the `RukenPrivate` switchover is merged and deployed, and `/healthz/feed` on `workers.dev` says the picker answers. If it is not done, the switch may still go ahead on the public order, which How the feed works already describes. **DONE (2026-12-20 19:22 UTC):** `RukenPrivate#33` merged at `4a5b629` and deployed; `/healthz/feed` alternates `private`/`partial` as expected on cold copies; move `private-worker.yml` deploy health check to `ruken.io` after the switch. | Gate 4 (b) |
| 7 | **Live vendors** Confirm required secrets and both hosts for webhooks, the GitHub callback, PostHog and Resend. Move single-address integrations at step 1 of 9.2. Sentry accepts all domains. `COINFLOW_*` no longer blocks launch. Missing `DIDIT_*` blocks only 18+ games. Confirm launching without Didit with the owner. Never set sandbox keys on `ruken`. Confirm with the owner before removing `TEXT_ALLOWLIST`, which must go before open sign-up. | Gate 3 |
| 8 | **The walk** On `workers.dev`, walk from landing through sign-up, Join free and Play, then sign out and back in. Walk the age check only once Didit is live. Sentry consent is confirmed. PostHog delivery remains unproven. Verify that a visit reaches it only with the second switch on. | Gate 3 (spend) |
| 9 | **The hostname today:** how `ruken-offline` holds `ruken.io` is read from the zone: a Custom Domain or a zone route, with its pattern. The DNS records for `ruken.io` and `www.ruken.io` are read. `https://ruken.io/` answers `503` with the Back soon page | read |
| 10 | **Two version ids are written down:** `ruken`'s current one and one known-good older one that `npx wrangler versions list --name ruken` still shows; and `ruken-offline` is confirmed to exist with a live deployment | read |
| 11 | **The data's way back:** Neon's history window is read with the corrected filter of 9.6, and the UTC time just before the switch is written down | read |
| 12 | **The record PR** (Unit H) is open, reviewed, and green, and is not merged | read |
| 13 | **A freeze:** no other PR merges to `main` from step 1 of 9.2 until the record PR's deploy is checked | the lead's call |

```sh
# Check 2. Expect {"runs":20,"green":20}.
gh run list --workflow ci.yml --branch main --event push --status completed --limit 20 \
  --json conclusion,attempt \
  --jq '{runs: length, green: ([.[] | select(.conclusion == "success" and .attempt == 1)] | length)}'

# Check 9. Expect 503 before the switch.
curl -sS -o /dev/null -w '%{http_code}\n' https://ruken.io/

# Check 10.
npx wrangler versions list --name ruken
npx wrangler deployments list --name ruken-offline
```

### 9.2 The switch

Three steps, in this order. The order matters: the app must believe it lives at `ruken.io` before the first visitor arrives there.

1. **Tell the app its address.** Set `SITE_ORIGIN` and `BETTER_AUTH_URL` on `ruken` to `https://ruken.io` (Gate 3). Setting a secret publishes a new version; its id is written down. From now on a page asked for on `workers.dev` answers `308` to `ruken.io`, which still shows Back soon, and `/health` on `workers.dev` still answers. Nobody real is on `workers.dev`, so nobody is harmed by the gap.
2. **Move the hostname** (Gate 4 (d)). The mechanism found in check 9 is kept, and only its target changes:
   - **A Custom Domain:** one call to `PUT /accounts/{account_id}/workers/domains` naming the hostname, the zone, and the Worker `ruken`, with `"override_existing_origin": true`. Without that flag Cloudflare answers `409` and nothing changes. The DNS record and the certificate are Cloudflare's and are already there.
   - **A zone route:** the existing route is pointed at `ruken`, in the dashboard or through the route's own API address, read from Cloudflare's API reference on the day. The route is edited, not deleted and made again, so there is no moment with no Worker on the hostname.
   - Either way it is one change. Changing which mechanism `ruken.io` uses is not cutover-day work.
3. **Smoke checks** (9.4). If one fails and the cause is not plain within minutes, go back (9.5) and find out with the site safely offline.

Then the record PR is merged (9.3), its deploy is checked, the vendors that took one address are moved, the `RukenPrivate` health-address variable is set to `https://ruken.io` by the owner, and the freeze ends.

### 9.3 The record, and the two things Cloudflare's pages do not say

After the switch the repository must say what is true, or the next deploy may undo it. Unit H's PR:

- adds `routes` for `ruken.io` under `env.production` in `wrangler.jsonc`, in the shape of the mechanism that is live (a `custom_domain` entry, or a pattern with its zone), and writes `"workers_dev": true` inside `env.production` itself, beside the `routes`, keeping the top-level one as well. Today only the top level says it. Cloudflare's default turns `workers.dev` off once a route is listed, and `deploy.yml` fails without a `workers.dev` address in the log, so the environment that gains the route says so in its own block and does not lean on inheritance;
- turns the two guard tests round: `tests/cloudflare/wrangler.test.ts` now requires exactly that one `ruken.io` entry under `env.production` and nothing else, and none at the top level or in `cloudflare/preview/`, and it asserts `production.workers_dev === true` beside the `config.workers_dev` check it has today; `tests/workflows.test.ts` line 477 allows `https://ruken.io/health` in `deploy.yml` and `uptime.yml` and nowhere else;
- has `deploy.yml` and its rollback job ask `/health` on `https://ruken.io` as well as on `workers.dev`, and `uptime.yml` ask `https://ruken.io/health` (Gate 2);
- sets the owner's yes in `src/features/pages/legal/signed.ts` (section 10, invariant 9);
- changes `AGENTS.md` line 77 and the comments in `wrangler.jsonc` and `deploy.yml` that say `ruken.io` stays on `ruken-offline`.

Two behaviours are not stated on the Cloudflare pages read for this spec: what `wrangler deploy` does when its file lists a hostname another Worker holds, and whether a deploy removes a hostname its file does not list. The plan above relies on neither: the hostname is moved by the documented call, the freeze keeps any deploy from running between the move and the record, and the record PR's own deploy is checked with the smoke script before the freeze ends.

**A rehearsal settles both, and is recommended** (section 15, decision 7; it changes the Cloudflare account, so it needs a yes). On a throwaway hostname of the zone, attach a Custom Domain to one Worker, deploy `ruken-preview` with that hostname listed and then with it not listed, read what Wrangler does each time, and delete the hostname. If a deploy takes a listed hostname cleanly, the freeze can be short. If a deploy removes an unlisted one, the rollback in 9.5 must revert the record before anything else deploys.

### 9.4 Smoke checks

`bun scripts/smoke.ts <origin>` sends only `GET` and `HEAD`, carries no cookie and no credential, refuses an origin that is not `https` (or `localhost`), and prints one line per check. It runs against a local build in CI, against a preview, against `workers.dev`, and against `https://ruken.io`.

| Check | Expect |
|---|---|
| `/health` | `200` and ok |
| `/` with no cookie | `200`, the landing's title, `cache-control: private, no-store`, no `x-robots-tag` on `ruken.io` |
| `/feed` | `200` |
| `/about`, `/terms`, `/privacy`, `/cookies`, `/help`, each help page in the matcher | `200` |
| `/robots.txt`, `/sitemap.xml` | `200`; on `ruken.io` the sitemap is named and every address in it begins `https://ruken.io` |
| `/me/computers`, `/followed`, `/your-turn` | `308` to their V2 addresses |
| `/help/not-a-page`, `/no-such-place` | `404` and the app's own page, not a Worker error |
| An `/api/v1` read with no token | The app's own JSON refusal, not `ruken-offline`'s `503` |
| With `--also <workers.dev origin>`: `/` there | `308` to `https://ruken.io/`; `/health` there `200`; `/healthz` there `308` to `/health` on the same host |

By hand, after the script: a returning V1 member opens `ruken.io` and is either still signed in or signs in with their number; they see the cookie notice once (their V1 choice reads as both off); a game plays; with both switches off the browser sends nothing to Sentry or PostHog; the outage issue, if one is open, closes at the next uptime run.

**The CLI works again** (roadmap line 141): from a checkout, with `RUKEN_URL` unset, `node packages/ruken/bin.js` signs in through `/me/link`, lists the account's games, and signs out. Its contract tests already pass in CI; this is the one check against the real address. Publishing the package to npm is a separate yes (Gate 4 (e); section 15, decision 8).

### 9.5 Going back

Three levers, each for a different fault. In the first hour, if in doubt, use the first: the Back soon page is honest and loses nothing.

| Fault | Lever | Notes |
|---|---|---|
| The site is broken for visitors and the cause is not known | **Point `ruken.io` back at `ruken-offline`**: step 2 of 9.2 in reverse, the same single change. Then set `SITE_ORIGIN` and `BETTER_AUTH_URL` back to the `workers.dev` address so the app can be walked there. | If the record PR is merged, revert it as well, straight away, and check after the revert's deploy that `ruken.io` is still on `ruken-offline`: a file that still lists `ruken.io` may take the hostname again at the next deploy. |
| One bad version, the site otherwise fine | `gh workflow run deploy.yml -f rollback=<version id>` with an id from check 10 | Cloudflare changes no binding on a rollback, refuses one across a Durable Object class change or a bucket that is gone, and reaches only the 100 newest versions, none deleted after 30 days. The older version answers on every address the Worker holds, `ruken.io` included. This slice adds no migration, so any version from within the slice runs on the database as it is. |
| Data written wrongly | Neon's point-in-time restore, as `rollback.md` says | The window read on 2026-12-12 was 6 hours. From the first real sign-up, a restore throws away what real people did after the chosen time: it needs the owner's word, by name, every time. |

A rollback does not undo a migration, a secret, a bucket's contents, or a vendor's setting. After any lever, `scripts/smoke.ts` runs against wherever the site now is.

### 9.6 Fixes to `rollback.md`

- `plan.md` line 273: the page names how to find a version Cloudflare still holds (`npx wrangler versions list --name ruken`) and says to write one down before a risky change. It names no fixed id.
- `plan.md` line 274: the Neon filter becomes `jq '(.projects? // .)[] | {name, history_retention_seconds}'`, which reads both shapes `neonctl` prints.
- It gains the limits read from Cloudflare's rollback page (above), and a line that hostnames are not something a version rollback moves.

### 9.7 The V1 repository

Roadmap line 142. Read on 2026-12-19: `RukenApp/RukenAppV1` is already archived, and #508, #512, #514, #515, #516, and #517 are open there; #513 is merged. Nothing is left to do but confirm and record it:

```sh
gh api repos/RukenApp/RukenAppV1 --jq '.archived'                       # expect true
gh pr list -R RukenApp/RukenAppV1 --state open --json number --jq '[.[].number] | sort'
# expect [508,512,514,515,516,517]
```

- Unit I ticks line 142 with that output, and words the tick to say #513 was merged before the archive.
- Nothing is merged, closed, or commented on in the V1 repository. An archived repository cannot be changed, and it is not un-archived for a note.
- If the owner meant a different repository or wants the archive done again after the switch, that is the owner's irreversible action to take (Gate 4 (f)).

## 10. Feature architecture, words, rules, and security invariants

No new layer, no barrel, no table. The pages are the `pages` feature's, the host rule is the shell's, and routes stay thin.

```text
src/features/pages/
  LongRead.svelte          # gains: the short version, the contents list, the draft line (Unit A)
  PageHead.svelte          # title, description, canonical, Open Graph (Unit A)
  SiteFoot.svelte          # the foot; Unit A with the links that exist, Unit D completes it
  changed.ts               # one date per page that shows "Last updated"
  legal/
    cookies.ts             # the one list of cookies both pages read (Unit B)
    signed.ts              # OWNER_READ: the UTC time of the owner's yes, or null; LAWYER_READ (Unit A; set by Unit H)
  help/
    articles.ts            # ids, topics, what is listed where (pure)
    search.ts              # the filter (pure)
    HelpHome.svelte  HelpTopic.svelte  HelpAnswer.svelte
  landing/
    wall.ts                # six posters from a feed page (pure)
    Landing.svelte  LandingHero.svelte  LandingBand.svelte  LandingCard.svelte  Wall.svelte
    art/
src/features/shell/
  Frame.svelte             # Back gains ?from= and backTo (Unit A)
  back.ts                  # the same-site check for ?from= (pure; Unit A)
  consent-routes.ts        # the new ids (Unit A)
  host.ts                  # the one-host rule and who may be indexed (pure; Unit E)
  old-addresses.ts         # V1's addresses, as a table (pure; Unit E)
src/hooks.server.ts        # asks old-addresses.ts, then host.ts (Unit E)
src/lib/words/
  site/    {shape,en,index}.ts   # the landing, the foot, the reading frame's labels
  legal/   {shape,en,index}.ts   # Terms, Privacy, Cookies
  help/    {shape,en,index}.ts   # Help, answers, guides, How the feed works
src/params/
  index.ts                 # defineParams: article and topic (Unit C), then bare (Unit E)
  article.ts  topic.ts     # no import (Unit C)
  bare.ts                  # no import (Unit E)
src/routes/
  +page.server.ts  +page.svelte        # the landing or the 307
  about/  terms/  privacy/  cookies/
  help/  help/topic/[topic=topic]/  help/[article=article]/
  robots.txt/+server.ts  sitemap.xml/+server.ts
  [bare=bare]/+page.server.ts          # /<handle>: 308 to /@<handle>, or error(404)
scripts/smoke.ts
docs/superpowers/cutover.md
```

### Words

- Each of the three folders follows `src/lib/words/maker/`: a shape, a file per language, and a picker over `import.meta.glob`, so a page loads only its own words in its own language.
- **`en.ts` leaves this slice smaller than it entered.** `privacy`, `cookiePage`, and `longRead` move out (Unit A), and `gettingIn.termsParts` is deleted (Unit B). Unit A moves every caller of the three keys in the same PR: `src/routes/privacy/+page.{svelte,ts}`, `src/routes/cookies/+page.{svelte,ts}`, `CookieChoices.svelte`, `LongRead.svelte`, and the words `tests/journeys/legal.pw.ts` reads. Four short labels are the only additions: the Settings rows `Help`, `What is Ruken?`, and `Terms`, and the `What is Ruken?` link on sign-in and Join (Unit D). The notice's own words (`cookies`) stay: the notice is on first loads.
- A long read's words are data, not markup: headings, paragraphs, lists, and links by name, as `privacy` is shaped today. No page of this slice holds a sentence in a `.svelte` file, and the lint that finds raw words gets no exemption.
- A number a page states (a price, a clip length, the days before a purge) is read from the rule that owns it and placed into the sentence. It is never typed into a words file.

### Architecture rules (`tests/architecture.test.ts`)

1. `pages` stays the last feature layer, with no barrel and no path to Prisma. The landing's wall is read by the route from the feed's server barrel and handed down as plain data.
2. **Both walks from the feed's barrel hold the new folders.** The file walks from `src/features/feed/feed.browser.ts` twice: the barrel walk on `imports()` and the first-load walk on `staticImports()`. Unit A adds `src/lib/words/(site|legal|help)/` and `src/features/pages/` to the forbidden pattern of each walk, beside what Slice 5 put there, and adds no third walk.
3. Nothing outside `src/features/pages/` and `src/routes/` imports the three words folders.
4. `host.ts`, `old-addresses.ts`, `back.ts`, `articles.ts`, `search.ts`, and `wall.ts` import nothing that touches the network, the clock, or the database.
5. Every route id has a consent class (the test that exists); the new ids are added by Unit A alone, `/[bare=bare]` among them as `show`.
6. The Origin check on mutations is untouched: this slice adds no form action and no `POST`.
7. **GitHub's addresses.** The test at line 396 keeps its ban and gains one allowed place: a file under `src/lib/words/site/` or `src/lib/words/help/` may hold `github.com`, and only as a static public link. In those two folders every `github.com` is part of a literal that begins `https://github.com/`, and no file holds `api.github.com` or a call to `fetch`. Everywhere else in `src/` the rule stands as it is, so nothing outside `src/features/gamefiles/github*.ts` can call GitHub's API. Unit A, the one owner of `tests/architecture.test.ts`, writes this before either link exists, so Unit C's `/help/github` and Unit D's repository link pass and neither unit touches the test.
8. **Matchers import nothing.** `src/params/index.ts` may import only `@sveltejs/kit/params` and the matcher files beside it. Every other file in `src/params/` has no import of any kind (`imports(path)` is empty, a type import included), but for the one type import `question.ts` has today. Unit A writes the rule over the folder, so it holds `article.ts`, `topic.ts`, and `bare.ts` from the day each is added. Kit loads every matcher on `/feed`, so this rule is what keeps Help's and the pages' code out of the feed's first load. The article matcher holds its list as its own pattern, and a test of Unit C's holds that pattern equal to the ids in `articles.ts`.

### Security invariants

1. **No raw English.** Every word a person reads comes from `src/lib/words/`.
2. **Nothing private in the words.** The three folders name no games host, no rule of the private Worker, no vendor id, no account or zone id, and nothing from V1's internals. A test fails on anything shaped like a phone number or an email address in them, other than a contact the owner has given (section 15, decision 2).
3. **`Cache-Control`.** `/` is `private, no-store`. No HTML page answers `public` or `s-maxage`. Only `/robots.txt` and `/sitemap.xml` are shared-cacheable, with `vary: host`.
4. **Nothing is tracked before a choice.** On `/`, `/about`, `/terms`, `/help`, and a help page, a visitor with no cookie makes no request to PostHog or Sentry, writes nothing to the browser's storage, and is set no cookie the Privacy page does not list as always on. A journey proves it on both engines.
5. **No dead link.** Every link in the three folders and on the pages that begins `/` resolves to a route of the app (a static test over the route tree), and a journey taps every link on the landing, the foot, and Help. No page links to the help chat, the texts page, the apps, How we decide, or an inbox.
6. **No open redirect.** `?from=` is honoured only for a path on this site (`back.ts`). The one-host rule answers only with the request's own URL after its `protocol` and `host` are replaced, and only when that URL's `origin` is `https://ruken.io` (section 7.1). An old address answers only with a fixed path from the table, on the host that was asked. `/<handle>` sends only to `/@` followed by the handle the matcher admitted. No redirect is built from a value read as an address, and none by joining strings into one.
7. **The help search stays on the device.** It makes no request and is not reported.
8. **The wall shows only what a stranger may see:** live games through `liveGames` and `canList` for no known age, never an 18+ game, a game not out yet, or a playtest.
9. **The switch waits for the owner's words.** `signed.ts` holds `OWNER_READ`, null until the owner's yes. The guard test Unit H turns round passes with a `ruken.io` route only when `OWNER_READ` is set and its UTC calendar day (`YYYY-MM-DD`) is not before the UTC day of the newest of the Terms', Privacy's, and Cookies' `Last updated` dates. Days are compared, not instants: `changed.ts` writes each date as midday UTC, so a yes given at 09:00 UTC on the day a page last changed would fail a comparison of instants, and passes this one. So a legal page changed on a later day than the yes needs a new yes before the next deploy to `ruken.io` goes green. A day cannot tell a change made later on the day of the yes, so a PR that changes a legal page's words on that same day sets `OWNER_READ` back to `null`, and Neon checks that it did. The draft line shows while `LAWYER_READ` is false.
10. **No secret's value** is read, printed, or needed by a test, a story, the smoke script, or the runbook.
11. **Off the public host, nothing is indexed:** `x-robots-tag: noindex` and a closed `robots.txt` everywhere but `ruken.io`.
12. **The pages set no cookie and keep nothing** of their own.

### State attributes (`data-state`)

- Landing: `ready`; its wall `ready`, `empty`.
- A long read and a help page: `ready`.
- Help's search: `idle`, `some`, `none`.
- `CookieChoices`: unchanged.

## 11. Acceptance criteria

1. A signed-out visitor at `/` reads the landing's parts in the order of section 2.1 and reaches the feed with `Start playing`; a signed-in person at `/` is on `/feed`; `/about` shows the landing to both, with `Back to the feed` for the second.
2. The landing holds no line section 2.2 rules out, no acceptance rate, and no `Get the apps`.
3. The wall shows up to six live games a stranger may see, each a link to its game page; with none, the page still answers `200`.
4. The landing's first load is under `150 * 1024` bytes compressed and its hero is painted within 2.5 seconds on 4G at `360x640`; the blue button is on the first screen at all four layouts and the four landscape tablet sizes.
5. `/terms` opens for anyone, shows its date, the draft line while `LAWYER_READ` is false, the short version, and V1's sections with the deltas of section 3, and leads to the maker agreement, Privacy, and How the feed works.
6. Sign-up and Join link to `/terms` and `/privacy`, the keyboard alone reaches both, and neither opens an inline card.
7. `/privacy` opens for anyone with V1's sections and every delta of section 4, including one line each for what Slices 4 and 5 keep.
8. Every cookie and stored value the code sets is named on Privacy and on Cookies, and neither names one the code does not set.
9. `/cookies` shows the two switches; a change is kept at once; the notice's `Read the whole Cookies page` opens it; no notice is drawn over `/cookies` or `/privacy`.
10. `/help` lists four topics; typing filters on the device; every answer of section 6.2 ruled in opens, and none ruled out is listed or reachable.
11. V1's four help addresses answer; each guide is listed on Help, needs no account, and its how-tos come back to it.
12. How the feed works and Why we check games state nothing `main` does not do.
13. No page of this slice has a dead link, and none links to a feature of Slices 5b, 7, 8, 9, 10, or 11.
14. With `SITE_ORIGIN` on `ruken.io`, a page on a `workers.dev` host answers `308` to the same path and query on `ruken.io`, and the `Location`'s origin is `https://ruken.io` whatever the path; `/health`, `/healthz`, jobs, webhooks, the API, and media answer where they are asked; nothing redirects on a preview or on `localhost`.
15. `robots.txt` and `sitemap.xml` answer as section 7.2 says, and every page off `ruken.io` is `noindex`.
16. Every V1 page address has a ruling in the test and answers as section 7.3 says; `/me/computers` reaches `/settings/devices`; `/<handle>` reaches `/@<handle>` for a maker, and a one-word address no maker has answers `404` with the app's own page.
17. Every page passes the accessibility bar: one `h1`, headings in order, a skip link, visible focus, 44 by 44 targets, contrast at AA, reduced motion honoured, and the long reads readable at 200% zoom at `360x640` with no sideways scroll.
18. Every new block has stories at the four layouts on both engines, and every journey below passes on both engines with no retry.
19. Every journey in the repository runs at all four layouts on both engines, or says in its title which size it is about; both flaky-test records are closed.
20. `/feed`'s first-load number is printed in the PRs of Units A, B, and D and is not higher than before the unit.
21. `scripts/smoke.ts` passes against the local build in CI and sends nothing but `GET` and `HEAD`.
22. `docs/superpowers/cutover.md` holds sections 9.1 to 9.7 as steps, with no token, account id, zone id, phone number, or email address, and `rollback.md` has the fixes of 9.6.
23. Until Unit H, `wrangler.jsonc` and the workflows hold no `ruken.io` route or address, and the two guard tests are unchanged.
24. After the switch: `scripts/smoke.ts https://ruken.io` passes; the CLI at its default address signs in and lists games; the record PR's deploy leaves `ruken.io` on `ruken`; `plan.md` lines 138 to 142 are ticked with evidence.

## 12. Plan: ordered PR-sized units

Nine units. A to G are each one branch and one PR with a preview link, written by **Astra**, reviewed independently by **Neon** against `REVIEW.md`, with UI units also reviewed at real device sizes against `site.html` by **Opus**, and merged with a merge commit once those reviews pass and `gate` is green, with no wait for an owner sign-off on a screen (Gate 5). The queue row makes the slice wait on Slice 5 merged and on 20 green runs. Here the first gates Unit A and the second gates Unit H: the green runs are earned partly by Unit F's own work, so they cannot come before it (section 15, decision 19). Unit H is different in kind: it is the owner's sitting.

```mermaid
flowchart LR
  S5[Slice 5 merged] --> A[Unit A: Foundations]
  A --> B[Unit B: Terms, Privacy, Cookies]
  A --> C[Unit C: Help]
  A --> F[Unit F: Steady]
  B --> D[Unit D: The landing]
  C --> D
  D --> E[Unit E: One address]
  E --> G[Unit G: Runbook and smoke]
  F --> G
  G --> H[Unit H: The switch and its record]
  OK[Steady, Slice 5b ruled, Gates 3, 4, and 6: the owner's yes] --> H
  H --> I[Unit I: The last sync]
```

Widest moment: `B`, `C`, and `F` side by side.

Why each edge is there:

- `A --> B`, `A --> C`: the words folders, `LongRead`'s new parts, `PageHead`, `SiteFoot`, `Frame.svelte`'s Back, the consent classes, and the architecture rules are Unit A's.
- `A --> F`: Unit A changes `openApp`'s default path; Unit F audits the journeys that call it.
- `B --> D` and `C --> D`: the landing links to `/terms`, `/help`, a help topic, and a guide. It must not merge with a dead link. Unit D also edits `GettingInSheets.svelte` and `JoinPage.svelte` after Unit B has, and the one Back assertion in `legal.pw.ts`.
- `D --> E`: the sitemap and the old-address test name every page of B, C, and D. With `C --> D` it also puts Units C and E in a row, so `src/params/index.ts` has one owner at a time.
- `E --> G` and `F --> G`: the smoke script checks Unit E's rules, and the runbook's first check is Unit F's result.
- `S5 --> A`: the queue row, and the owner's rule of 2026-12-12 14:01 UTC (`owner-rules.md` line 372): parallel builder threads "take independent items of the same slice only, never items of another slice". No unit of Slice 6 starts while Slice 5 is open, whatever files it touches. Units B, C, and D each read `main` for what Slice 5 shipped, so the pages never say more than `main` does.
- `OK --> H`: pre-flight 9.1. Nothing in Units A to G waits on it.

**Files that look shared, and their one owner at a time.**

- **`src/lib/words/en.ts`:** Unit A (three keys out), then Unit B (`termsParts` out), then Unit D (four labels in). Unit C never touches it.
- **The callers of the three keys Unit A moves:** `src/routes/privacy/+page.{svelte,ts}`, `src/routes/cookies/+page.{svelte,ts}`, `src/features/pages/CookieChoices.svelte`, `LongRead.svelte`, and `tests/journeys/legal.pw.ts` are Unit A's first, for the words' new home and nothing else, so Unit A builds and passes every suite on its own merge. The two route folders and `legal.pw.ts` then pass to Unit B, which waits on A.
- **`consent-routes.ts`, its test, and `tests/architecture.test.ts`:** Unit A alone, with every id of sections 1.1 and 7 added at once (`/[bare=bare]` as `show`) and every rule of section 10 written at once. A class or a rule for a file that does not exist yet harms nothing.
- **`src/features/shell/Frame.svelte` and `back.ts`:** Unit A alone. Units B, C, and D set `backTo`, `topRow`, and `menu` from their own loads and never edit the frame.
- **`src/params/index.ts`:** Unit C (registers `article` and `topic`), then Unit E (registers `bare`); `C --> D --> E` puts them in a row. Each proves its registration in a test file of its own, never in `tests/architecture.test.ts`.
- **`src/features/studio/CheckList.svelte` and `src/lib/words/maker/`:** Unit C alone in this slice, for the one link from Check and send to Why we check games and its label.
- **`SiteFoot.svelte`:** Unit A builds it with the links that exist that day. Units B and C render it and do not edit it. Unit D, after both, adds `Terms`, `Help`, and `Help for makers`.
- **`docs/superpowers/features.md`:** Unit A adds the headings of section 13; each unit adds its lines under its own heading in the PR that adds the test.
- **Journeys.** `tests/journeys/legal.pw.ts` is Unit A's (the words' new home), then Unit B's, then Unit D's for the Back assertion at line 187 alone. `frame.pw.ts` and `feed.pw.ts` are Unit D's. Unit F runs beside B and may run beside D, so it edits none of the three: its audit names what it finds in them and the owning unit makes the change. Every other journey that exists today is Unit F's to change.
- **No PR breaks a journey that exists.** Unit A adds `backTo` and sets none. Unit B sets `backTo: "/"` while `/` still redirects, so `legal.pw.ts` line 187 and `frame.pw.ts` line 171 still end on `/feed` and are not edited. Unit D makes `/` answer `200` and changes those two assertions and `feed.pw.ts` line 40 in the same PR. Unit E's `/[bare=bare]` leaves `not-found.pw.ts` passing with no edit.
- **Stories.** `src/stories/Pages.stories.svelte` is Unit A's. Units B, C, and D each add a stories file of their own under `src/stories/` and do not edit it.
- **Unit F's app fixes** touch no file another unit owns in this list. A fix that needs one goes to that unit as a finding.
- **`src/hooks.server.ts`:** Unit E alone.
- **`wrangler.jsonc`, the workflows, `AGENTS.md`, the two guard tests, `signed.ts`'s values:** Unit H alone.
- **Slice 5's files.** Unit D adds rows to `SettingsScreen.svelte`; Slice 5 changes where `You` leads but not that file's rows. If Slice 5's You page has replaced the Settings rows by then, Unit D adds its rows where Slice 5 put them.

| # | Unit | Waits on | Owns | Proves (criteria) |
|---|---|---|---|---|
| **A** | Foundations | this spec; Slice 5 merged | `src/lib/words/{site,legal,help}/{shape,index}.ts` and the moved keys in their `en.ts`; `en.ts` (three keys out) and those keys' callers, for the words' new home only: `src/routes/privacy/+page.{svelte,ts}`, `src/routes/cookies/+page.{svelte,ts}`, `src/features/pages/CookieChoices.svelte`, `tests/journeys/legal.pw.ts`; `LongRead.svelte`, `PageHead.svelte`, `SiteFoot.svelte`, `changed.ts`, `legal/signed.ts`; `src/features/shell/Frame.svelte` and `src/features/shell/back.ts` (`?from=` and `backTo`, with none set) and `tests/features/shell/back.test.ts`; `consent-routes.ts` and its test; `tests/architecture.test.ts` (every rule of section 10); `tests/support/phone.ts`; the headings in `features.md`; `src/stories/Pages.stories.svelte` | 9 (no notice on the two pages), 18 for its blocks, 20; `/privacy` and `/cookies` read as before, and Back ends where it did |
| **B** | Terms, Privacy, Cookies | A | `src/routes/{terms,privacy,cookies}/` (the last two after Unit A; each load sets `backTo: "/"`); `src/lib/words/legal/en.ts`; `src/features/pages/legal/cookies.ts`; `GettingInSheets.svelte` and `JoinPage.svelte` (the Terms link); `en.ts` (`termsParts` out); `tests/routes/privacy-cookies.test.ts`; `tests/journeys/legal.pw.ts` (after Unit A; line 187 left as it is); its own stories file | 5 to 9, 17, 18, 20 |
| **C** | Help | A | `src/routes/help/**`; `src/params/{article,topic}.ts` and their two lines in `src/params/index.ts`; `src/lib/words/help/en.ts`; `src/features/pages/help/`; `src/features/studio/CheckList.svelte` and `src/lib/words/maker/` (the one link from Studio's Check and send to Why we check games, and its label); `tests/journeys/help.pw.ts`; `tests/features/pages/help.test.ts`; its own stories file | 10 to 12, 17, 18 |
| **F** | Steady | A | every journey that exists today but `legal.pw.ts`, `frame.pw.ts`, and `feed.pw.ts`; `tests/support/` but `phone.ts`; `docs/superpowers/flaky/`; the app fixes its audit proves, each named in its PR and none in a file another unit owns | 19 |
| **D** | The landing | B, C | `src/routes/+page.server.ts`, `src/routes/+page.svelte`, `src/routes/about/`; `src/features/pages/landing/`; the landing's keys in `src/lib/words/site/en.ts`; `SiteFoot.svelte` (last links); `SettingsScreen.svelte` (three rows); `GettingInSheets.svelte` and `JoinPage.svelte` (`What is Ruken?`); `en.ts` (four labels); `tests/journeys/{landing,frame,feed}.pw.ts` (`feed.pw.ts` line 40 and `frame.pw.ts` line 171 change here); `tests/journeys/legal.pw.ts` (line 187 alone, after Unit B); `tests/journeys/site/landing-budget.pw.ts`; `tests/features/pages/links.test.ts`; its own stories file | 1 to 4, 13, 17, 18, 20 |
| **E** | One address | D | `src/features/shell/{host,old-addresses}.ts`; `src/hooks.server.ts`; `src/routes/{robots.txt,sitemap.xml}/+server.ts`; `src/routes/[bare=bare]/+page.server.ts`; `src/params/bare.ts` and its line in `src/params/index.ts` (after Unit C); the icon, the manifest, and `src/app.html`; `tests/features/shell/{host,old-addresses}.test.ts`; `tests/routes/v1-addresses.test.ts`; `tests/journeys/site/address.pw.ts` | 14 to 16 |
| **G** | Runbook and smoke | E, F | `docs/superpowers/cutover.md`; `docs/superpowers/rollback.md`; `scripts/smoke.ts` and its test | 21, 22, 23 |
| **H** | The switch and its record | G; pre-flight 9.1 all ticked (steady, Slice 5b ruled, Gates 3, 4, and 6); the owner's yes for each step | The sitting of 9.2; then `wrangler.jsonc` (the route and `"workers_dev": true` inside `env.production`), `tests/cloudflare/wrangler.test.ts`, `tests/workflows.test.ts`, `deploy.yml`, `uptime.yml`, `AGENTS.md`, `legal/signed.ts` | 24 (but the plan's ticks) |
| **I** | The last sync | H | `plan.md` (lines 138 to 142 ticked, the queue row, the follow-up rows this slice closes or opens); `cutover.md`'s "what happened"; a last pass of `features.md` | 24 |

### Review focus

- **Neon (code, security, tests):**
  - **A:** `/privacy` and `/cookies` render the same words as before the move; no key is added to `en.ts`, and every caller of a moved key is moved; both walks from the feed's barrel hold the new folders; the GitHub rule allows only a static link in the two words folders and still fails on a call; the matcher rule is written over the folder; Back with no `backTo` ends where it did, and `?from=` cannot leave the site; `openApp`'s change is a no-op that day; every new route id has a class and the test's patterns say why.
  - **B:** every V2 delta of sections 3 and 4 is made and no other sentence of V1 changed (a diff of V1's words against the new ones is in the PR); the cookie test reads the code and cannot be satisfied by a list typed by hand; numbers come from rules; no inline Terms card is left; the Slice 5 lines match what Slice 5 keeps.
  - **C:** the matcher holds exactly the answers ruled in; no answer names a step that cannot be done; `article.ts` and `topic.ts` import nothing and are registered; a link that carries `?from=` carries a path of this site; the search makes no request; How the feed works says nothing of the private picker's workings.
  - **D:** the wall cannot show an adult, unreleased, or playtest game; a failed read still answers `200`; `/` is `private, no-store`; signed-in and signed-out answers are right by cookie and cannot be confused by a cache; the budget number; no line of section 2.2 marked out is present; the three assertions `/` makes false are changed here and by no unit before.
  - **E:** the host rule can only send from `workers.dev` to `ruken.io`; `machine` routes never redirect; the cron's `ruken.internal` calls are untouched; the `Location` is the request's own URL with `protocol` and `host` replaced, and the `//evil.com` test is there; `/healthz` is never sent to another host; `/<handle>` cannot shadow a fixed address or redirect anywhere but `/@…`, is a page load whose 404 draws `+error.svelte`, and leaves `not-found.pw.ts` passing with no edit; `bare.ts` imports nothing; `noindex` off the public host.
  - **F:** no retry, sleep, or longer wait was added; each fix names its cause; a deleted test has its reason on record.
  - **G:** the script sends nothing but `GET` and `HEAD` and no credential; the runbook holds no secret and no id; each rollback lever names what it does not undo.
  - **H:** the record matches what is live; `"workers_dev": true` is written inside `env.production` and the test asserts it; the guard tests are turned round, not deleted; `OWNER_READ` is the time of a yes that `owner-rules.md` records, and the sign-off rule compares UTC days.
- **Opus (visual design, at real device sizes on the preview, against `site.html`):**
  - **B, C:** the long reads' measure, heading rhythm, and contents list at `360x640` and `1440x900`; 200% zoom; the reading frame with the notice over it; Help's topics and an answer's steps; the 404 inside Help.
  - **D:** each part against `#home`, in order, at the four layouts and the four landscape tablet sizes; the first screen with the notice over it; the wall with six, with two, and with none; the bands with their left-out lines closed up so no gap shows; the real app pictures; motion and reduced motion.
  - **A:** `SiteFoot` and the draft line.

## 13. Verification matrix and feature map

| What | Where | How |
|---|---|---|
| Lint, types, words, tokens | every unit | `pnpm lint`, `pnpm check`, `git diff --check` |
| Pure rules: `host.ts`, `old-addresses.ts`, `articles.ts`, `search.ts`, `back.ts`, `wall.ts`, the sign-off rule | Bun | `bun test` (no network, no clock) |
| Layers, consent classes, the feed's two walks, the matchers' imports, GitHub links, storage, the cookie list against the code, links against the route tree, V1's addresses, nothing private in the words, the two guard tests, the feature map, V1 pins | Bun | `bun test` |
| The wall's read beside the feed's own tests; `/<handle>` against real makers' pages | Postgres | `pnpm test:pg` |
| New and changed blocks (`LongRead`, `PageHead`, `SiteFoot`, `HelpHome`, `HelpTopic`, `HelpAnswer`, `Landing` and its parts, `Wall`) | Storybook, Chromium and macOS WebKit | `pnpm stories`: every story at `360x640`, `820x1180`, `844x390`, and `1440x900` |
| The journeys below | Chromium (Linux) and WebKit (macOS), four layouts | `pnpm journeys`: the built app on `wrangler dev`, local Postgres, the seed; state waits within `WAIT_BUDGET_MS`; the four edge cases (leaving mid-request, a slow network, a failed network, `360x640`) |
| Build and size | every unit | `pnpm build`; `/feed`'s first-load number in the PRs of A, B, and D; the landing's in D |
| Workflows | Unit H | `actionlint` |
| Smoke | Unit G onward | `bun scripts/smoke.ts` against the local build in CI; by hand against a preview, `workers.dev`, and `ruken.io` |
| Preview and landscape tablets | every PR | the preview link walked at real sizes on both engines, with `1024x640`, `1080x660`, `1133x590`, and `1024x520` checked in review as `REVIEW.md` says |
| The switch | Unit H | the pre-flight table, the smoke table, and the hand checks of section 9, each with its evidence in the cutover issue |

### Journeys for `docs/superpowers/features.md`

Each line is added in the PR that adds its test (the feature-map test fails on a line with no test), under the heading Unit A made for that unit. The lines under "Privacy and Cookies (slice 1)" that still hold are kept; one a new line replaces is removed in the same PR.

Under **The landing (slice 6)**:

- `tests/journeys/landing.pw.ts` › `a stranger reads what Ruken is, in order, and goes to the feed`
- `tests/journeys/landing.pw.ts` › `a signed-in person opening ruken.io lands on the feed, and About shows them the way back`
- `tests/journeys/landing.pw.ts` › `a maker goes from the landing to the help for makers`
- `tests/journeys/landing.pw.ts` › `the landing's foot leads to the terms and the privacy pages, with no underline`
- `tests/journeys/landing.pw.ts` › `the landing links to Ruken's code on GitHub`
- `tests/journeys/landing.pw.ts` › `the wall shows games a stranger may see, and the page stands with none`
- `tests/journeys/landing.pw.ts` › `the blue button is on the first screen at every size`
- `tests/journeys/landing.pw.ts` › `every link on the landing and its foot goes somewhere`
- `tests/journeys/landing.pw.ts` › `a new visitor is tracked by nothing until they choose`
- `tests/journeys/site/landing-budget.pw.ts` › `the phone landing stays under 150 KiB and shows its hero within 2.5 seconds on 4G`
- `tests/journeys/frame.pw.ts` › `the frame opens Fresh with the top row, tabs and menu`

Under **Terms, Privacy and Cookies (slice 6)**:

- `tests/journeys/legal.pw.ts` › `terms open for anyone, say they are a draft, and lead to the maker agreement and to privacy`
- `tests/journeys/legal.pw.ts` › `privacy opens for anyone, says it is a draft, and leads to the terms`
- `tests/journeys/legal.pw.ts` › `sign-up links to the terms and to privacy, and the keyboard alone reaches them`
- `tests/journeys/legal.pw.ts` › `the Privacy page names what marks, follows, sends, reviews and talks keep`
- `tests/journeys/legal.pw.ts` › `the Cookies page lists every cookie and keeps a changed switch`
- `tests/journeys/legal.pw.ts` › `a long read is readable at twice the size on a phone`

Under **Help (slice 6)**:

- `tests/journeys/help.pw.ts` › `Help lists its topics and a typed word narrows the answers`
- `tests/journeys/help.pw.ts` › `a word with no answer says so and leads back to the topics`
- `tests/journeys/help.pw.ts` › `every guide is listed on the help page and opens`
- `tests/journeys/help.pw.ts` › `the guide needs no account, and its how-tos come back to it`
- `tests/journeys/help.pw.ts` › `How the feed works opens at its old address and says what Ruken never does`
- `tests/journeys/help.pw.ts` › `an answer that does not exist shows the way back to Help`
- `tests/journeys/help.pw.ts` › `every link on Help goes somewhere`

Under **One address (slice 6)**:

- `tests/journeys/site/address.pw.ts` › `an old address from V1 lands on its new page`
- `tests/journeys/site/address.pw.ts` › `a maker's old address without the @ opens their page`
- `tests/journeys/site/address.pw.ts` › `robots and the sitemap answer, and a preview is kept out of search`

## 14. Plan coverage

### 14.1 The roadmap's lines

The five items under "Slice 6: ruken.io switch" (`plan.md` lines 138–142), in order:

| Plan item | Section | Criterion | Unit |
|---|---|---|---|
| As V1: the About page for players and makers, and How the feed works (138) | 2, 6.3 | 1 to 4, 11, 12 | D, C |
| About, Terms, Privacy, Cookies and Help ported in glass (139) | 2 to 6 | 5 to 13, 17, 18 | B, C, D |
| Every journey passes on all four layouts, Chromium and Safari, with no flakes (140) | 8 | 18, 19 | F, and each unit for its own |
| ruken.io switches to the new app; the CLI works again (141) | 7, 9 | 14 to 16, 21 to 24 | E, G, H |
| RukenApp archived (its open PRs #508 and #512 to #517 are left unmerged; archiving freezes them) (142) | 9.7 | 24 | I |

The queue row's "20 green runs on main" (line 223) is pre-flight check 2. The slice-end row (line 224) is not this spec's.

### 14.2 Scope rulings: `plan.md` rows tagged slice 6 that lines 137–142 do not name, and what other slices handed here

Line numbers at `5384775`. Each row is ruled in or out here so none is dropped silently. Rows ruled out are added to `plan.md` under their slice by Unit I if they are not already there.

| Row (`plan.md` line, or the spec that handed it on) | Ruling |
|---|---|
| How the feed works page (371) | In, section 6.3 |
| About page for players and makers, drawn `#home` and `#home.rateon` (527) | In, section 2. `#home.rateon` is built as a state of the band and shown only when a real number exists; no number is typed (section 2.2) |
| Terms, Privacy, Cookies, Help ported: "V1's full text comes in at slice 6" (528) | In, sections 3 to 6 |
| Topic 12, texts, help and Ruken's own pages (316): the landing, Terms, Privacy, Cookies, Help with its articles and topics | In, as sections 2 to 6 rule each part |
| Topic 12: the texts Ruken sends (`#texts`), and the texts rows (523) | Out → Slice 11 |
| Topic 12 and row 526: the help chat, `Ask Ruken`, `Text HELP`, a person taking over | Out → Slice 11. Help ends without a `Still stuck?` card (section 6.1) |
| Topic 13, apps (317): `Get the apps`, store pages, push, open in the app | Out → Slice 11 |
| How we decide (`#decide`), in the mockup's foot | Out → Slice 8 |
| Why we check games; How it works (327; Slice 4's spec handed it to Slice 6 "with the other long reads") | In, section 6.5 |
| "Our texts" link on Privacy (287) | Out → Slice 11, when the texts page exists |
| The rollback runbook's two faults (273, 274) | In, section 9.6 |
| Dates through `Intl` (280) | Kept as ruled; section 4 |
| The production re-encode and HLS clean-up (87) | Not this slice's work to build. It is pre-flight check 5 and Gate 4 (a) |
| The `RukenPrivate` switchover (91, 216), and its health address "`ruken.io` from slice 6" (Slice 2's spec) | Not this slice's work to build. It is pre-flight check 6; the variable is set after the switch (section 9.2) |
| `/` answers `307` to `/feed` "until slice 6 puts the landing here" (Slice 2's spec) | In, section 1.1 |
| `/api/still/<key>`, held for "the landing, slice 6" (Slice 2's spec) | Not ported. The wall uses posters (section 2.3) |
| Production's address "`https://ruken.io` from Slice 6" (`SITE_ORIGIN`, Slice 3's spec) | In, section 9.2 step 1 |
| The maker agreement's full legal text, "the owner's to give before Slice 6 opens `ruken.io`" (Slice 4, decision 6) | Gate 6: pre-flight check 4. This slice changes no word of `/legal/maker-agreement` |
| Privacy lines for GitHub, page reports, and playtests (Slice 4, decision 16) | In, section 4 |
| Publishing the CLI (Slice 4, decision 17) | Gate 4 (e); section 15, decision 8 |
| Privacy lines for what Slice 5 keeps (Slice 5, section 15, decision 14) | In, section 4, and Gate 6 |
| The inbox and its notices, placed before Slice 6 "so that no real player reads `will come to your inbox` before it is true" (Slice 5, section 14.2 and decision 2) | Out → Slice 5b. Pre-flight check 1; no page here names an inbox |
| The engine guides (Slice 4's spec) | Out → Slice 4b |
| Answers about cancelling, refunds, and extras | Out → Slice 9 |
| The answer about pay days; Bring a fan (173) | Out → Slice 10 |
| The public launch | Out → Slice 12 |

## 15. Recommended defaults and open owner decisions

None blocks the buildable work of Units A to G. Each has a recommended choice that is taken if the owner does not answer (2026-12-17 05:42 UTC), so no builder stops to ask. The exceptions are marked **needs a yes**: for those, silence is not a yes, and Unit H waits.

1. **The draft line and the lawyer's section** (Gate 6, **needs a yes**). V1's Terms and Privacy opened with "This is a draft. A lawyer has not checked it yet", and left refunds, liability, governing law, disputes, and contact unwritten. `map/site.md` says the same of V2's. Recommended: keep the draft line and the unwritten section, with its last sentence changed from "before Ruken opens" to "before Ruken's public launch", and switch `ruken.io` with them, as V1 ran. The owner's other choice is to hold the switch until a lawyer has read the pages. `LAWYER_READ` turns the line off the day that happens.
2. **A way to reach Ruken (owner, 2026-12-20).** Launch without a contact address. Leave the three contact lines (Privacy's `Your choices`, Terms' contact line, Help's `Still stuck?`) out for now; pre-flight check 4 is satisfied on this decision once the revised legal wording is approved.
3. **Joining on launch day (owner, 2026-12-20).** Public beta membership is $0 without a payment method. Join directly on `/join` in every environment. Coinflow can wait until paid launch. Complete pre-flight checks 7 and 8.
4. **The cookie notice on the new pages.** Recommended: `/`, `/about`, `/terms`, and Help show it, and `/privacy` and `/cookies` do not, as today (section 1.3). V1 showed none on any of them. The other choice is to make Terms and Help quiet like Privacy.
5. **Lines left off the landing** (Gate 6). Section 2.2's table: Bring a fan, the acceptance rate, "Open to work", `Get the apps`, and `Cancel any time in Settings` are left out until each is true. Recommended as written. The owner may prefer a line kept with "soon" beside it; the fresh-start card ("only what the first version does") argues against.
6. **The price band while Ruken is free.** Recommended: as drawn, "Free while Ruken is in public beta. Then $9.99 a month, once Ruken launches", with the list under it less its third line (`Cancel any time in Settings`), and the Terms' Membership section saying the same and nothing of cancelling until Slice 9.
7. **How the hostname moves** (Gate 4, **needs a yes**). Recommended: keep whichever mechanism holds `ruken.io` today; move it with the one documented change; record it in the repository straight after, under a freeze; and first run the rehearsal of section 9.3 on a throwaway hostname, which also needs a yes because it changes the Cloudflare account. Without the rehearsal the plan still stands on documented behaviour and the freeze alone.
8. **Publishing the CLI** (Gate 4, **needs a yes** to publish). Recommended: "the CLI works again" is met when the CLI in this repository, at its default address, signs in and lists games. Publishing to npm is not needed for that and stays a separate yes; until then the AI helper's prompt on Help does not name `npx ruken`.
9. **What search engines may list.** Recommended: the landing, the long reads, Help, and the maker agreement are in the sitemap; games' and makers' pages are reachable and not listed until the public launch (Slice 12). The other choice is to keep all of `ruken.io` `noindex` until then.
10. **`www.ruken.io`.** Recommended: it answers with a permanent redirect to `ruken.io`, set in the zone in the same sitting as the switch (the Cloudflare account, so it needs a yes). Pre-flight check 9 reads what it does today.
11. **Neon's history window** (Gate 3, spend). Six hours was read on 2026-12-12. Recommended: the owner lengthens it before the first real sign-up, to at least a week if the plan allows. Six hours is shorter than a night's sleep.
12. **Slice 5b before the switch.** Slice 5's decision 2 places the inbox before Slice 6. Recommended: keep that order. If the owner switches first, pre-flight check 1 instead requires a search of every words file for a promise of an inbox, with none found.
13. **The clips.** Recommended: the production `encode` and `verify` are required before the switch (check 5), since a clip with no MP4 does not play; `clean-hls` may wait.
14. **`workers.dev` after the switch.** Recommended: it stays on, because the deploy's health check reads it, and its pages redirect (section 7.1). Turning it off needs `deploy.yml` changed first (Gate 2) and is a follow-up.
15. **V1's old addresses,** `/<handle>` among them (section 7.3). Recommended as written. The cost is one root-level route behind a strict matcher; the gain is that a maker's old link still opens their page.
16. **Smaller words** (Gate 6, built to the recommended choice): Why we check games (section 6.5); the new answer "What does Ruken cost?"; `What is Ruken?` as the name of the About link, as in V1; the news line's target.
17. **Two things in the roadmap's wording.** Line 142 says "RukenApp archived" and lists "#512 to #517". Read on 2026-12-19, the repository is `RukenApp/RukenAppV1`, it is already archived, and #513 was merged before that. Recommended: Unit I ticks the line with that evidence and takes no action. And this spec's brief cited lines 135–140 and 221, which are those lines at `fc5d672`; at `5384775` they are 137–142 and 223, the numbers used throughout.
18. **No unit starts before Slice 5 is merged.** The queue row says so, the owner's rule of 2026-12-12 14:01 UTC says so (`owner-rules.md` line 372: "never items of another slice"), and section 12's graph has no way round `S5 --> A`. Slice 6 starts at Unit A, and only once Slice 5 is merged. An idle lane 3 is not a reason to start a later unit early, whichever files that unit touches.
19. **"20 green runs" gates the switch, not the start.** The queue row could be read as holding the whole slice until `main` is steady. Recommended: it holds Unit H. Read on 2026-12-19, `main` had eight green runs in a row.
20. **Unverified here, verified by the unit that needs it:** the exact body of the Custom Domain call and the route's API address (Cloudflare's API reference, on the day); the two Wrangler behaviours of section 9.3 (the rehearsal); what Slice 5 has shipped when Units B, C, and D are written (read from `main`); whether Slice 5's You page changes where the Settings rows live.
