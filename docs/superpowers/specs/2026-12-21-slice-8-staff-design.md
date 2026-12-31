# Slice 8: Staff — design and plan

Roadmap "Slice 8: Staff" in `docs/superpowers/plan.md` at `main` `283d89d` (lines 154–160; queue row line 231, lane 3, waits on "slice 7 merged; Staff mockups approved"): "admin portal, authenticator sign-in, AI review and appeals, reports queue, image and link checks". It is also the work earlier slices handed on: Slice 5b's section 14.2 (outcomes for page reports; a maker reporting a player's message) and Slice 7's section 14.2 (automatic checks of pictures, banners and links, with the `held` and `We couldn't use your new picture` states; outcomes for page reports in the reporter's inbox; a maker reporting a member).

The slice has six parts. **The door**: staff sign in with a code app, hold a short staff session, and have one job each. **The record**: one append-only line for every press, look-up, AI call and sign-in. **Deciding**: reports on pages and people, strikes and suspensions, a ban for good, asks to look again. **Checks before anyone sees**: a member's picture, banner and links. **The staff AI**, read only, behind four ports that cost $0 here. **Running the team**: the Desk, the Owner room, Set up, the Staff room, a new hire's first week and How we do it.

Everything here is ordinary, reversible work: pages, commands, seven additive migrations (section 9.1), tests, stories and journeys. Nothing here calls a vendor, reads or writes a secret, sends a text or an email, or spends money.

References for every screen: the approved pictures. Picture of record: `docs/mockups/player/staff.html` (approved 2026-12-12 06:41 UTC, "gold"; its hashes are listed in the comment at the top of its `<main>`), with `docs/mockups/player/profile.html` for a member's `Being checked` and `We couldn't use your new picture`, `docs/mockups/player/site.html#decide` for How Ruken decides, and `docs/mockups/player/shared.css`. The maps: `docs/superpowers/map/staff.md`, `map/profile.md`, `map/inbox.md`, `map/components.md`. Reference for each screen, as `AGENTS.md` asks: the room list and the gamepad follow Xbox Game Pass; every question card and case follows the app's own Card; the queues follow Instagram's review lists.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where this spec quotes words, the mockup's words win over any slip here; where a state machine is described, `map/staff.md` wins and the unit says so in its PR. The places where sources disagree are ruled in section 15 and are the owner's to overturn.

## Outcome

- **Staff sign-in.** `/staff/sign-in` asks for phone and password as everyone, then the six numbers from a code app. A staff session lasts hours, not weeks. Every other `/staff` address answers `404` to anyone without one.
- **Jobs.** One account has one job: Owner, Lead, Checker, Help, Money or Read only, plus extra ticks for one person. There is exactly one Owner. The server checks the job on every read and every press.
- **The record.** Every press, look-up of personal details, AI call and staff sign-in writes one line that nothing can change or delete. The Owner, Leads and Read only see all of it; everyone else sees their own lines.
- **Reports.** Reports on pages get a case and a decision; the reporter hears in their inbox. Staff can take a page down, give a strike, suspend an account and lift it, each with a reason the person is told.
- **Look again.** A maker or a member can ask once per decision; a different person looks.
- **Checked before anyone sees.** A new picture, banner or link shows to nobody else until it has passed. A held one waits for a person; the member sees `Being checked`, then the picture or `We couldn't use your new picture`.
- **The staff AI.** It reads, sorts and drafts, says how sure it is, and is in the record. It changes nothing, with one exception in the safe direction: it may hide a clearly bad reported post until a person looks.
- **The Desk and the rest.** The Desk with Waiting now and the Ask box; Look up and the one account page with the WhyGate; the Owner room; Set up with the big switches and Up now; the Staff room; a first week with practice and a second person; How we do it.
- **The refund rule** is built against a port, ready for Slice 9.

Not here: Ruken's own money rooms (Slice 10); help chats and saved answers (Slice 11); the fan clips queue (Slice 10a); verified ticks (after this slice, Gate 3); the Law desk, Tell people and Numbers (section 14.2); real calls to Gemini, Claude, an image-check service or an unsafe-sites list (Gate 3). Section 14.2 rules on each.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **`2026-12-21T02:17:42Z`** (overnight standing instruction, `owner-rules.md` line 397): "go with recs until I wake up tomorrow Slice 12 — Public launch is our next stopping point". "With `ruken.io` live, keep database migrations additive and rehearse them first. Spend $0. Make no live vendor account, fee, secret or irreversible changes." Every reversible choice in this spec is resolved to its recommended default (section 15).
- **2026-12-19 00:44 UTC**: independent Neon code reviews and Opus design reviews stay on every unit.
- **2026-12-17 05:42 UTC**: with no answer, the recommended choice is taken; approvals for production data writes and deletes, production secrets, external spend and irreversible actions still apply.
- **2026-12-04 22:42 UTC** (card): new spend is $0. `plan.md` section 7: "an image-check service, an unsafe-sites key, Claude API for the help chat and AI review. Spend stays $0 until each is asked."
- `AGENTS.md`: ask before adding dependencies, changing workflows or protections, spending money or changing accounts.

**`ruken.io` is live.** Every merge reaches real members and every migration runs on the live Neon database. The rules Slice 7 set hold here unchanged:

1. **Every migration is strictly additive.** It creates types, tables, indexes, and constraints, functions and triggers on tables the same file creates, and nothing else. It never alters, renames, retypes or drops anything an earlier migration made, never adds a value to an existing enum, and never rewrites or backfills a row. Two files depart from this (section 9.1): `20261224100000_slice8_was_up` adds one empty column to each of two tables, and `20261224110000_slice8_wrong_lock_clears` adds one to `ChildSafetyCase` and replaces the function behind its trigger.
2. **Expand, then use.** The schema lands in Unit A, read by no code. The Worker one version back keeps working against the new schema at every merge, so `gh workflow run deploy.yml -f rollback=<version id>` stays safe. This is also why no existing enum gains a value: an older Worker would throw on a row it cannot name.
3. **A CHECK or a foreign key on a table that already holds rows is added `NOT VALID` and validated in a later migration.** Slice 8 plans none. An index on a live table is `CREATE INDEX CONCURRENTLY` in a migration of its own; Slice 8 plans none.
4. **Each migration is one transaction that starts with `SET LOCAL lock_timeout = '5s'`**: `BEGIN;` before it, `COMMIT;` at the end of the file. `prisma migrate deploy` opens none of its own.
5. **Each rollback file refuses while a table it would drop holds a row**, and uses no `CASCADE`.
6. **Spend is $0.** No vendor is called, no account is changed, no secret is read that is not already set, and none is written.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to M: everything in this spec, with every outside service behind a port and its `off` or `fake` adapter | Proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **None is needed.** The code app (TOTP, RFC 6238) is HMAC-SHA-1 through Web Crypto (`crypto.subtle`), which the Worker, Node 24 and Bun all have; its secret is sealed with AES-256-GCM under a key made by HKDF; Base32 is twenty lines; the set-up picture is the library's own `QRBox.svelte` and `qr.ts` | A unit that finds it needs a package stops and asks, naming the exact version |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, no `wrangler.jsonc` line, no binding, no new cron trigger and no new secret. One job address joins the hourly list in `cloudflare/worker.ts`, which is code. The seal key and the banned-phone key are each derived from `root.auth.secret`, which exists | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets and spend** | **Not called, not configured:** Google's Gemini Decisions API (quick calls), the Claude API (writing), an image-check service, an unsafe-sites list, Didit for verified ticks, and a text on a staff sign-in from a new device. Each has a port. Production runs each port's `off` adapter until the owner's card | One owner card per vendor, each naming the monthly limit, what is sent to the vendor and the Privacy line it needs (section 15) |
| **Gate 4: production data** | Seven migrations reach the live database by the existing deploy: the four of Unit A, `slice8_child_safety`, `slice8_was_up`, which adds two empty columns, and `slice8_wrong_lock_clears`, which adds one and replaces one function. No backfill, no delete, no change to an existing table or row by a migration or script. Staff presses change rows, as they do today | The four of Unit A are covered by the 2026-12-18 automatic deploy rule and the overnight directive, as specified here and nothing wider. `slice8_child_safety` follows the owner's decision of 2026-12-22 to lock, quarantine and report (section 5.5). `slice8_was_up` only adds two empty columns and went out with the normal deploy; no separate yes from the owner is recorded for it. `slice8_wrong_lock_clears` follows the owner's yes of 2026-12-23 to clearing a mistaken lock with nothing reported (`owner-rules.md`). A rollback file run against tables that hold rows is a production delete and needs the owner's word |
| **Gate 5: screens no approved mockup draws** | The member's `/held` page; the owner's Tile on a page Ruken took down; the Studio's `Ask us to look again` on a decision; the inbox rows for the new notices; staff rooms cut to what this slice builds | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy and Cookies lines; the words of each new notice and of `/held`. **The legal dates do not move in this slice.** `tests/features/pages/signed.test.ts` fails if `PRIVACY_CHANGED`, `COOKIES_CHANGED` or `TERMS_CHANGED` in `src/features/pages/changed.ts` passes `OWNER_READ` in `src/features/pages/legal/signed.ts`. Units B and M change the words and leave all four values alone, so the test stays green | **Owed to the owner before Slice 12:** read the new lines, then one PR bumps the dates and sets `OWNER_READ`. Unit M put Slice 8's lines beside Slice 7's in the [hand-back](#gate-6-hand-back-for-the-owner), and changed no legal page |
| **Unchanged** | V1's 31 migrations and every `FROM_V1` file byte-equal; no column on, and no index put on, a table an earlier migration made, but for the empty `GameReview.wasUp` (section 4.3); `/feed`'s first load under 153,600 B; every field and word an existing `/api/v1` call answers today, and the `PRIVATE` contract, untouched (the additions are in sections 4.2 and 5.1); `StaffRole` and `ReportOutcomeKind` keep their values | Tested (sections 9 and 10) |

This spec PR changes one file. It does not edit `plan.md`, `owner-rules.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-21 UTC, read only)

**This repository at `main` `283d89d`** (Slice 7 Units A to E merged, PR #200 on top).

- **Staff today.** `prisma/schema/accounts.prisma`: enum `StaffRole` is `owner`, `curator`, `support`, `moderator`, `head_curator`, `finance`; `StaffAssignment(id, userId, role, createdAt)`, unique `(userId, role)`. `src/features/checks/staff.ts`: `mayCheck` is true for `owner`, `head_curator` and `curator`; `mayReadReports` adds `moderator`. `staffRolesOf` is in `accounts`. `Viewer.isStaff` is "has any `StaffAssignment`" (`src/features/accounts/repository.ts:112`) and lets staff play any game (`src/features/play/may-play.ts:35`). An account with a staff row cannot be deleted (`repository.ts:567`). `POST /jobs/first-owner`, behind the jobs secret, makes the one first owner.
- **Staff screens today.** `src/routes/staff/`: `/staff` (redirects to `/staff/games`), `/staff/games`, `/staff/games/[slug]`, `/staff/reports`, `/staff/reports/[slug]`, `/staff/reports/post/[kind=post]/[id=id]`, `/staff/reports/help/[id=id]`. `src/routes/api/staff/`: `games/[slug]`, `reports/[slug]`, `posts/[kind=post]/[id=id]`, `help/[message=id]`. `src/features/staff/` holds `staff.ts` (`staffLoad`, `staffApi`, `queue`, `reportList`, `review`, `report`, `reportedPost`), `views.ts`, `case.ts` and eight components. It has no `repository.ts`. **The only gate is the member's own session plus a `StaffAssignment` row.** A stranger gets `404` (`tests/journeys/staff-review.pw.ts` › `staff addresses answer 404 to members, makers, and signed-out visitors`).
- **Decisions today, and where each is made.** Games: `checks/service.ts` `decide` and `resolveReports`, which closes `GameReport` rows through `recordOutcomes` (`src/features/actions/repository.ts:263`) and deletes them in one transaction. Reviews and answers: `reviews/repository.ts`. Talks and replies: `talks/repository.ts`. Help answers: `gethelp/repository.ts`. Each writes `hiddenAt`, `hiddenReason` and `hiddenById` and records outcomes. Each CHECK reads `("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL)`, so **a post may be hidden with no person named**. Nothing un-hides a post.
- **Reports on pages have no decision.** `prisma/schema/reports.prisma`: `PageReport(userId, pageUserId, reason ReportReason, note, madeAt, changedAt)`, unique `(userId, pageUserId)`. `reportedPages()` in `src/features/profiles/repository.ts:112` lists them for `/staff/reports`, where they can be read and nothing can be pressed. `ReportOutcomeKind` is `game | review | answer | talk | reply | help_answer`: there is no `page`.
- **Pictures, banners and links.** `src/features/profiles/photo.ts` checks type from the bytes, size (5 MB) and shape, and stores under `photos/<16 hex>.<jpg|png|webp>`; Slice 7's banner follows it under `pages/banners/`. The key is swapped on `MakerPage` (or `PageExtra`) under a row lock and the old object deleted after. `PageLink(kind, title, url, position, hidden, taps)`; only `https` links are kept and only through `/out/[link]`. **Nothing checks what a picture shows or where a link leads.** An under-18's picture, banner and links show to nobody but the owner (Slice 7, invariant 1).
- **Appeals.** `src/lib/machines/check.ts` has `sentBack → appealAsked` and `refused → appealAsked`, and `src/lib/ui/AppealCard.svelte` exists. No route, table or service stores an ask.
- **The architecture test.** `tests/architecture.test.ts`: `LAYERS` is lib `machines`, `pad`, `words`, `ui`, `files`, `server`; then features `shell`, `accounts`, `membership`, `people`, `games`, `play`, `actions`, `sends`, `feed`, `gamefiles`, `checks`, `profiles`, `playtest`, `reviews`, `talks`, `gethelp`, `inbox`, `you`, `studio`, `staff`, `pages`; then `routes`. `BARRELS` has 19 names. Prisma is reached only by `src/features/<name>/repository.ts` outside `shell`, `pages` and `you`. Only `src/lib/server/root.ts` reads the platform's env or names a binding. Every browser API mutation starts with the strict Origin check. `NOT_YET` holds `profiles`. The repository classification lists every `repository.ts` as showing people or as a reasoned exception. Rules 1 to 8 of Slice 7 are in force.
- **Ports for outside services.** `src/lib/server/text.ts` and `mail.ts` each hold a port, a real adapter and a fake; `root.ts` picks one. `src/features/gamefiles/github.ts` and `src/features/games/clips.ts` reach their fakes only through a non-production branch, and the architecture test holds each to that.
- **Consent.** `src/features/shell/consent-routes.ts` names each `/staff` route id in its `show` set; an id it does not know returns `undefined`, and the consent test fails on one.
- **Cookies and names.** `tests/routes/privacy-cookies.test.ts` requires every `rk_` name written by the code to be named by Privacy or Cookies.
- **Crons.** `cloudflare/worker.ts` maps `17 9 * * *` to `/jobs/purge-accounts` and `0 * * * *` to `/jobs/encode-clips`, `/jobs/decision-day` and `/jobs/sweep-commands`.
- **Library blocks that exist** in `src/lib/ui/`: `RoomList`, `SecondYes`, `AppealCard`, `StatePill`, `StatTile`, `CodeBoxes`, `QRBox`, `ConfirmCard`, `ChatThread`, `Note`, and the rest `map/staff.md` shares with the members' app.
- **Words.** `src/lib/words/staff/` exists (`en.ts`, `index.ts`, `shape.ts`). The feed's walks may not reach it.
- **Migrations.** `prisma/migrations/` ends at `20261222090100_slice7_page_extras`. `tests/scripts/rollback/` holds one `.sql` per migration since Slice 3; `tests/scripts/slice7-migrations.pg.ts` is the newest rehearsal. `tests/scripts/seed.pg.ts` requires a seeded row in every table of `TABLES`; `tests/scripts/seed.test.ts:95` lists append-only delegates.
- **The seed.** `scripts/seed-preview.ts` has one staff account, `seed-staff-one`.

**The approved map, `docs/superpowers/map/staff.md`.** Fourteen rooms; the components only staff use; six jobs and the first-week Checker; the state machines for sign-in, a thing to check, a report, the second yes, a big switch and a staff member; and three things left for this spec: addresses are redrawn with the `@`; "the builder should pick a separate staff session with a short life, and say so in the slice's spec"; "the numbers behind the words belong to the slice's spec".

**Archived V1** (`RukenApp/RukenAppV1` at `fc1b05c37a8d881c2c0ed75fd501446e98122d1b`, read through `gh api`).

- `docs/superpowers/specs/2026-11-13-ruken-reels-linktree-design.md` section 5.5: "A person always decides"; staff "can take down a game, take down a page, or suspend an account, each with a reason that is recorded and sent to the maker"; "a staff role sets what someone may do; money actions need a second person and a fresh code from an authenticator app; there are at least two superadmins"; "Every staff action is recorded with who did it and when, by the system." The owner's card of 2026-12-12 04:47 UTC replaces "at least two superadmins" with one.
- `docs/superpowers/archive/2026-12-04/roadmap.md`, slice 4: "staff sign-in with an authenticator, staff roles, the admin portal"; "AI reviews submissions (approved). The AI plays each game and accepts or sends it back. The owner sees only appeals."
- `docs/superpowers/specs/2026-11-14-apps-and-player-features-design.md` lines 135–136: "every photo and banner is checked automatically for nudity and violence before anyone else sees it. A flagged image goes to staff and stays hidden until they decide"; "every link is checked against Google's unsafe-sites list when it's saved, and again from time to time."
- `src/features/accounts/staff.ts`: `staffRolesOf`, `grantFirstOwner`, `GAME_STAFF_ROLES`. V1 built no portal, no code app, no record table and no page-report decision. There is no V1 behaviour to port for those, only the words above.

## Boundaries

- Additive only. No statement in a Slice 8 migration names a table an earlier migration made except as the target of a foreign key.
- No row that exists today is changed by a migration or a script. Staff presses and a member's own uploads are the only writers.
- No new dependency, workflow, binding, secret, vendor or spend.
- `/feed`'s first load gains nothing: no staff component, no `staff` word, no new entry in `src/lib/words/en.ts`.
- `/api/v1` gains two calls, each with its CLI command and MCP tool, because everything in the Maker studio also works from `npx ruken` (owner, 2026-12-05 16:58 UTC): the Studio's `Ask us to look again` (section 4.3) and a maker's report of a player's message (section 4.1). Two things are added to calls that exist: the page calls gain fields that say a check is waiting (section 5.1), and every `/api/v1` call answers `401` to a key whose account is held (section 4.2). No field or word an existing call answers today changes or goes, and the `PRIVATE` contract's four files are untouched.
- The staff AI can reach no function that writes. Section 6.4 says how that is held.

## 1. Addresses, the frame, and consent

### 1.1 Addresses

| Address | What | Who | New |
|---|---|---|---|
| `/staff/sign-in` | Staff sign-in | anyone; section 2 | new |
| `/staff` | Redirects to `/staff/desk` | a staff session | changed |
| `/staff/desk` | The Desk | every job | new |
| `/staff/find`, `/staff/accounts/[id=id]` | Look up and the one account page | every job but Read only | new |
| `/staff/games`, `/staff/games/[slug]` | To check, and one case | Owner, Lead, Checker | changed (shell, AI finding, look again) |
| `/staff/reports` and its three case routes | Reports | Owner, Lead, Checker | changed |
| `/staff/reports/page/[handle]` | One reported page | Owner, Lead, Checker | new |
| `/staff/held` | Held pictures, links and posts | Owner, Lead, Checker | new |
| `/staff/child-safety`, `/staff/child-safety/[id=id]` | Child safety: the cases, and one (section 5.5) | Owner | new |
| `/staff/safety` | Suspended and banned | Owner, Lead, Checker | new |
| `/staff/record` | The Record | every job; section 3.3 | new |
| `/staff/set-up`, `/staff/ai` | Switches and Up now; Our AI | Owner, Lead (Checker for spot checks) | new |
| `/staff/owner` | The Owner room | Owner | new |
| `/staff/people`, `/staff/people/[id=id]` | The Staff room | Owner, Lead | new |
| `/staff/first-week`, `/staff/practice`, `/staff/how`, `/staff/how/[page]` | A first week; practice; How we do it | every job | new |
| `/held` | A suspended member's one page | the held member | new |
| `POST`, `PUT`, `DELETE /api/staff/...` | Every press (section 7.8) | per power | new and existing |
| `POST /api/appeals`; `POST /api/v1/games/[game]/appeal` | Ask us to look again (section 4.3) | the person the decision is about; a held member through `locals.held`, about that hold only | new |
| `POST /api/make/[game]/help/[thread=id]/messages/[message=id]/report`; `POST /api/v1/games/[game]/help/[thread]/messages/[message]/report` | A maker reports a player's message (section 4.1) | a maker, on their own game | new |
| `POST /jobs/staff-code-reset` | Resets the Owner's code app | the jobs secret | new |

Addresses on staff pages draw `ruken.io/@<name>` (owner's card, 2026-12-12 06:59 UTC). `held` joins `RESERVED_HANDLES` and `RESERVED_GAME_SLUGS` in Unit A; `staff` is checked to be there already, and added if not.

### 1.2 The frame

Staff pages keep `fullBleed: true, menu: false, topRow: false`, as today, and gain `StaffShell.svelte`: the room list on the left from 1000 px wide, and a `Rooms` button that slides it in below that (owner, 2026-12-12 05:15 UTC). It is mounted once, by `src/routes/staff/+layout.svelte`. A room shows only to a job that may use it. `MeCard` holds the job and `Sign out`. Nothing in the members' app links to `/staff`.

### 1.3 Consent

Unit A replaces the listed `/staff` ids in `consent-routes.ts` with one rule, `id === "/staff" || id.startsWith("/staff/")` answering `show`, and adds `/held` to `show`. The consent test gains a case for each new id, so a later change to the rule cannot drop one silently. Those cases go in an `it.each` list of ids, as `/settings/people` and its neighbours are, and not in the loop that asserts `routes.has(id)`: that loop reads the routes on disk, and these routes do not exist until their units land. `/api/staff/...` and `/jobs/...` are `machine` by the existing rule.

## 2. The door: sign-in, the staff session, jobs

### 2.1 Staff sign-in

The mockup (`#login` with `.setup`, `.codebad`, `.locked`, `.lostp`, `.lostsent`, `.out`): "Sign in: phone and password as everyone, then the six numbers from an authenticator app."

```mermaid
stateDiagram-v2
  [*] --> password
  password --> setUp: staff, no code app yet
  password --> code: staff, with a code app
  password --> password: wrong, or not staff (the same answer)
  setUp --> desk: first code is right
  code --> desk
  code --> code: wrong code
  code --> locked: 5 wrong in 15 minutes
  code --> lost: Lost your phone?
  code --> out: taken off staff
```

- **Password.** `/staff/sign-in` is the one staff address a stranger can open. Signed out, it shows phone and password and signs in through the members' own sign-in in `accounts`, with its limits and its `SignInGuard`. An account that is not staff gets exactly the answer a wrong password gets, so the form never says who is staff. Signed in already, the step is skipped ("signed in with your phone and password").
- **Set up** (`.setup`). The server makes a 20-byte secret from `crypto.getRandomValues`, shows it as an `otpauth://totp/Ruken%20staff:<handle>?secret=<base32>&issuer=Ruken%20staff&algorithm=SHA1&digits=6&period=30` picture in `QRBox`, and as typed Base32 under `Can't scan it? Type a code instead`. The code app is kept only when the first six numbers are right. Set up is offered to an account whose member session is fresh (signed in within the last 10 minutes); otherwise the password is asked again.
- **Code.** Six numbers, checked for the current 30-second step and one step either side. A step that was used is refused for that account, so a seen code cannot be replayed. The refusal is one statement in the database, not a read and then a write: `UPDATE "StaffCodeApp" SET "lastStep" = $step WHERE "userId" = $id AND ("lastStep" IS NULL OR "lastStep" < $step)`. The code is accepted only when that statement changed one row, so two requests with the same code cannot both win.
- **Wrong** (`.codebad`): `Those numbers didn't work. They change every 30 seconds, so type the new ones.`
- **Locked** (`.locked`): 5 wrong codes in 15 minutes locks that account's staff sign-in for 15 minutes, through the existing `src/lib/server/rate-limit.ts` under the key `staff:code:<userId>`. The record gets a line and the Desk tells the Owner.
- **Lost your phone** (`.lostp`, `.lostsent`): writes an ask. A Lead or the Owner resets the code app from the Staff room (`#person1.resetq`), which deletes it and ends that person's staff sessions; they set up again at their next sign-in. A Lead's own ask goes to the Owner (section 7.6). **The Owner's own reset** is `POST /jobs/staff-code-reset`, behind the jobs secret that `/jobs/first-owner` already uses, run by hand. It resets the Owner only. The mockup also draws back-up codes for the owner (`#lostp`'s `Use a back-up code`, and `#person1.me`'s `Backup codes`); this slice builds neither and draws `.lostp` without that button and its hint (decision 4, Gate 5).
- **Out** (`.out`): `You're not on staff any more` and `Go to Ruken`, for an account whose job has ended.
- **A new device.** The mockup says "We text you when someone signs in from one." The record always gets the line. The text is a real message through Twilio and **is not built**: it waits for the owner's card (Gate 3, decision 5), and will use the existing `Texter` port.

`data-staff-sign-in` with `data-state` `password`, `set-up`, `code`, `wrong`, `locked`, `lost`, `lost-sent`, `out`, `busy`.

### 2.2 The code app, with no new package

`src/features/staff/totp.ts` is plain TypeScript: Base32 encode and decode, `codeAt(secret, epochMs)` (HMAC-SHA-1 by `crypto.subtle.sign`, dynamic truncation, six digits), `matches(secret, typed, epochMs, lastStep)` comparing in constant time and returning the step it matched. The clock is passed in. Its unit test uses the RFC 6238 SHA-1 test vectors.

`src/features/staff/seal.ts` seals the secret at rest: AES-256-GCM, a fresh 12-byte IV for each seal, the key from `HKDF-SHA-256(root.auth.secret, salt "ruken-staff-code-app", info "v1")`, and the account's id as additional data so a sealed secret cannot be moved to another row. No new secret is made (Gate 2). If `BETTER_AUTH_SECRET` is ever rotated, every code app fails to open and each person sets up again after a reset, and every `BannedPhone` hash stops matching (section 4.2); the hand-back to `rollback.md`'s next holder says both.

### 2.3 The staff session

The map leaves it to this spec: **a separate staff session with a short life**.

- A row in `StaffSession` and a cookie `rk_staff`: `HttpOnly`, `SameSite=Strict`, `Path=/`, holding 32 random bytes, with `secure: cookiePolicy(url.origin).secure`. That is `Secure` on `https` and not on `http://localhost`, as the member session's cookie is, so the WebKit journeys keep the cookie. The name is written as the literal `"rk_staff"`, or a `const` in the same file, at the `cookies.set` call, which is how `tests/routes/privacy-cookies.test.ts` reads a name. The table keeps only the bytes' SHA-256.
- It lasts 12 hours at most and ends after 30 minutes with no request. Signing out of Ruken, a reset, a pause or leaving staff ends it at once.
- It is bound to the member session it was made under: a staff session whose member session has ended or changed is refused.
- `src/hooks.server.ts` resolves it once per request into `locals.staff`: `{ userId, sessionId, job, ticks, firstWeek, solo } | null`. For any route id that is `/staff` or under it, or under `/api/staff/`, other than `/staff/sign-in`: with no `locals.staff`, an account that is staff is sent to `/staff/sign-in` (pages) or gets `401` (API), and anyone else gets the `404` they get today. **`locals.staff` is resolved only when `locals.viewer` is not null.** A request with no member viewer, which includes every request where `locals.held` is set (section 4.2), gets `locals.staff = null` whatever cookie it carries, so an account under a `days` or a `for_good` hold never has a staff session. Unit B writes the rule; Unit F, which adds `locals.held`, keeps the staff read after the hold read and adds the test.
- **This changes the live site for the Owner alone.** After Unit B merges, the Owner's next visit to `/staff` asks them to set up a code app. That is a minute of their time and no data change until they do it.
- **From a terminal (added 2026-12-29, the owner's choice by card).** A `staff` command of `@ruken/cli` starts a session of its own with six numbers from the code app, bound to that computer's key (`ComputerKey`) where a browser's is bound to a member session, and ends it with the command. No cookie and no answer carries it. A key with a role never starts one, and taking the computer off the account stops a press that is under way. The record has it as `sign_in.terminal`, so the Desk's list of who signed in stays about the site.

`rk_staff` is strictly needed for sign-in, so it waits for no cookie choice. Unit B names it on the Cookies page, with the dates unmoved (Gate 6).

### 2.4 Jobs, ticks and powers

One account has one job (`map/staff.md`). Rights are "roles (Checker, Help, Money, Read only, Lead) plus extra ticks for one person, set by the owner or a Lead; every tick is recorded" (owner's card, 2026-12-12 04:52 UTC). "One superadmin only, the owner" (04:47 UTC).

| Power | Owner | Lead | Checker | Help | Money | Read only |
|---|---|---|---|---|---|---|
| Desk, How we do it, own first week | yes | yes | yes | yes | yes | yes |
| Look up; open an account (WhyGate for personal details) | yes | yes | yes | yes | yes | no |
| To check: take, let in, send back, say no | yes | yes | yes | no | no | no |
| Reports, Held, Safety: decide, give a strike, suspend | yes | yes | yes | no | no | no |
| Lift a suspension | yes | yes | no | no | no | no |
| Ask for a ban for good; say the second yes to one | yes | yes | ask only | no | no | no |
| Refund one membership payment alone (section 8) | yes | yes | no | yes | yes | no |
| Record: every line | yes | yes | own lines | own lines | own lines | yes |
| Set up: press a switch; Our AI | yes | yes | spot checks only | no | no | no |
| Staff room: add, job, ticks, pause, reset, take off | yes | yes, never the Owner or a Lead | no | no | no | no |
| Owner room; raise the AI limit | yes | no | no | no | no | no |

- A tick gives one person one more room from the list `to_check`, `safety`, `help`, `money`, `record`, `set_up`. It never gives the Owner room or the Staff room. `safety` opens Look up too, because a strike is given on the account it is for. Personal details there still need a reason.
- **A first-week Checker** has the Checker's powers; each call they make is looked over by someone else until `Let <name> work alone?` (section 7.6).
- **Solo.** "Until the first hire, the owner's one yes is enough for every step that needs two people; each asks `Sure?` and the record marks it `done alone`" (owner's card, 2026-12-12 05:42 UTC). `solo` is true while no other active staff member could give that second yes.
- **Leads are the Owner's.** Making a Lead, changing a Lead's job or ticks, and pausing, resetting or taking off a Lead are for the Owner alone (`#addp`: "only you can make one"; `#owner`: "Always yours: ... making a Lead"; `#person1.islead`: "Only the owner can pause or take off a Lead"). A Lead in the Staff room sees a Lead's page with those buttons gone and that line.
- **Nobody acts on themselves.** No job, the Owner's included, may change its own job or ticks, pause, reset or take itself off, give itself a strike or a hold, lift its own hold, refund itself, answer its own ask or look over its own call (`#acct.own`: "This is your own account. You can't refund, hold or suspend yourself."). The server compares the subject with `locals.staff.userId` and answers `404`; the page draws `.own`. The Owner's code-app reset is the job of section 2.1.
- **Nobody decides their own case.** On the four presses that were on `main` before this slice (let in, send back, take down or play a waiting game; reports on a game; on a review, a maker's answer, a talk or a reply; on a help answer), nobody decides about their own game, post or message, and nobody decides a report they made. A review, or a talk, that is taken down closes the reports under it too, so having reported one of those counts, and so does having written a reported reply under a talk. A game can be taken down from two addresses, and a report on it counts at both. A person who reported a game may still let it in or send it back. **What players post on a person's own game is their own case too, whoever wrote it**: a review, a maker's answer, a talk or a reply. Otherwise a maker on staff could take down criticism of their own game.
  - The server answers `404` and writes nothing. It reads who wrote or made it, who reported it and whose game it is on inside the press's own transaction, and takes nothing about that from the request.
  - The page still opens, with no buttons, under `Not your call`: `This is yours, so someone else decides.` or `You reported this, or something under it, so someone else decides.` For someone else's post on their game: `This is on your game, so someone else decides.` For a talk with their own reported reply under it: `Something under this is yours, so someone else decides.` On a waiting game they reported, only `Take it down` goes, and the card says `You reported this game, so someone else takes it down.` In general each button goes when its own press is someone else's, and a line says so.
  - **One exception:** when nobody else active on staff could decide it, the person may, and their line has `doneAlone: true`. Someone else could when they have the power of that press, by job or by tick. A game is taken down at two addresses, one for `to_check` and one for `reports`, so someone with either power could, whichever address is used. **Only people for whom the case isn't also their own count**, so an Owner whose game was reported by the only Checker can decide it, and so can that Checker. When the only other person who could decide the Owner's own case is the one who reported it, both may decide, and finding the buttons there can show the Owner who reported it. An account that isn't active counts for nobody. Without the exception, an Owner with no team could never let in a game of their own. An Owner with one active Checker cannot. This is `aloneWith` in `store/alone.ts`, the one rule for it, a held picture, banner or link included, counted in the press's own transaction and only for a case of the person's own. `solo` in `locals.staff` stays as it is for every step that needs a second yes.
- **Staff and a hold never meet, from either side.**
  - **A strike or a hold is refused** (Unit F) when the account has a `StaffMember` row with `"endedAt" IS NULL`, a paused one (`"pausedAt" IS NOT NULL`) included, **or any `StaffAssignment` row**. The second clause covers an account that holds a role from before this slice and has not yet set up, which has no `StaffMember` row at all (section 2.5). The answer is `Take them off staff first`.
  - **Joining staff is refused** (Unit K) when the account has an active `AccountHold`, a suspension or a ban: adding a person (`POST /api/staff/people`), and letting a paused person back in or putting back one who was taken off (`PUT /api/staff/people/[id=id]`).
  - **Both writes lock the same row first.** Unit F's standing transaction and Unit K's staff-membership transaction each begin by locking the target account's `User` row, and make their check after it. Both take `FOR NO KEY UPDATE`. The two wait for each other's in the same way as with `FOR UPDATE`, but it lets a sign-in under way add its session under the account, and a press of the person's own finish. That sign-in holds the person's staff rows, so with `FOR UPDATE` the two could wait for each other for ever. So an add to staff and a hold on the same account at the same moment cannot both commit: the second waits, then sees the first and is refused. Each asks `stillOnStaff(tx, by, target)` (section 7.8) before that, which locks both accounts in the order of their ids.
  - The hook is the last lock: a held account has no viewer, and so no `locals.staff` (section 2.3).
- The table and the rules on Leads, the Owner and oneself are one pure function, `may(job, ticks, power, on?)` in `src/features/staff/jobs.ts`, where `on` names the subject's account and job when the press has one. The server calls it on **every read and every press**; a room is never only hidden on the screen. A press the job may not make answers `404`, as a missing address does.

### 2.5 Jobs and the roles earlier slices read

`checks`, `reviews`, `talks`, `gethelp` and `play` sit below `staff` in `LAYERS` and read `StaffAssignment` through `accounts`. They cannot import `staff`, and they do not need to: the portal keeps `StaffAssignment` in step, so their checks stay a second lock behind the hook's.

| Job | `StaffAssignment` roles written with it |
|---|---|
| Owner | `owner` |
| Lead | `head_curator`, `moderator` |
| Checker | `curator` |
| Help | `support` |
| Money | `finance` |
| Read only | `support` |

Setting, changing or ending a job writes `StaffMember` and replaces that account's `StaffAssignment` rows in one transaction. `support` and `finance` open nothing in the lower layers today; the row is what makes `isStaff` true.

**A pause removes the roles, and letting the person back in restores them.** Someone paused has no staff power anywhere, so `isStaff` is false for them. Their job and ticks stay in `StaffMember` and `StaffTick`, may still be changed, and decide the roles they get back. Whatever must know that a paused person is on staff, such as deleting an account, reads `StaffMember` with `"endedAt" IS NULL`.

**No backfill.** `StaffMember` starts empty on the live database. An account with `StaffAssignment` rows and no `StaffMember` row gets one when it finishes Set up, by its own action: `owner` becomes Owner, `head_curator` Lead, `curator` or `moderator` Checker, `support` Help, `finance` Money. Set-up adds the roles its job needs and removes none, so a former `moderator` holds `curator` too. The first later change of that person's job, or its end, replaces them all.

## 3. The record

### 3.1 What is recorded

"Every staff action recorded" (roadmap line 155); "an append-only line for every press, look-up, AI call and sign-in, with who and why" (`map/staff.md`); "the staff AI is read only ... every question is recorded" (owner's card, 2026-12-12 04:42 UTC).

| Line | When |
|---|---|
| A press | every staff mutation: a decision, a strike, a hold, a lift, a note, a switch, a job, a tick, a reset, an answer to an ask |
| A look-up | opening an account page; opening its personal details through the WhyGate, with the why; opening a post that staff took down |
| An AI call | every call through any of the four ports, whichever adapter answered |
| A sign-in | each staff sign-in, wrong code, lock, lost-phone ask, reset and sign-out |
| The system | an AI hide |

A line holds: `at`; `actor` (`person`, `ai` or `system`); `actorId` and the job held at that moment; `action` (a dotted name such as `report.page.take_down`); `room`; `subjectKind` and `subjectId`; `why`; `doneAlone`; `aiCallId`; and `detail`, a small JSON object.

A game that is sent back keeps what staff typed about each part as its `why`, blotted as every other `why` is. One line holds 500 letters, so longer notes are cut there, and the review keeps them whole. A line about a second yes says what was asked for, such as "Theo asked for a second yes: refund Dana".

**What a line never holds:** a phone number, an email, a birth date, an address, a picture, the words of a post, or a reporter's id. `subjectId` is an opaque id. A unit test builds each line this slice writes and fails on any of those shapes in `detail`.

### 3.2 Where it lives, and why it cannot be skipped

`src/features/record/` is a new feature **directly after `shell` in `LAYERS`**, below `accounts`. It imports `src/lib/` only. Its barrel exports `appendRecord(tx, line)`, `recordAiCall(tx, call)` and the reads. Every feature may import it.

- **The line is written in the same transaction as the press.** The decisions that exist today are made inside `checks`, `reviews`, `talks` and `gethelp`, each in its own transaction. Each gains a `press: Press` argument (`{ actorId, job, why?, doneAlone }`, plain data from `locals.staff`) and calls `appendRecord(tx, …)` before it commits. A press with no line cannot commit, and a line with no press cannot either.
- **The database refuses a change.** `StaffRecord` and `AiCall` each carry a trigger that raises on `UPDATE`, `DELETE` and `TRUNCATE`. Neither table has a foreign key, so no cascade or `SET NULL` can touch a line. A name on screen is joined in at read time; an account that has since been purged reads `Someone who left`.
- **A press cannot be added without one.** The press manifest is one row per mutating handler under `src/routes/api/staff/` and per form action under `src/routes/staff/`, naming its power and its `action`. It is kept as one file per unit, `tests/features/staff/presses/<unit>.ts`, so parallel lanes never change the same file; `tests/features/staff/presses.ts` joins them and is written once, in Unit A. An architecture rule fails on a handler with no row and on a row with no handler. `tests/features/staff/presses.pg.ts` then drives every row and asserts exactly one new line with that actor, action and subject, and none when the press is refused.

### 3.3 The Record room

`/staff/record` (`#record` with `.bymoney`, `.byai`, `.bylook`, `.signins`, `.found`, `.rnone`, `.rempty`, `.exported`): the lines, newest first, 50 at a time with `LoadMore`; `Chips` for presses, AI, look-ups and sign-ins; a `SearchField` that finds a staff member by name, a game by its whole name or address, a member by `@address`, and what was done by its words (`took down`), each through an index; `Save as a file`, which answers a CSV of the lines on the screen and writes its own line. The save sends the first and last line it holds, and answers `409` when the lines between are no longer the same.

"The owner, Leads and Read only see the whole record; everyone else sees only their own lines" (owner's card, 2026-12-12 05:42 UTC). The rule is applied in the repository's `where`, and tested on the response. Two kinds of line are the Owner's alone, on the screen and in the file: an answer to an ask to look again at harm to a child (section 4.3), even for the person who wrote it, and a lock for harm to a child that no person made. Both are always written.

Not built: `By money` has nothing to show before Slice 10. The members' numbers to publish (`.pubq`, `.published`) wait for Numbers (section 14.2).

## 4. Deciding

### 4.1 Reports on a page, and on a person

`/staff/reports/page/[handle]` (`#report1.page`): the page as a visitor sees it, each report's reason and note with no reporter named, the AI's finding when one exists, then `Your call`.

| Press | What happens | Told |
|---|---|---|
| `Leave it up`, with why | the page's `PageReport` rows are deleted; a record line | each reporter: `We looked at a page you reported. It doesn't break our rules. Thank you for telling us.` |
| `Take it down`, with a reason from the report reasons | a `PageTakedown` row; `MakerPage.listed` set false; the reports deleted; a record line | each reporter: `We looked at a page you reported. It's down.` The owner of the page: the reason, and `Ask us to look again` |
| `Open their account` | opens the account of the page's owner, for someone who may use Look up. A strike is given there (section 4.2) | nobody |
| `Skip` | nothing changes | nobody |

- **A page Ruken took down stays down.** `putBack` in `src/features/profiles/editor.ts` refuses while an unlifted `PageTakedown` exists. The owner of the page sees their own page with one Tile: `Ruken took your page down`, the reason, and `Ask us to look again` (Gate 5). To everyone else it is the `404` an unlisted page gives.
- **Outcomes for the reporter** go to the new `ModerationNotice` table, not to `ReportOutcome`, whose enum has no `page` and gains none (Governance, rule 2). Like `ReportOutcome`, a notice holds no id of the thing or the person reported. One row per distinct, `active` reporter; none for the page's owner. `profiles` writes them with `tell` (section 4.4) in the transaction of its decision.
- **The way to the account.** A reported page, review, answer, talk, reply and help message each have `Open their account`, for whoever wrote it. It is `account` in the case, and null for someone who may not use Look up. It is never a reporter's.
- **Many at once** (`.actmany`): rows picked in the queue take one decision; each still writes its own line.
- **The reported person is never told who reported**, and nothing they can request changes while a report is open.

**A maker reporting a member** (Slice 5b decision 12, Slice 7 section 14.2). The table `HelpReport(userId, messageId, reason, note)` already fits: nothing in it says who may report which message. The code does not: in `src/features/gethelp/repository.ts`, `report()`, the `pending` filter, `reported()`, `caseForStaff()` and `decide()` each read `fromMaker: true`, so a report on a player's message would be saved nowhere, listed nowhere and decided by nobody. Unit E changes all five, with no migration:

- **`report()`** finds its target one of two ways. As today: a maker's message (`fromMaker: true`) in the reporter's own thread. New: a player's message (`fromMaker: false`) in a thread on a game whose `makerUserId` is the reporter. Any other pair is the `404` it is today. The card, the reasons, the receipt and the limit are the ones it has.
- **`pending`** drops `fromMaker: true`, so both kinds wait. **`reported()`** adds `from: "maker" | "player"` to each row, and `/staff/reports` labels the row. **`caseForStaff()`** answers for both; `AnswerCase` gains the same `from`, and the case at `/staff/reports/help/[id=id]` reads `A player's message` or `A maker's answer`.
- **`decide()`** hides the message either way. For a maker's answer it records `help_answer` outcomes, as today, and on a take-down tells the maker `message_taken_down` with the reason, once. For a player's message it writes no `ReportOutcome`, whose words are about an answer: it tells the maker who reported with `message_report_left_up` or `message_report_taken_down`, in the Studio inbox, and on a take-down tells the player `message_taken_down` with the reason (section 4.4).

The Studio inbox is carried by `packages/ruken/parity/inbox.json`, whose three rows sit under `api/make/[game]/help/`. The report is their neighbour in all four places:

| Where | What |
|---|---|
| Browser | `POST /api/make/[game]/help/[thread=id]/messages/[message=id]/report`, with the strict Origin guard inline (section 7.8) |
| API | `POST /api/v1/games/[game]/help/[thread]/messages/[message]/report` |
| CLI and MCP | `ruken inbox report`, taking the game and thread as `inbox answer` does, then the message and `--reason`; the MCP tool `report_message` |
| Parity | a fourth row in `inbox.json`, id `help-report`, with the action `api/make/[game]/help/[thread=id]/messages/[message=id]/report#POST` |

`api()` in `src/routes/api/v1/api.server.ts` checks each path parameter's shape before it looks up a key, and does not know `message`. Unit E adds it beside `thread`: `message !== undefined && !match(message)` is the same `404`.

### 4.2 Strikes and suspensions

"Strikes are a warning, 7 days off, 30 days off, then gone for good (two people); they fade after 12 months; harming a child, fraud and threats go straight to gone" (owner's card, 2026-12-12 04:53 UTC).

- A strike is an `AccountStrike` row with a reason. The step is worked out, never typed: the count of that account's strikes that have neither faded (12 months) nor been lifted. First, a warning. Second, 7 days off. Third, 30 days off. Fourth, an ask for gone for good.
- Days off are an `AccountHold` row with `until`. `Suspend` on the account page (`#acct.suspq`) makes one directly, with a reason and a length.
- **Gone for good** is always an ask to a second person (`StaffAsk`, section 7.5); while solo the Owner's `Sure?` is enough and the line says `done alone`. The three reasons that go straight there (`child_safety`, `fraud`, `threats`) skip the steps and still need the ask.
- A hold can be lifted (`.liftq`), with why, by a Lead or the Owner: "Only a Lead or the owner can lift" (`#liftq`). A Checker suspends and does not lift (section 2.4).
- **What a held account can do.** A hold is active while `"liftedAt" IS NULL AND ("until" IS NULL OR "until" > now)`. It leaves `User.status` at `active`, so every door that checks only the status must also check the hold. There are three, all in `accounts`:
  - **The member session.** `accounts` reads the active hold with the session. The hook sets `locals.held` and leaves `locals.viewer` null, so every read treats the person as signed out, and sends every page request but `/held`, `/help`, the legal pages and `/sign-out` to `/held`.
  - **A computer key.** `src/hooks.server.ts` reads no session for `/api/v1/`; those calls come in through `readKey` and `computerByHash`, which today refuse only a `status` that is not `active`. `computerByHash` selects the account's active hold in the same query, and `readKey` answers `null` for one, so a held maker's `npx ruken` and MCP get the `401` a missing key gets, on every `/api/v1` call. A days hold deletes no key: the key works again on the first request after the hold ends or is lifted.
  - **Linking a computer.** `answerSignIn` refuses an account with an active hold. `/me/link` already needs `locals.viewer`, which a held person does not have; this is the second lock.
- `/held` (Gate 5) says how long, the reason, and `Ask us to look again`. It has a quiet `Delete my account` too, because Terms and Privacy say anyone can at any time: Settings' question first, then the page's own `delete` action, which checks the origin, takes only `locals.held` and starts the same 14 days. `/settings` shows that wait, and `Keep my account` there ends back on `/held`, still suspended. An account that is going shows staff `leaving`, suspended or not, with nothing to press. What the person made stays where it is unless it was taken down on its own.
- **Banned.** Gone for good is one transaction in `accounts/repository.ts`: the `for_good` `AccountHold`; the `BannedPhone` row; and the deletion of every `Session`, `ComputerKey` and `ComputerSignIn` row of that account, so nothing they hold stays signed in or can be answered later. The transaction calls `lockComputers(tx, userId)` from `accounts/repository.ts` **first, and only then** takes `SELECT id FROM "User" WHERE id = $userId FOR UPDATE` (section 2.4), which is the order `beginDeletion` takes the same two locks in. Password reset and account deletion call `lockComputers` too, so the ban is serialized with `exchangeComputerKey` and a sign-in being finished at that moment cannot leave a new key behind. Taking the two locks in one order everywhere means a member who starts deleting their account at the moment they are banned cannot deadlock with the ban. The job that finishes a deletion after its 14 days takes the `User` row first too, as soon as it has claimed the request and before the page, because it ends the same sessions. Since the `User` row lock is still taken before the check, the ban stays mutually exclusive with Unit K's add to staff. An account on staff cannot be held and a held account cannot join staff (section 2.4), so no `StaffSession` can be live; one left over opens nothing, since the hook resolves no `locals.staff` for a held account and the row is bound to a member session that is now gone (section 2.3). A `.pg.ts` test proves each: the held account's computer key gets `401` on a read and on a mutation under `/api/v1/`; after a lift the same key works; after a ban the key, the sessions and any waiting `ComputerSignIn` are gone and a planted `StaffSession` row opens no `/staff` address.
- `BannedPhone` holds an HMAC-SHA-256 of the phone number. Its key is `HKDF-SHA-256(root.auth.secret, salt "ruken-banned-phone", info "v1")`, made in `root.ts` as `root.bans.phoneKey`: its own salt, so it is never the seal's key, and no new secret (Gate 2). Sign-up refuses a number on it with the words it uses for a number that already has an account. "Banned phones and faces are kept" (`map/staff.md`); faces are Didit's and are not built (Gate 3). Rotating `BETTER_AUTH_SECRET` makes every stored hash stop matching: a banned number could join again, and a number whose account was purged cannot be hashed again, because Ruken no longer has it. The hand-back to `rollback.md`'s next holder says so.
- An account that is being deleted can still be banned. Its number would be free to join with again 14 days later.
- `/staff/safety` (`#banned`) lists the asks that wait, who is suspended and who is gone, with why. A row opens the account, which is where `Lift it` is.

### 4.3 Look again

"A maker can ask us to look again once per decision, and a different person looks" (owner's card, 2026-12-05 17:23 UTC). "An ask to look again always goes to a person who did not make the first call" (`map/staff.md`).

- One table, `Appeal(subjectKind, subjectId, userId, words, askedAt, …)`, unique on `(subjectKind, subjectId)`: one ask per decision, ever.
- Subjects in this slice: a game that was sent back or refused; a page that was taken down; a picture, banner or link that was refused; a review, a maker's answer, a talk or a reply that a person took down; a strike; a hold. The writer of a talk that was taken down still finds it in the game's talks, marked as taken down, and asks there. Nobody else sees it, and it isn't in the Studio list.
- The ask is `AppealCard` with a box of at most 500 characters. On a page, on `/held` and in a notice it is `POST /api/appeals`. The asker is `locals.viewer`, or `locals.held` when there is no viewer, which is always so on `/held`. For `locals.held` the handler takes one subject only: that person's active hold, which takes the strike it came from with it. Any other subject is `404`, so a held account can ask about nothing else. In Studio it is a form action on `/make/[game]/check` (Gate 5), with its twin `POST /api/v1/games/[game]/appeal`, the command `ruken look-again <game> "<words>"` and the MCP tool `ask_look_again`. `packages/ruken/parity/` gains the row, so the parity test passes with nothing in `not-carried.json`; `v1-golden.json` does not change, since no V1 command changes its words.
- **A strike is asked about from its notice in the inbox**, by the strike's id: a warning, or a strike whose suspension has ended. While the suspension runs the strike answers `404`, since the hold is what they ask about. An answer about the hold is the answer about its strike too; an ask nobody answered before the hold ended can be made again. A changed call lifts that strike and nothing else. Whoever may lift a strike looks again, so a Checker doesn't.
- **Harming a child is asked about like anything else, and only the Owner looks.** The person has the same button, states, limits, row and notices as for "something else", so nothing tells them which it was. The ask is in the Owner's list and count alone, and answers a Lead `404` as one that never was. Its line is `child_safety.look_change` or `child_safety.look_keep`, not `appeal.change` or `appeal.keep`, and `recordLines` leaves both out for everyone but the Owner: in the Record, its search, more lines and the saved file, on the account page, and in a first week. **That the call was changed may be seen.** The suspension reads as ended and its strike as `Lifted`, to everyone who sees strikes, because the count and the next step have to be right. Both read exactly as any other that was lifted. Nothing says that the person asked, that there was an ask, or what was said. A locked picture (section 5.5) has no decision to ask about: it is the plain `404`.
- The case shows `.appeal` in its queue. The server refuses the person who made the first call; while solo it allows the Owner, with `Sure?` and `done alone`.
- The answer is one of two buttons that name what they do, with why; the person is told either way. By what is asked about: `Put the page back up` or `Keep it down`; `Put the game back up` or `Keep it down`; `Put it back up` or `Keep it down` for a review, an answer, a talk or a reply; `Let them pick it again` or `Keep it out` for a picture or banner; `Let the link show` or `Keep it out`; `Take the strike away` or `Keep the strike`; `Lift the suspension` or `Keep the suspension`; `Open the account again` or `Keep it closed`. A page or game its owner had taken off themselves says `Let them put it back up`. The way to the page and the account is above the buttons.
- **A maker's ask waits in one place.** Its subject is `game` and the id of the `GameReview` it is about.
  - A game that was sent back is sent again as it is, and waits in To check with the maker's words. The next decision that takes effect is the answer: let in is changed, anything else is kept. It is never in the list of asks.
  - A game that was taken down waits in the list of asks at `/staff/reports/look-again`. A changed call puts it live again if it was live when staff took it down. One its maker had already taken off, or with no files out, goes back to its maker off Ruken. Changes that waited for a check, and asking for playtesters, end with the take-down and don't come back, and the card says so before the press. Answers nobody had checked stay marked as new, so `Put it back` sends them for a check.
  - Whoever sent a game back can still take it down and decide its reports. That closes the ask, and nobody is told that we looked again, because nobody did: the take-down is a new call to ask about.
  - A call made through `POST /jobs/review` has no person behind it, so nobody made the first call and anyone with the job may look again.
- **A changed call never puts up what its owner had taken off.** `GameReview.wasUp` and `PageTakedown.wasUp` keep whether the game or the page was up when staff took it down, and a changed call puts back exactly that. A page its owner takes off while Ruken has it down counts as off. A row with no value is from before this was kept, and reads as up. The card says so before the press: `It was already off Ruken when we took it down, so it stays off until they put it back.`
- **How this joins section 6.3.1.** A game the AI sent back is asked about in the same way, with the same table, the same limit and the same form action.
  - Nobody made that first call, so the ask is kept with `firstCallById` null and any Checker may answer it.
  - One `askAgain` in `checks` serves both. The form action on `/make/[game]/check` and `POST /api/v1/games/[game]/appeal` are the only two ways in, so there is no `POST /api/make/[game]/look-again` and no row for it in `not-carried.json`.

### 4.4 What a person is told

"Each with a reason sent to the maker" (roadmap line 158). Texts are Slice 11, so "sent" is the inbox and the screen the person is on.

`ModerationNotice(userId, kind, studio, reason, at)` holds one row per thing a person is told.

**Who writes it.** `tell(tx, notice)` in the `record` barrel, beside `appendRecord`, in the transaction of the press. It is in `record` because the features that decide (`profiles`, `accounts`, `gethelp`, `reviews`, `talks`) are below `staff` and each decides in its own transaction; `record` is below all of them. It is whole in Unit A, so Units H, E, F and I each write their notices with no wait on one another.

**The eighteen kinds, and which inbox each lands in.**

| Kind | Told to | `studio` |
|---|---|---|
| `page_report_left_up`, `page_report_taken_down` | each reporter | false |
| `page_taken_down`, `page_back` | the page's owner | false |
| `picture_refused`, `picture_back`, `link_refused`, `link_back` | the owner of the picture or link | false |
| `post_hidden`, `post_back` | the writer of the post. `post_hidden` never has a reason, because a person hasn't decided yet | false |
| `message_taken_down` | the player or the maker who wrote a help message; the writer of a review, a maker's answer, a talk or a reply that a person took down, or kept hidden after the AI hid it | false |
| `strike`, `hold`, `hold_lifted` | the person | false |
| `message_report_left_up`, `message_report_taken_down` | the maker who reported | **true** |
| `appeal_changed`, `appeal_kept` | the person who asked | **true** when the appeal's subject is a game; false for every other subject |

`studio` is set by the writer from that table and from nothing else.

**Who reads it, in Unit E.**

- **The member's inbox** is `src/features/inbox/repository.ts`: its notice query also reads `ModerationNotice` rows with `studio = false`, and the bell counts one as it counts an outcome today.
- **The Studio inbox is not `inbox`.** `/make/inbox` is served by `forMaker` and `studioInboxCount` in `src/features/gethelp/repository.ts`. `gethelp` gains `studioNotices(userId)`, the maker's rows with `studio = true`, newest first; `forMaker` answers them as `notices` beside `rows`; `studioInboxCount` adds those newer than `InboxState.studioSeenAt`; and the Studio inbox component that `/make/inbox/+page.svelte` mounts draws them above the threads with the library's notice row. Neither reader imports `staff` or `record`: each reads a table.
- **The sweep.** `sweepCommands()` in `src/features/actions/repository.ts`, which `/jobs/sweep-commands` runs each hour and which deletes `ReportOutcome` rows after 90 days, deletes `ModerationNotice` rows whose `at` is older than 90 days in the same call. The route does not change.

Their words are in `src/lib/words/inbox/`, and the Studio's three in `src/lib/words/maker/` (Gate 6, section 15).

## 5. Checked before anyone sees: pictures, banners and links

"Photos, banners and links checked automatically before anyone sees them" (roadmap line 159).

### 5.1 The rule

**By absence, what is live today stays as it is.** A picture, banner or link with no `MediaCheck` row shows exactly as it does on `main`. No migration and no script makes a row for anything that exists. From Unit H on, every new upload and every new or changed link gets one.

```mermaid
stateDiagram-v2
  [*] --> checking: uploaded or saved
  checking --> shown: the check says fine
  checking --> held: the check says no or is not sure
  held --> shown: a person lets it in
  held --> refused: a person keeps it out
  shown --> [*]
  refused --> [*]
```

- **A new picture or banner never replaces the old one until it is `shown`.** Today the key is swapped at upload. From Unit H the upload makes a `MediaCheck` row in `checking` and asks the port **inside the same request**, before it answers.
  - **`fine`:** the row moves to `shown` and `MakerPage.photoKey` (or `PageExtra.bannerKey`) is swapped under the same row lock, in that request; the old object is deleted after. The answer is the one `main` gives: the new key, at once. This is what the `fake` does for every ordinary file, so `tests/journeys/page-editor.pw.ts`, Slice 7's `people/editor.pw.ts` and `tests/api/v1-cli.pg.ts` (`page photo` answering `Photo: added`) stay green with no change to what they assert.
  - **`no`, `unsure`, a throw, or 5 seconds gone:** the row moves to `held`. The new object's key waits in `MediaCheck`; the page keeps the old key, which everyone goes on seeing. When a person lets it in, the key is swapped under the same row lock and the old object deleted after. On `refused`, the new object is deleted and the old one stays.
  - A row left in `checking` by a request that died is read as `held` everywhere, and waits in the queue.
- **The owner sees their own.** Their page and editor show the new picture with `Being checked` (`data-check="checking"` or `"held"`), then either the picture, or `We couldn't use your new picture` with the reason and `Ask us to look again`.
- **A link** that is not `shown` is left off the page for everyone but its owner, and `/out/[link]` answers the `404` a missing link does.
- An under-18's picture, banner and links still show to nobody but the owner, checked or not (Slice 7, invariant 1). They are checked all the same, since staff may need to see what was sent.
- **The media route.** `src/routes/media/[...key]/+server.ts` answers every photo key, and Slice 7's banner key, as `public, max-age=31536000, immutable` today. Unit H asks `profiles` first: `mediaAccess(key, viewerId, isStaffSession)`. No `MediaCheck` row, or one that is `shown`: `public`, as today. A row in any other state: `private` for its owner and for `locals.staff`, and the `404` a missing key gives for anyone else. `private` takes the route's existing branch: `cache-control: private, no-store` and `vary: Cookie`. A held picture is therefore never in a shared cache; once shown, its key is served public as every picture is. `/media/` is not under `/api/v1/`, so the hook has read the session.
- **What the API and the CLI say.** `view()` in `src/routes/api/v1/page/page-call.server.ts` answers `photo` from `photoKey`, which is still the old picture or `null` while a new one waits. `photo` keeps that meaning. The answer gains `photoCheck` and `bannerCheck`, each `"none"`, `"held"` or `"refused"`, and each link gains `check`; nothing that is there today changes. `npx ruken page photo` prints `Photo: added` when `photoCheck` is `none`, as today, and `Photo: being checked` when it is `held`, where it would otherwise print `Photo: none` straight after an upload; `page` and the banner and link commands print the same way. The MCP tool returns the same fields. `tests/packages/v1-golden.json` does not change: no V1 command printed a held picture, and every line it holds is still printed for the same answer.

### 5.2 The two ports

Both are in `src/lib/server/`, beside `text.ts` and `mail.ts`, and are handed out by `root.ts`.

```ts
// src/lib/server/picture-check.ts
export type Finding = { verdict: "fine" | "no" | "unsure"; sure: number; saw: string; costMicros: number };
export interface PictureChecker {
  readonly name: "off" | "fake" | "vendor";
  check(picture: { bytes: Uint8Array; contentType: string; kind: "photo" | "banner" }): Promise<Finding>;
}

// src/lib/server/link-check.ts
export interface LinkChecker {
  readonly name: "local" | "fake" | "vendor";
  check(link: { url: string }): Promise<Finding>;
}
```

| Adapter | When `root.ts` hands it out | What it does | Cost |
|---|---|---|---|
| `PictureChecker` `off` | production, with no vendor secret set (every environment in this slice) | looks at nothing and answers `fine`, so a new picture shows at once (owner, 2026-12-22) | $0 |
| `PictureChecker` `fake` | not production only | deterministic from the bytes: `fine`, except a file whose SHA-256 is in a short list of seeded test pictures, which is `no` or `unsure` | $0 |
| `PictureChecker` `vendor` | production, with its secret set, after the owner's card | **not built in this slice.** The port is the contract; the card picks the service | Gate 3 |
| `LinkChecker` `local` | production | real rules that need no network: `https` only (as today); no address that is a bare IP, has a port, has a login in it, or is in Punycode; no host that looks like `ruken.io`; a short bundled list of link shorteners is `unsure`. Everything else is `fine` | $0 |
| `LinkChecker` `fake` | not production only | `local`, plus a seeded host that is `no` | $0 |
| `LinkChecker` `vendor` | production, with its key, after the owner's card | **not built in this slice**; it adds the unsafe-sites list and the re-check "from time to time" | Gate 3 |

- **With no picture service, a new picture or banner shows at once.** The owner, 2026-12-22: "Profile Pics and Banners should not need approval, that's dumb". Its line in `AiCall` says `not_checked`. People can still report the page. A picture waits only once a picture service is set up and isn't sure. Links are still checked by our own rules.
- A fake is reachable only through the non-production branch in `root.ts`. The architecture test holds it there, as it does for `fake-github` and `fake-encoder`.
- A check that throws or takes longer than 5 seconds is `unsure`. A check never fails an upload.
- Every check is an `AiCall` line, `off` and `local` included, so the record shows what decided.

### 5.3 The queue

`/staff/held` (`#holdp` with `.picked`, `.keptout`, `.keptone`, `.shown`, `.shownok`, `.none`, `.mine`): cards of held pictures, banners, links and AI-hidden posts (section 6.3), each with what the check said and its own `Let it show` and `Keep it out`, the second behind a `ReasonCard`. **A held picture is blurred until it is tapped** ("Pictures stay blurred until you tap one"): the card opens blurred, a tap clears it (`.shown`), and `Blur it again` puts the blur back. The blur is on the staff screen only; nothing is recorded for a tap. Rows can be picked many at once. Each decision is made in `profiles`, in one transaction that writes the record line and the notice through `appendRecord` and `tell`, both of which Unit A lands. The card's `It could harm a child` link opens the Law desk, which this slice does not build (section 14.2); it is left off.

**A picture that could harm a child has a press of its own.** `Keep it out` deletes the file at once, so a press would destroy what must be kept and reported. A held picture's or banner's card says so and has `Lock it: it could harm a child`, which locks it (section 5.5). The `ReasonCard` for `Keep it out`, for one and for many, says it again beside its button. A link has no file and nothing to lock: its card says not to open it, to keep it out and to tell the Owner. A post has the same press since the [AI moderation spec](2026-12-23-ai-moderation-design.md) (its sections 5 and 11): it hides the post and keeps its words.

### 5.4 Where the code goes

`profiles` owns pictures, banners and links, so it owns `MediaCheck`: `src/features/profiles/checks.ts` holds the pure state rule and `repository.ts` the rows. `pageEditor` in `editor.ts` takes `(userId, files, rows, languages)` today and no checker; it gains a `checkers: { pictures: PictureChecker; links: LinkChecker }` argument, and every caller hands it `locals.root.pictures` and `locals.root.links`: the page editor's routes and `onPage` in `src/routes/api/v1/page/page-call.server.ts`. `tests/api/v1-cli.pg.ts` builds its own `root` by hand, without them; Unit H adds the two `fake` adapters to that stub, and to any other hand-built `root` the type check then names. `staff` imports `profiles` for the queue and the decision. Nothing in `profiles` imports `staff`.

### 5.5 Child safety: lock, quarantine, report

The owner's words, 2026-12-22: **"we lock the file, quarantine, and report"**. They answered a recommendation to lock such a picture instead of deleting it, to let only the owner open it, and to have the owner make the report. No lawyer is involved. The drawing is `#holdp`'s `It could harm a child` and `#law.child` with `.case` and `.reported`. Only that part of the Law desk is built (section 14.2).

```mermaid
stateDiagram-v2
  up --> locked: Lock it, it could harm a child (Owner, Lead, Checker)
  held --> locked: Lock it, it could harm a child (Owner, Lead, Checker)
  locked --> reported: Reported, with the tip line's number (Owner)
  locked --> held: This isn't harm (Owner). Who they are is cleared 7 days later
  held --> reported: The number, typed before it is cleared (Owner)
  reported --> [*]: kept, with no way out
```

**The row.** `ChildSafetyCase`, one for each locked thing, in a feature of its own, `src/features/childsafety/`, below `profiles` so that `profiles` and Slice 10a's fan clips can both lock into it. `kind` is text, so a clip needs no new enum. It has no foreign key: it outlives the account. This slice locks pictures and banners only. The [AI moderation spec](2026-12-23-ai-moderation-design.md) added words, and what a maker puts in a game (below).

**Up or waiting.** New pictures and banners show at once (the owner, 2026-12-22: "Profile Pics and Banners should not need approval, that's dumb"), so a harmful one is mostly found while it shows. There is one lock for both, `lockPicture` in `profiles`: it takes a person, `photo` or `banner`, and the key of the picture that was seen. A lock from a reported page names the page by its address, and the server finds the person. The key is there so that a press never locks a newer picture put up since; that press answers `409`. The button is on the held card, and in `PutUpPictures.svelte`, a tile of what a person has up that stands wherever staff look at a person. It is on their account (`/staff/accounts/[id=id]`, room `find`), under the personal details and above the notes. It is on a report on their page too (`/staff/reports/page/[handle]`, room `reports`), under `Your call`. A lock there changes the page, so its case then says so and is opened again before anyone decides on it. It shows only to someone who may decide reports, and never on their own pictures unless they are alone.

1. **Lock.** One transaction, under the page lock every other press takes: the case is written, a picture that is up comes off the page, its check's row, if it has one, leaves `MediaCheck`, and the line `child_safety.lock` is added. From that commit its key answers `404`, before its file has moved. **The check leaves the table; it isn't marked there.** `MediaState` has no locked value, and a mark would only hold for code that remembers to read it. With no row, `Let it show`, `Keep it out`, a newer picture, a removal, a late check answer and the purge all find nothing to change. The uploader hears nothing. Their page keeps the picture it has when the locked one was waiting, and has none when the locked one was up; their own view of the file closes either way. A picture its owner replaced or took off before the press is gone, with its file, as any replaced picture is.
2. **Quarantine.** After the commit the file moves to `locked/<32 hex>.<type>`, which no address serves: `/media/` knows a few exact shapes of key, and this is none of them. The old key answers `404` to everyone, staff and the Owner included, for as long as the case exists, whatever is stored there. That is asked by the file's own key, never through a page, and after every other rule, so a lock beats any of them. Once a key was locked its check is asked again after the lock, and a key with no check is then nobody's, so neither a wrong call nor a new lock that lands meanwhile gets a public answer with a year's cache. The move copies, reads the copy back, compares it, and only then deletes the old file, holding the case's row so two can't run at once. A copy is never written over a file that is already there: if the two differ, both stay and the move stops, as nothing says which one is real. A move that stops anywhere leaves the case locked, unserved and with at least one whole copy. It is finished when the case is next opened, and by the hourly `/jobs/sweep-commands`, which exists already. Nothing is made from a photo or a banner today, so there is no preview image to move with it.

   **What a cache may still hold.** A picture that was up is served `public, max-age=31536000, immutable`, and once `POST_LOCK_SINCE` opens as `public, max-age=3600, stale-while-revalidate=86400` (the AI moderation spec, 2026-12-23). Ruken's own Worker answers `/media/` and stores nothing at Cloudflare's edge: it uses no Cache API, and nothing in this repository sets a cache rule, so there is no copy of ours to purge. A browser that already showed the picture can keep its own copy for up to a year, and so can a proxy between, and nothing Ruken sends can take that back. Once that opens it is an hour, and for a day after that hour a browser can show its copy once more, while it asks and hears that the picture is gone. A copy from before then can last its year. No page of Ruken's names the address any more.
3. **The case room.** `/staff/child-safety`, for the Owner. Anyone else gets a missing address; a Lead or Checker who locks one reads `Locked. It's first in the owner's list. Tell them now.` Nothing is sent to the Owner, so the person who locked it tells them. An unreported case puts the room first in the Owner's list and on their Desk, with how long the oldest has waited. A case shows what was sent and when, whether it was up for others to see, who locked it, and the facts copied at the moment of locking, because the account may go later: account id, name, address on Ruken, phone number, the day they turn 18, country and region, when they joined, the email they pay with if there is one, and each sign-in's internet address, device, place and time. Opening a case writes `child_safety.open` before any of that is read; the case itself is the why of invariant 6. **The picture shows only after a press**, as `private, no-store`, and each time writes `child_safety.show`. There is no thumbnail and no download button. No line, error or log holds a key, a fact or the file. The Record says who locked, opened or answered a case, and not whose picture it was.
4. **Report.** Ruken sends nothing. A link opens `https://report.cybertip.org/` in a new tab, beside the facts with one `Copy`, and the phone line, 1-800-843-5678. The Owner types the number the tip line gives and presses `Reported`: the number, the time and who are kept, and can't be changed.
5. **Keep.** 18 U.S.C. 2258A(h) says at least one year from the report. **Nothing deletes a case, or the file of one that stands**: there is no button and no sweep, a trigger refuses a `DELETE`, a `TRUNCATE` and a change to what was copied, and the rollback refuses while a row exists. A wrong call is the one exception, in step 6. The purge finds neither a page nor a check that names it. Before it reads which files to delete, it also marks each of the account's other pictures refused, up or not, under the same lock, so a lock can't land between the two. Ending the keeping one day is the owner's decision and its own change.
6. **Wrong call.** `This isn't harm`, until it is reported: the file goes back to its old key, is read back and compared, and it waits as `held`, where a normal decision follows, whether it was up or waiting before. `Let it show` puts it up again. The locked copy stays until the case is cleared, because a late report needs it: the answer first makes sure that it is there and whole, copying it from the old key if a move had stopped, and if it can't, the case stays locked. Each hour the job looks whether a picture that went back, and is still up or waiting, has its file, and puts it back from the locked copy if a late delete took it. Before anything is copied, a commit of its own marks the case as moving (`settledAt` empty), so if the answer then fails, the hourly job takes the second copy away and the case stays locked. A picture from before there were checks is given an id when it is locked, of the shape its address in Held takes. A picture locked a second time keeps when it was sent, and that it was up, from its earlier case. If the page is gone with its account there is nowhere to put it back, so the case closes, and its file stays locked until it is cleared and is then deleted, as the account's other pictures were. A picture that another case reported can't go back: the answer is `409` with `already`, and the Owner reads `This picture was already reported. Type the same number here.`

   **A wrong call clears who they are, 7 days later** (the owner's yes, 2026-12-23). The answer itself clears nothing. It writes `clearsAt`, 7 days on, and the hourly `/jobs/sweep-commands` does the rest: `facts` becomes `{}`, which is the name, the address on Ruken, the phone number, the day they turn 18, the country and region, when they joined, the email they pay with and the sign-ins, and the locked copy is deleted. **The file goes after the commit.** One transaction puts the picture back if it is missing, writes `{}`, empties `settledAt` and adds the line. Only then is the file deleted, and `settledAt` filled in. So a case that still takes a report always has its picture, and one that stopped between is finished by the next run, which looks for a time to be cleared, `{}` and an empty `settledAt`. The rest of the row stays: that it was locked, when, by whom, who said it was a mistake and when, and the account's code. Each cleared case has one `system` line, `child_safety.clear`, in the same transaction, and one run clears 20 at most, the longest due first. A run gives every case that is due its own time as the new `clearsAt`, and the 20 it takes a moment more, before it tries them. So one that fails goes behind the others, and one that waits takes nobody's place. Opening a case never clears it. It is `{}` and not null, because a version from before this reads a name from every row to draw the Owner's list, and a null would stop it opening any case.

   **The time the job was away is given back.** With an older Worker live, no late number can be typed and no job clears, but `clearsAt` goes on. So each run keeps when it ran, and one that finds the last run over 2 hours ago moves every `clearsAt` that isn't cleared yet, due or not, later by that whole time, and clears nothing. A case due just before the return, or just after it, then has as long left as when the job stopped. With nothing to say when it last ran, it is 7 days, so a wrong call from before the very first run gets 14. It needs no step from anyone, and a gap of up to 2 hours costs at most those 2 hours. The time is the database's, in one row of `RateLimit`, `job:child-safety`, that a second run at once waits for, so it is given once. The row's time is 100 years ahead, because Better Auth deletes the rows there that are over a day old. Without that it would be gone once the job had been away for a day, and the time away would not be known.

   **It waits for the person's other cases.** Nothing is cleared or deleted while another case with the same `uploaderId` or the same `key` is open or reported. The job looks again each hour. It holds their page, as a lock does, and then their cases in the order of their ids, so none is opened or reported meanwhile. A lock whose case is written and not committed yet holds the page, so the job waits for it and then sees the case.

   **A report can still come.** The report is made outside Ruken, so the card asks first: `Only if you haven't reported it. If you have, go back and type the number.` It doesn't open while the number box has text. Until the case is cleared, the Owner can also type the number on a case called a mistake. Then the wrong call leaves the row, the case stands as reported and is never cleared, the picture comes off the page or out of Held, and its file is locked again. The `child_safety.not_harm` line stays in the Record. A picture that one case reported can't go back to Held by another.

   **Only someone who opened the picture can say it isn't harm.** Until then the page has no button for it and says `If you think it isn't harm, show the picture first.` The server asks the Record for that person's own `child_safety.show` line on the case, before anything moves. Without one the answer is `409` and `unseen`, and nothing changes.

   **The press says what was shown.** `not-harm` is sent with `gone`, whether their page was gone when the case was opened. Without it the answer is `400`, and when it is no longer so, `409` inside the transaction, so an old tab changes nothing.

   **Those decided before this keep everything.** They have no `clearsAt`, nor has one that an older Worker writes while it still runs, and neither the job, nor opening it, nor a report changes them. What becomes of them is the owner's to decide.

   **The trigger holds this too**, and not only the code. `clearsAt` can be set only by the change that makes the wrong call, dated now, and at least 168 hours on. Until the case is cleared it can move later, by itself, and never sooner. `facts` can change to `{}` and to nothing else, only after `clearsAt`, only while no other case about the person or the file is open or reported, and never back. A report can take a wrong call's place only while it has a `clearsAt` and its facts. **One thing it can't hold alone:** a trigger sees no case that another transaction hasn't committed. That none is opened while one is cleared rests on the page lock, which every lock and the job take first. A new way to open or clear a case has to take it too.

   **Asking us to look again.** Nobody is told of a lock, so there is nothing to ask about: it stays the plain `404` of section 4.3, before and after a wrong call. Once the picture is back in Held it is decided like any other, and if it is kept out, that refusal can be asked about once. The ask never opens the case and brings nothing back. A changed call about a suspension for harm to a child doesn't touch a case either: one that was reported stays whole.

**A clip or a picture of a game** (the AI moderation spec, Unit J2a, 2026-12-24) is locked, reported and answered the same way, as the kinds `clip` and `game_picture`. The press is on the game's case in To check and on its report, under each clip, each picture, the banner and the picture of a piece of news. It takes the file that was seen, and `409` says that it isn't in the game any more.

- **The lock** takes it out of every place it has in the game, whether players had it or it waits for a check. The game itself, its check and its version stay as they are, so someone who had the case open can still decide on it.
- **A clip's sizes and its poster** show the same thing, so they answer `404` from the same commit, and are deleted once the clip has moved. This costs one more question to the database for each of them. When the database doesn't answer, clips don't play.
- **The move goes piece by piece**, 5 MB at a time, as a clip can be 30 MB and the server can't hold two whole copies. It runs after the answer to the press, and the hourly job finishes one that stopped.
- **A wrong call puts it back in its game**, and not in Held: the Owner has seen it. What players had, they have again. In a live game anything else waits for its check. When its place was taken it gets the next free one. With no free place, or no game, it stays locked and goes with the details. The hourly job makes a clip's sizes again.
- **Its folder is never emptied over it.** The game can be thrown away, the account deleted or an undo run out before the file has moved. That file then stays until its move is over, and the rest goes.
- **An undo is refused** for a file that ever had a case, also after a wrong call.
- **On ruken.io the press is shut** until the Privacy page says that a case keeps details about the maker (the AI moderation spec, section 5).
- **A clip plays in the case after a press**, and counts as seen once it plays. A browser that can't play that kind of file says so, and to try Safari.

**Closing the account for good** is beside the report once there is one. It is the ask of section 4.2 with the reason `child_safety` and a typed why, sent as `POST /api/staff/asks` with the case it came from. Only the Owner can name a case, and one that isn't reported, or is about another account, is `404`. What the person is told never says what it was: they read what "something else" says.

**With no case, `child_safety` is an ordinary reason.** Harm to a child can be in words, with no picture to lock, so anyone who may ask for gone for good, a Checker too, may ask with it from the account, as section 4.2 says. Like any such ask it needs a second yes and changes nothing until then. Only an ask that names a case needs the Owner and a reported case about that account.

## 6. The staff AI

"Google's Gemini Decisions API makes the quick yes/no calls with a how-sure score (games, fan clips, pictures and links, sorting reports); the Claude API writes (morning brief, Ask box, account summaries, drafted answers). Read only: it never changes anything; people press every button and every question is recorded. It acts alone only in the safe direction: it may hide a clearly bad post until a person looks" (roadmap line 157).

### 6.1 The two ports

```ts
// src/lib/server/ai-decisions.ts
export interface Decisions {
  readonly name: "off" | "fake" | "vendor";
  decide(ask: { purpose: "game" | "report" | "post"; rule: string; text: string }): Promise<Finding>;
}

// src/lib/server/ai-writer.ts
export type Written = { words: string; looked: string[]; costMicros: number } | { cannot: "off" | "limit" | "unsure" };
export interface Writer {
  readonly name: "off" | "fake" | "vendor";
  write(ask: { purpose: "brief" | "ask" | "summary" | "how_to"; question: string; facts: Record<string, unknown> }): Promise<Written>;
}
```

| Adapter | When | What it does | Cost |
|---|---|---|---|
| `off` | production, with no secret set (every environment in this slice) | `Decisions`: `unsure`, sure 0. `Writer`: `{ cannot: "off" }`, drawn as `.aioff` | $0 |
| `fake` | not production only | deterministic: the verdict from marker words in the seeded text; the writing from a table of seeded questions, `unsure` for any other | $0 |
| `vendor` | production, with its secret, after the owner's card | **not built in this slice** | Gate 3 |

No vendor adapter is written here, on purpose: one that cannot be run against the real service cannot be proved, and an unproved file that talks to a paid service is a risk with no use. Each card (section 15) starts its own small unit: one adapter file behind the port, tests against the vendor's published contract, and the secret set by the owner.

**Production with `off` is today's Ruken.** People decide everything; queues sort by count and age; the Desk's `Waiting now` is plain counts from the database with no AI words; the Ask box says the AI is resting.

### 6.2 How sure, in numbers

The map leaves these to this spec. `sure` is 0 to 100.

| `sure` | Word on screen | What may follow |
|---|---|---|
| 90 to 100 | `Sure` | on a reported post with verdict `no`, at 95 or over: an AI hide (6.3) |
| 60 to 89 | `Fairly sure` | sorts the queue; nothing else |
| 0 to 59 | `Not sure` | a person decides, and no button stands out |

`AIFinding` shows on a case: what it saw, the word, and what it would do. It is advice. On a report and a held picture, **a person presses every button**. On a game the AI may only turn down an obvious no (6.3.1).

### 6.3 The one thing it does alone

"On reports the staff AI acts alone only in the safe direction: it may hide a clearly bad post until a person looks, never ban, delete or give strikes" (owner's card, 2026-12-12 04:41 UTC).

All of these must hold: the switch `ai_auto_hide` is on; the post is a review, an answer, a talk or a reply; it has at least one open report; `Decisions` answered `no` with `sure` of 95 or more; the post is not already hidden. Then the post's own repository hides it with `hiddenById` null, which its CHECK allows, and a `HeldPost` row and an `AiCall` line are written in the same transaction. The writer of the post is told `post_hidden`, with no reason, through `tell` in that transaction.

The post then waits in `/staff/held`. A person presses `Keep it hidden`, which is the ordinary take-down with its outcomes and tells the writer `message_taken_down` with the reason, or `Put it back`, a new `restore` in `reviews` and `talks` that clears the three `hidden` columns and is allowed only for a post with an open `HeldPost`.

With the `off` adapter this never happens: `off` answers `unsure`. It is built and proved with the `fake`.

The calls are made by `POST /jobs/staff-ai`, added to the hourly list in `cloudflare/worker.ts` beside `/jobs/sweep-commands`. It asks about reported posts and waiting games that have no `AiCall` yet, at most 50 an hour. **While the adapter is `off` the job returns at once**: it makes no call and writes no line. The cron trigger itself does not change (Gate 2).

### 6.3.1 It turns down the obvious noes

"A human plays every accepted game, AI functions like a resume ATS, rejects the obvious no's" (owner, 2026-12-22). So the AI looks at a game first and may send it back alone; it never lets one in. **Every game that gets in was played by a person.**

All of these must hold: the switch `ai_send_back` is on; the game waits and nobody has taken it; `Decisions` answered `no` with `sure` of 95 or more; and the reason is one of these on `files`: `wont_start`, `breaks`, `past_limit`, `pornography`, `gambling`, `ads`. Never for how good the game is (`not_good_enough`), its age, its kind or whether it is a copy: a person says those. The send-back is the ordinary one, by the system, with an `AiCall` line in the same transaction. The maker reads the same words, and that a machine looked. `Ask us to look again` goes to a person, always.

A change to a game that is already out follows the same rule. The version players have stays up.

With the `off` adapter this never happens, and a person sees every game sent in. It is built and proved with the `fake`. The weekly spot check of 6.5 counts these calls too.

### 6.4 Read only, held by structure

- Everything that talks to an AI port is in `src/features/staff/ai/`. An architecture rule lets those files import `src/lib/`, the staff `ports.ts` and `src/features/staff/store/reads.ts`, and nothing else: no repository, no barrel of this or another feature, no `appendRecord`, no `tell`.
- **`store/reads.ts` is the one file the AI reads through, and it cannot write.** The rules of section 10 would otherwise leave it nowhere to stand: Prisma is allowed only in `store/`, `store/` may be imported only by `repository.ts`, every feature barrel exports a write, and the AI's folder may import no write. So it is a Prisma file of its own kind, as `src/features/inbox/repository.ts` is: it imports `src/lib/` and the Prisma client only, reads other features' tables directly with `findMany`, `findFirst`, `count`, `groupBy` and `SELECT`, and a static check fails it on `create`, `update`, `upsert`, `delete`, their `Many` forms, `$executeRaw`, `$transaction`, and any raw SQL that is not one `SELECT`. The same check fails it on the names `phoneNumber`, `email`, `paperEmail`, `adultOn` and `ipAddress`, so a personal detail has no way in. It exports counts, queues and one account's summary; the `facts` handed to `Writer` are built from it.
- **What comes back is words.** They are shown as text, never as markup, and never parsed into a press. Words a member wrote reach the AI as data inside `facts` and `text`, never as instructions.
- The caller, outside that folder, writes the `AiCall` line and, for 6.3 and 6.3.1 alone, calls the post's own repository or the checks' service.
- **Personal details never go in.** `facts` and `text` hold no phone number, email, birth date or address; a unit test builds each ask and fails on those shapes.

### 6.5 The limit, spot checks and Our AI

- "AI spending has a monthly limit only the owner can raise; near it a Lead asks the owner; at it the AI's work goes to people until it is raised" (owner's card, 2026-12-12 04:58 UTC). `AiBudget(month, limitMicros, spentMicros)`. The limit carries over: a month uses the newest limit set in it or before it, and counts only its own spend, so the AI starts again "when the owner raises the limit or on 1 January" (`#ourai.hit`). The month's first cost makes its row, with the limit carried over. When no limit was ever set it is 0. At the limit every port answers as `off` does. In this slice every `costMicros` is 0.
- "Staff re-check 5 random AI calls each week; the disagree rate shows on the Desk" (owner's card, 2026-12-12 04:54 UTC). `/staff/ai` (`#ourai` with `.spot`, `.agreed`, `.disq`, `.spotdone`) offers 5 of the `Decisions` calls of the last full Chicago week (Monday to Monday), picked with the injected random seed, which stays the same all week; each answer is an `AiSpotCheck` row, whose `week` is the Monday of the calls' week. That week is over, so a new call never changes the five. With fewer than 5 calls it offers what there is.
- `/staff/ai` also says what the AI may do alone, what it drafts and what it never does, and which adapter answers now.

### 6.6 The Ask box and Waiting now

- **Ask** (`.askai`, `.asking`, `.asknone`, `.asknorole`, `.aioff`): a question of at most 500 characters. The answer shows its words and `where it looked`. `.asknone` when the writer cannot say; `.asknorole` when the answer would need a room the asker's job may not open, checked before any call; `.aioff` when the adapter is `off` or the limit is reached. Each question and answer is an `AiCall` line with the asker. When the asker left staff while the writer was answering, only what the call cost is kept.
- **Waiting now**: what needs a person, by room, as counts read from the database. With a writer, a short brief sits above the counts; without one, the counts alone.

## 7. Running the team

### 7.1 The Desk

`/staff/desk` (`#desk` with `.calm`, `.away`, `.solo`): the greeting, who is away, Waiting now, what needs a second yes, the new person's `Your first week`, the Ask box, for the Owner who signed in, and for a solo founder `While it's just you`, which says that a second yes is a second look by the same person. What waits comes first, and the Ask box is the main button only when nothing does. A row counts only what this person can do something about: no game whose newest files didn't copy, and no ask to look again about a call of their own, unless nobody else could answer it. `.broken`, a service that turns its own switch off, waits for the first real service (`plan.md`).

### 7.2 Look up and the one account page

- `/staff/find` (`#find` with `.fnew`, `.fnone`, `.byphone`): one box for a name, a member address, a game or a phone number. A phone number is matched whole, never in part. One person may look for 30 numbers an hour, and each one writes a line, found or not. No line says what was typed.
- `/staff/accounts/[id=id]` (`#acct` with `.own`): about, pages, games, reports about them, strikes and holds, what happened (their record lines as a subject), what they have up for someone who may lock it (section 5.5), staff notes, and `Your call`. On a person's own account, `Your call` is replaced by `.own` and every press on it is refused by the server (section 2.4). Nobody writes a note on their own account either. Opening your own details stays allowed, with a reason and a line like any other look.
- **The WhyGate** (`.whyq`, `.whypick`, `.seen`): "staff pick a reason each time before seeing a member's personal details; each look is recorded" (owner's card, 2026-12-12 04:44 UTC). The phone number and the sign-in places are not in the page's first response. `POST /api/staff/accounts/[id=id]/details` takes a reason from a short list, writes the line, and answers the details with `no-store`. They are shown until the page is left and are asked for again next time.
- **Staff notes** (`.noteq`, `.noted`): `StaffNote`, at most 1,000 characters, seen only by staff, never changed or deleted. A note outlives its account, so the server blots out email addresses, phone numbers and birthdays before it keeps one, as it does in the record, and the card asks for none.
- Membership, money and store parts of the page wait for Slices 9 and 10; the refund states come in Unit L. The AI's account summary waits for a writer (section 14.2).

### 7.3 The Owner room

`/staff/owner` (`#owner` with `.away`, `.handq`, `.gave`, `.solo`), for the Owner alone: `Only you` items (asks waiting for the Owner, the lost-phone asks, the AI limit); who does what (rooms by job, from `StaffMember`); **away mode** (`StaffAway`: from, until, and the Lead who covers, shown on the Desk); and **every outside service and its spend**: a list kept in code of each service Ruken uses, its plan, and this month's AI spend from `AiCall`. No vendor's billing API is called; a service with no number says `Free plan`. `.spendok`, `.spendno` and `.billfail` need those numbers and are not built.

While the Owner is away, the Lead answers day-to-day questions; child safety, Leads and the AI limit still wait for the Owner. Time away that starts later shows here as `From … until …` with a way to cancel it, and on the Desk only once it starts.

### 7.4 Set up

`/staff/set-up` (`#switches`, `#upnow`).

- **Switches.** `StaffSwitch(name, off, why, byId, at)`; no row means on. This slice builds the ones whose thing exists:

  | Name | Mockup | Off means | Back on |
  |---|---|---|---|
  | `sign_ups` | `sgnw`, New sign-ups | nobody new can join | **a second yes** |
  | `new_games` | `gamew`, New games | makers can't send a game or a new version, from the browser, `/api/v1`, the CLI or MCP alike | one press with `Sure?` |
  | `ai_game_check` | `checkw`, The AI game checker | no finding on a game; every game goes to a person, as it does anyway (decision 6) | one press |
  | `ai_send_back` | none (section 6.3.1, the owner, 2026-12-22), The AI sends back games with a plain problem | the AI sends no game back; a person decides on every one | one press |
  | `ai_auto_hide` | `hidew`, The AI hides clearly bad reported posts | reported posts stay up until a person looks | one press |

  Off is always one press with a `ReasonCard`. "The owner or a Lead may turn buying, payouts or sign-ups off at once; turning them back on needs a second person" (owner's card, 2026-12-12 04:51 UTC), and the mockup says the same: "Turning sign-ups, buying or payouts back on needs a second yes." So **only `sign_ups` asks for a `StaffAsk` in this slice**; buying and payouts will when their slices bring them. Every other switch comes back on with one press and `Sure?`, as the drawn fan-clips switch does. Buying, payouts, fan clips and live streams come with their slices. `clipw` (`The AI clip, picture and link checker`) is not built: with no picture service a new picture shows at once, and the link rules are not an AI, so the switch would change nothing; it comes with the picture card (section 14.2). And `helpw` (`Ask Ruken's AI helper`, "Off sends every help chat to a person") is the members' help chat and comes with Slice 11.
- **A switch reaches the members' app as data.** `accounts` and `studio` are below `staff` and do not read `StaffSwitch`; and `tests/architecture.test.ts` keeps both from importing `src/lib/words/site/`, where the two lines live. So the route does both jobs: it reads `switches()` from the staff barrel, picks the line from the site words, and hands the feature the answer and the words as plain data, as routes already pass playtest state to `feed`. Four routes change, all in Unit J: `src/routes/api/accounts/getting-in/+server.ts` for `sign_ups`; and for `new_games`, `src/routes/api/make/[game]/send/+server.ts`, its twin `src/routes/api/v1/games/[game]/send/+server.ts`, and `src/routes/api/v1/games/[game]/new-version/+server.ts`. The last is what `npx ruken update` and the MCP tool `send_new_version` call; without it the switch would stop a game sent from the browser and let a new version through from a computer. Put back stops too, in Studio (`src/routes/api/make/[game]/state/+server.ts`) and in `/api/v1` (`put-back`), but only where it sends a changed game to a person again: an unchanged one still goes back up. Fetching a game's files can take minutes, so a send that fetches them asks `new_games` again just before it sends, in the same transaction, and sends nothing if staff closed it meanwhile. `gamefiles` gets that question from the route as a function and imports nothing from `staff`. What a person would look at for the first time stops the same way: a game that waits takes no new files, websites or banner, and `Ask us to look again` is refused on a sent-back game that has changed since. On an unchanged one it doesn't ask `new_games`: it is an appeal about a decision, not a game being sent. With `sign_ups` off, the code that makes the account is refused as well as the number. The lines are the mockup's (`#offq`): `Joining is closed for a bit. Try again later.` and `Sending games is closed for a bit.` (Gate 6).
- **Up now**: each port's adapter name, and the database's health from `root.askDatabase()`. What doesn't answer comes first. While no picture checker is switched on, the row says so and that new pictures show at once.
- Countries and the rule book's editing are not built (section 14.2).

### 7.5 The second yes

One machine, `StaffAsk`, from `map/staff.md`: drafted, asked with why, then approved, refused or taken back. Used in this slice by: gone for good; turning `sign_ups` back on; raising the AI limit, which a Lead asks for and only the Owner answers (section 6.5); a refund that needs Money (section 8). The server refuses an answer from the asker, and from a job without the power. Nobody who made a suspension that runs when gone for good is asked can answer it either, and two can run at once. When none of them can and nobody else has the power, one of them answers, and the line says `done alone`. An ask and its answer are always two presses to the server and two lines: `ask.make` (`refund.ask` for a refund, which its own press asks for), then the kind's own line for a yes (`account.ban`, `refund.done`), `ask.refuse` or `ask.take_back`. Each kind is one line of `KINDS` in `rooms/asks.ts`, and `AskCard.svelte` draws it.

### 7.6 The Staff room and a first week

- `/staff/people` (`#people` with `.addp`, `.nofind`, `.added`, `.alone`, `.solo`) and `/staff/people/[id=id]` (`#person1` with `.ticked`, `.roleq`, `.roled`, `.resetq`, `.reset`, `.pauseq`, `.paused`, `.outq`, `.gone`): add a person by member address, with a job; change the job; give or take a tick; reset the code app; pause; take off staff with a why. A Lead can do none of these to the Owner **or to another Lead**, and cannot make a Lead: the Lead choice in `.addp` is off for a Lead and reads `Only the owner can make a Lead`, and a Lead's page reads `Only the owner can pause or take off a Lead`. Nobody can do any of them to themselves (section 2.4). Nobody can end the Owner's job, and the unique index allows one Owner. Reset and take-off call `resetCodeApp(tx, userId)` and `endStaffSessions(tx, userId)`, which Unit B exports from `store/access.ts`; Unit K calls them and does not change that file. **Since 2026-12-31** a press that gives someone more (adding, a new job, a tick on, reset, let back in, put back, works alone) also takes the presser's own six numbers, so a staff session alone is not enough. Pausing, taking off and unticking take none, so nothing slows them down.
- "Giving a staff member money rights needs no second yes; the owner or a Lead gives them alone, with a `Sure?` card and a line in the record" (owner's card, 2026-12-12 05:41 UTC).
- **A held account cannot join staff.** Adding, letting back in and putting back each lock the account's `User` row and refuse while it has an active `AccountHold` (section 2.4).
- An added person is told nothing by text (Slice 11). They see `Welcome to Ruken staff` at their next `/staff/sign-in`.
- **A first week** (`#onboard`, `#practice`, `#myweek`): `StaffMember.aloneAt` is null until `Let <name> work alone?`. Until then each call the person makes is real and takes effect, and also waits in `Look over <name>'s call` for someone else, who agrees or disagrees (`StaffLookOver`). A call is every decision about a game, a post, a held thing or a member: a yes or a no to closing an account for good, an answer to an ask to look again and a refund are among them. A lock is not, as only the Owner sees what is locked. A disagreement changes nothing by itself; the person who looked over makes the other call if one is needed. The card shows what the call was about: a post, a help message or a link as its words, a game or an account as a link to its case, and a picture that was let in as a link to the page it is on. When it has changed since, is locked (section 5.5), or its owner is leaving, the card says it can't be shown, in the same words, so it never tells anyone that something is locked.
- **Practice.** Past cases whose real call is known, shown with no outcome: the person makes the call, then sees the team's. `StaffPractice` keeps the answers. A practice call changes nothing and reaches nothing but its own table. Left out: a first-week call until whoever looked it over agrees, and any call they didn't agree with; a post hidden for anything but a scam, or written under one; anything by someone who is deleting their account, is suspended or put up something that is locked (section 5.5); a game sent back as rude, pornographic, not allowed or for a reason only a note gives, such as `It isn't good enough yet`; and a case that has changed since. A game's release day is never shown, because only a game that was let in has one.
- `/staff/first-week` is the person's own steps.

### 7.7 How we do it

`/staff/how` (`#howto`): the handbook by room. A page is a `StaffHowTo` row. "Kept up by the AI" means suggested changes: `StaffHowToSuggestion`, written through `Writer` with purpose `how_to`, which the Owner accepts or not (`.howok`, `.howno`). With the `off` adapter there are no suggestions, and the Owner and Leads edit a page by hand. The first pages are in the words file, made from this spec's rules: one each for To check, Reports, Held, Safety and Set up. A page has no row until someone changes it, so nothing needs to be added to the live database. A page is one step on each line, up to 2,000 letters.

### 7.8 Presses: the contract

Every staff press is `POST`, `PUT` or `DELETE` under `/api/staff/`. Two steps are written in the handler itself and the rest are in a helper, because that is where the architecture test looks.

**In each mutating `+server.ts`, inline.** `tests/architecture.test.ts` (the rule "checks address shapes before queries and requires a strict Origin check on each browser API mutation") parses each file and reads the handler's own statements; a check inside a function the handler calls is not seen, and the test fails. So every handler is written as `src/routes/api/staff/games/[slug]/+server.ts` is on `main`:

```ts
// src/routes/api/staff/reports/page/[handle]/+server.ts
export const POST: RequestHandler = ({ request, url, params, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: noStore });
  return staffPress({ request, params, locals }, "reports", decidePage);
};
```

1. **The strict Origin guard is the handler's first statement that is not a plain variable statement**, in exactly that form, answering `403` with `noStore`. Nothing is called, awaited or constructed before it.
2. **On `reports/page/[handle]`, the `!validHandle(params.handle)` guard answering `404` comes next**, and no statement before it holds `await`, `params` or `handle`. That is why the handler takes `request`, `url`, `params` and `locals` in its parameter list: a `const { params } = event` above the guard would fail the rule. A `GET` on that address carries the same handle guard. Addresses with `[id=id]` are held to their shape by the param matcher; `[name]` and `[page]` are checked against the names the code knows, inside the helper.

**Then `staffPress({ request, params, locals }, power, run)`, from the staff barrel,** in this order: `locals.staff`, or `401` for a staff account and `404` for anyone else; `may(job, ticks, power, on)`, or `404`; a JSON body of at most 8,192 B (`415`, `413`, `400`), except on `games/[slug]`, whose "Send it back" form can hold a full note of 500 letters on every part and so has a limit worked out from that form (`DECIDE_GAME_BYTES`); the `version` of what is being decided, or `409` when it changed under the person, as `staffApi` answers today; the limit; then one transaction holding the press and its line. No handler can forget one of those, and rule 10 holds every handler to the call.

**That transaction first asks whether the person still has their place.** The hook read it before the body came, and a body can take its time. So before it writes anything, the transaction calls `stillOnStaff(tx, by, about?)` from `store/access.ts`: the `StaffMember` row is not ended or paused and has the same job, every tick they had is still there, the staff session is still good, which a code app reset ends, and so is the member session it was made under, which signing out ends. If not, the answer is `404` and nothing is written. `decided` asks it for every decision, and Look up, notes, the Record and the three answers to a child safety case ask it themselves. The rows are locked `FOR SHARE`, so taking someone off staff comes before the press or after it. A press that locks another account or changes its staff rows gives it as `about`, and both accounts are then locked first, in the order of their ids, so two people who press on each other cannot deadlock.

| Press | Address | Power |
|---|---|---|
| Decide a reported page | `POST /api/staff/reports/page/[handle]` | reports |
| Strike, hold, lift | `POST /api/staff/accounts/[id=id]/standing` | reports |
| Personal details, with a why | `POST /api/staff/accounts/[id=id]/details` | look up |
| A staff note | `POST /api/staff/notes` | look up |
| Show or keep out a held thing | `POST /api/staff/held/[id=id]` | reports |
| Lock a held picture that could harm a child | `POST /api/staff/held/[id=id]`, `do: "lock"` | reports |
| Lock a photo or banner that is up | `POST /api/staff/child-safety`, `{ room: "find", account, kind, key }`, or from a report `{ room: "reports", page, kind, key }` | reports |
| Lock a post that could harm a child | `POST /api/staff/child-safety`, `{ room: "held", kind, id, version }`, or `room: "reports"` from a report | reports |
| Lock a clip or a picture of a game | `POST /api/staff/child-safety`, `{ room: "games", file }`, or `room: "reports"` from a report | reports |
| Show, report or give back a child safety case | `POST /api/staff/child-safety/[id=id]` | Owner |
| Ask, answer or take back a second yes | `POST /api/staff/asks`, `PUT /api/staff/asks/[id=id]` | the ask's kind |
| Decide a look again | `PUT /api/staff/appeals/[id=id]` | the subject's room |
| A switch | `PUT /api/staff/switches/[name]` | set up |
| Ask the AI; a spot check; the limit | `POST /api/staff/ai/ask`, `PUT /api/staff/ai/spot/[id=id]`, `PUT /api/staff/ai/limit` | every job; spot checks; Owner |
| A person's job, tick, reset, pause, end | `POST /api/staff/people`, `PUT /api/staff/people/[id=id]` | staff room |
| Look over a call; a practice call | `PUT /api/staff/look-over/[id=id]`, `POST /api/staff/practice` | staff room; self |
| A handbook page; yes or no to a suggestion | `PUT /api/staff/how/[page]` | Owner, Lead; a suggestion, the Owner only |
| Away mode | `PUT /api/staff/owner/away` | Owner |
| A refund | `POST /api/staff/accounts/[id=id]/refund` | refund |
| The four on `main` | `games/[slug]`, `reports/[slug]`, `posts/[kind=post]/[id=id]`, `help/[message=id]` | to check, or reports |

Sign-in, set-up, the lost-phone ask and sign-out are form actions on `/staff/sign-in`, under SvelteKit's own origin protection, which the architecture test already holds on.

**Errors carry nothing.** A refusal is a bare status, or `{ says }` in the words file's words where a person must be told what to change. No body names a table, a database error, a reporter or a personal detail. Every answer is `cache-control: private, no-store`.

## 8. The refund rule, as a port for Slice 9

"One Help person may refund one membership payment alone; bigger or repeated refunds need a Money person" (owner's card, 2026-12-12 04:42 UTC). Membership is $0 and nobody has paid, so there is nothing to refund until Slice 9. This slice builds the rule and the screen against a port.

```ts
// src/features/membership/ports.ts
export interface Refunds {
  readonly name: "off" | "fake" | "coinflow";
  payments(userId: string): Promise<{ id: string; paidAt: Date; cents: number }[]>;
  refund(paymentId: string, key: string): Promise<"refunded" | "already" | "refused">;
}
```

- `off` in production: no payments, and the account page says refunds open with paid membership. `fake`, not production only, in `src/features/membership/fake-refunds.ts`, with seeded payments. `refundsOf(root)` in `membership` picks between them by `root.auth.production`, as `githubOf` does. **`coinflow` is Slice 9's.**
- The rule is pure, in `src/features/staff/refunds.ts`: a refund goes through alone when the asker may refund, it is one payment, and that member has no `refund.done` line in the record in the last 12 months. Otherwise it becomes a `StaffAsk` for Money.
- `key` is an idempotency key, so a press sent twice refunds once.
- **Who could say yes.** Everyone active on staff with `refund_yes`, by job or by tick, but whoever asks and the member it is about: `aloneWith` counts them, as it does for every other call. `solo` counts only the Owner and Leads, so it would pass over a Money person. When nobody is left, someone who holds `refund_yes` refunds it themselves and the line says `done alone`. Someone without it asks and waits.
- One ask waits for a member at a time. Its answer is Unit F's press (`PUT /api/staff/asks/[id=id]`), and `payload` holds the payment, its cents and the code of the reason. A yes gives back that payment, with the ask's id as the key. A no or a take-back makes room for another ask.
- **Where Money answers.** On the account page, and on the Desk, which lists the refunds this person can answer. Money has no Safety room, and Read only with the Money tick can't open an account either. Safety lists the asks to close an account alone.
- States on the account page: `.refundq`, `.refunded`, `.refundask`, `.askedm`.

## 9. Database migrations, rollback, and the preview database

### 9.1 Migrations

Seven migrations. Four are Unit A's, and this paragraph is about them. `slice8_child_safety` has the same form, `slice8_was_up` adds two empty columns, and `slice8_wrong_lock_clears` adds one and replaces one function; all three are at the end of this section. Each file is `BEGIN;`, then `SET LOCAL lock_timeout = '5s';`, then the statements below, then `COMMIT;`. The pair is needed because `prisma migrate deploy` sends each statement on its own, in no transaction: without it the lock timeout does nothing, and a migration that fails halfway leaves its first types and tables behind, so the next deploy cannot run it again. A migration that fails inside the pair prints `current transaction is aborted` and the migration's name; the cause itself is in Postgres's log. Mark it `prisma migrate resolve --rolled-back <name>`, then deploy again. If the connection dropped just after `COMMIT;`, its tables are already there: check for them first, and mark it `--applied <name>` instead. Between the lock timeout and `COMMIT;` there is only `CREATE TYPE`, `CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE … ADD CONSTRAINT`, `CREATE FUNCTION` and `CREATE TRIGGER`, **each on a table the same file creates**. The models go in a new `prisma/schema/staff.prisma`; `User` gains relation fields in `accounts.prisma` only, which is no SQL. Every foreign key to `"User"` is `ON DELETE RESTRICT`. Every enum is new.

**`20261223090000_slice8_staff_access`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `StaffMember` | `userId` → `User`; `job` enum `StaffJob` (`owner`, `lead`, `checker`, `help`, `money`, `read_only`); `addedAt`; `addedById` text; `aloneAt`, `pausedAt`, `endedAt` nullable; `endedWhy` text nullable | PK `(userId)`; unique index on a constant where `job = 'owner' AND "endedAt" IS NULL`: **one Owner** | `staff` |
| `StaffTick` | `userId` → `User`; `room` enum `StaffRoom` (`to_check`, `safety`, `help`, `money`, `record`, `set_up`); `givenById` text; `givenAt` | PK `(userId, room)` | `staff` |
| `StaffCodeApp` | `userId` → `User`; `sealed` bytea; `iv` bytea; `confirmedAt` nullable; `lastStep` bigint nullable; `lostAskedAt` nullable; `madeAt` | PK `(userId)`; CHECK `octet_length("iv") = 12` | `staff` |
| `StaffSession` | `id`; `userId` → `User`; `memberSessionId` text; `tokenHash` text; `madeAt`, `seenAt`, `expiresAt`; `endedAt` nullable | unique `(tokenHash)`; index `(userId, expiresAt)` | `staff` |

**`20261223090100_slice8_record`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `StaffRecord` | `id`; `at`; `actor` enum `RecordActor` (`person`, `ai`, `system`); `actorId` text nullable; `job` `StaffJob` nullable; `action` text; `room` text; `subjectKind`, `subjectId` text nullable; `why` text nullable; `doneAlone` bool default false; `aiCallId` text nullable; `detail` jsonb nullable | **no foreign key**; CHECK `action ~ '^[a-z][a-z0-9_.]{2,63}$'`; CHECK `why` at most 500; CHECK `octet_length("detail"::text) <= 2048`; CHECK a `person` has an `actorId`; indexes `(at)`, `(actorId, at)`, `(subjectKind, subjectId, at)`, `(action, at)`; trigger `StaffRecord_append_only` | `record` |
| `AiCall` | `id`; `at`; `port` enum `AiPort` (`decisions`, `writer`, `pictures`, `links`); `adapter` text; `purpose` text; `subjectKind`, `subjectId` text nullable; `verdict` text nullable; `sure` smallint nullable; `costMicros` bigint default 0; `askedById` text nullable; `question`, `answer` text nullable | **no foreign key**; CHECK `sure BETWEEN 0 AND 100`; CHECK `question` at most 2,000 and `answer` at most 8,000; CHECK `costMicros >= 0`; indexes `(at)`, `(subjectKind, subjectId)`; trigger `AiCall_append_only` | `record` |
| `AiSpotCheck` | `aiCallId` → `AiCall`; `week` date; `checkedById` text; `agreed` bool; `at` | PK `(aiCallId)`; index `(week)` | `record` |
| `AiBudget` | `month` date; `limitMicros` bigint; `spentMicros` bigint default 0; `changedById` text; `changedAt` | PK `(month)`; CHECK both at least 0; a month with no row uses the newest earlier limit and has spent 0 | `record` |

Each trigger is one `plpgsql` function that raises `'<Table> is append-only'`, bound `BEFORE UPDATE OR DELETE` for each row and `BEFORE TRUNCATE` for each statement.

**`20261223090200_slice8_moderation`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `AccountStrike` | `id`; `userId` → `User`; `reason` enum `StrikeReason` (`hateful`, `sexual`, `scam`, `copied`, `harassment`, `child_safety`, `fraud`, `threats`, `other`); `note` nullable; `givenById` text; `givenAt`; `fadesAt`; `liftedAt` nullable; `liftedById` text nullable | index `(userId, givenAt)` | `accounts` |
| `AccountHold` | `id`; `userId` → `User`; `kind` enum `HoldKind` (`days`, `for_good`); `reason` `StrikeReason`; `fromAt`; `until` nullable; `strikeId` → `AccountStrike` nullable; `madeById` text; `liftedAt` nullable; `liftedById` text nullable | index `(userId, until)`; CHECK `(kind = 'for_good') = ("until" IS NULL)` | `accounts` |
| `BannedPhone` | `phoneHash` text; `at` | PK `(phoneHash)`; no foreign key | `accounts` |
| `PageTakedown` | `id`; `pageUserId` → `User`; `reason` `ReportReason` (the existing type, used, not changed); `note` nullable; `byId` text; `at`; `liftedAt` nullable; `liftedById` text nullable | unique index `(pageUserId)` where `"liftedAt" IS NULL` | `profiles` |
| `MediaCheck` | `id`; `ownerId` → `User`; `kind` enum `MediaKind` (`photo`, `banner`, `link`); `key` text; `state` enum `MediaState` (`checking`, `shown`, `held`, `refused`); `aiCallId` text nullable; `why` text nullable; `at`; `decidedAt` nullable; `decidedById` text nullable | unique `(kind, key)`; index `(state, at)`; index `(ownerId)` | `profiles` |
| `HeldPost` | `id`; `kind` enum `HeldPostKind` (`review`, `answer`, `talk`, `reply`); `postId` text; `aiCallId` text; `hiddenAt`; `decision` enum `HeldPostDecision` (`kept_hidden`, `put_back`) nullable; `decidedAt` nullable; `decidedById` text nullable | unique index `(kind, postId)` where `"decidedAt" IS NULL`; no foreign key | `staff` |
| `Appeal` | `id`; `userId` → `User`; `subjectKind` text; `subjectId` text; `words` text; `askedAt`; `firstCallById` text nullable; `decision` enum `AppealDecision` (`changed`, `kept`) nullable; `decidedById` text nullable; `decidedAt` nullable; `why` text nullable; `doneAlone` bool default false | unique `(subjectKind, subjectId)`; CHECK `words` at most 500; CHECK `"decidedById" IS NULL OR "firstCallById" IS NULL OR "decidedById" <> "firstCallById" OR "doneAlone"` | `staff` |
| `ModerationNotice` | `id`; `userId` → `User`; `kind` enum `ModerationNoticeKind` (the eighteen of section 4.4); `studio` bool default false; `reason` text nullable; `at` | index `(userId, studio, at)`; index `(at)` | `record` writes (`tell`); `inbox` and `gethelp` read; `actions` sweeps |

**`20261223090300_slice8_desk`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `StaffAsk` | `id`; `kind` text; `subjectKind`, `subjectId` text nullable; `why` text; `payload` jsonb nullable; `askedById` text; `askedAt`; `answer` enum `AskAnswer` (`yes`, `no`, `taken_back`) nullable; `answeredById` text nullable; `answeredAt` nullable; `doneAlone` bool default false | index `(answer, askedAt)`; CHECK `"answeredById" IS NULL OR "answeredById" <> "askedById" OR "doneAlone" OR answer = 'taken_back'` | `staff` |
| `StaffSwitch` | `name` text; `off` bool; `why` text; `byId` text; `at` | PK `(name)` | `staff` |
| `StaffNote` | `id`; `subjectKind`, `subjectId` text; `words` text; `byId` text; `at` | index `(subjectKind, subjectId, at)`; CHECK `words` at most 1,000 | `staff` |
| `StaffAway` | `userId` → `User`; `fromAt`; `until`; `coverId` text nullable | PK `(userId)` | `staff` |
| `StaffLookOver` | `recordId` text; `byId` text; `agreed` bool; `why` text nullable; `at` | PK `(recordId)` | `staff` |
| `StaffPractice` | `userId` → `User`; `caseRef` text; `call` text; `teamCall` text; `at` | PK `(userId, caseRef)` | `staff` |
| `StaffHowTo` | `id`; `room` text; `slug` text; `title` text; `body` text; `changedById` text; `changedAt` | unique `(slug)`; CHECK `body` at most 20,000 | `staff` |
| `StaffHowToSuggestion` | `id`; `pageId` → `StaffHowTo` `ON DELETE CASCADE`; `body` text; `aiCallId` text; `state` enum `SuggestionState` (`open`, `taken`, `left`); `at`; `decidedById` text nullable | index `(state, at)` | `staff` |

Defaults, by construction: no `StaffMember` row means the roles in `StaffAssignment` decide, as today (section 2.5); no `MediaCheck` row means shown, as today; no `StaffSwitch` row means on; no `AiBudget` row for this month or an earlier one means a limit of 0; no `AccountHold` row means no hold.

Ids of staff in these tables (`byId`, `givenById` and the like) are plain text with no foreign key, so a line about a decision outlives the account that made it.

**`20261224090000_slice8_child_safety`**, Unit H3's: a fifth file, in the same form.

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `ChildSafetyCase` | `id`; `kind`, `subjectId`, `key`, `lockedKey` text; `sentAt` nullable: one put up before there were checks has no time; `wasUp`; `why`, `aiCallId` text nullable; `uploaderId` text; `facts` jsonb; `lockedAt`; `lockedById` text; `settledAt` nullable: when its file was last all in one place, and empty while the locked copy of a cleared case is still to be deleted; `reportNumber`, `reportedAt`, `reportedById` nullable; `notHarmAt`, `notHarmById` nullable; `clearsAt` nullable: when a wrong call may be cleared | unique `(lockedKey)`; index `(key)`; CHECK: a report has all three of its parts, a wrong call both of its, and never both answers; trigger `ChildSafetyCase_kept`: no `DELETE`, no `TRUNCATE`, no change to what was copied or to an answer given, but for the file below | `childsafety` |

**`20261224100000_slice8_was_up`**, a sixth file and the first that isn't create-only: a nullable `wasUp` boolean, with no default, on `GameReview` and on `PageTakedown` (section 4.3). Nothing is written to a row that is there, so it takes a short lock and rewrites no table, and a Worker of one version back goes on without it.

**`20261224110000_slice8_wrong_lock_clears`**, a seventh file, adds a nullable `clearsAt` time to `ChildSafetyCase`, with no default, and writes no row. It replaces the function behind `ChildSafetyCase_kept` with one that also lets a wrong call be cleared once that time has passed, be reported until it is, or have that time moved later (section 5.5). A Worker of one version back never asks for either, everything it does write is still let in, and a wrong call it writes has no `clearsAt` and is never cleared.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/` gains `slice8_desk.sql`, `slice8_moderation.sql`, `slice8_record.sql` and `slice8_staff_access.sql`, run newest first, and Unit H3 adds `slice8_child_safety.sql` before them. `slice8_was_up.sql` runs before them: it takes the two columns away, and refuses while either holds a value. `slice8_wrong_lock_clears.sql` runs first of all, once the Worker is back: it puts the older function back and takes `clearsAt` away, and refuses while a case holds one. Each of the others:

1. **Is one transaction**, `BEGIN;` to `COMMIT;`. After `SET LOCAL lock_timeout = '5s';` it takes `LOCK TABLE … IN ACCESS EXCLUSIVE MODE` on every table it drops, so no row can arrive between the check and the drops. Without the transaction, `psql -f` prints the refusal, carries on and drops the tables.
2. **Refuses while rows exist.** A `DO` block raises `EXCEPTION 'slice8 rollback refused: "<Table>" holds rows'` for each table it would drop that is not empty. On the live database that is the expected answer: dropping `StaffRecord` would destroy the audit trail, and dropping `AccountHold` would let every suspended account back in. The way back on live is the Worker rollback, which leaves the tables alone.
3. Then `DROP TRIGGER`, `DROP FUNCTION`, `DROP TABLE` in reverse order of dependence, and `DROP TYPE` for each enum. **No `CASCADE`**, and no `IF EXISTS`.

What going back means, by PR, is in [`rollback.md`](../rollback.md#going-back-past-slice-8-staff), which Unit M wrote from these notes: rolling the **Worker** back past Unit B opens `/staff` again to a member session with a staff role and no code; past Unit F it stops enforcing holds, for sessions and for computer keys; past Unit H it shows pictures that are still held; past Unit H3 it would serve a locked file whose move is unfinished, so first check that no `ChildSafetyCase` has a null `settledAt`. Rotating `BETTER_AUTH_SECRET` at any time resets every code app and makes every `BannedPhone` hash stop matching (sections 2.2 and 4.2). From each of those units on, fix forward first, and tell the owner the same hour of any rollback past one.

`tests/scripts/slice8-migrations.pg.ts`, on a real Postgres as its Slice 7 sibling does:

1. Start from the schema at `20261222090100_slice7_page_extras` with seeded rows in every table the slice reads.
2. Take a fingerprint: every table's columns, constraints and indexes, and a checksum of every row.
3. Apply the five migrations. Assert every new table, index, constraint, enum, function and trigger exists. Assert each CHECK refuses a bad row: a second active Owner; an IV of the wrong length; an `action` of the wrong shape; a `person` line with no actor; a `sure` of 101; a `for_good` hold with an `until`; an ask answered by its asker without `doneAlone`; an appeal decided by the person who made the first call; a second open appeal on one decision; a second unlifted takedown of one page. Assert `RESTRICT` refuses deleting a user who has a row in each table that names one.
4. Assert `UPDATE`, `DELETE` and `TRUNCATE` on `StaffRecord` and on `AiCall` each raise, and leave the row.
5. Assert the fingerprint of every pre-existing table is unchanged.
6. Insert a row in each new table and run the rollback files, each as one query and again one statement at a time, going on after an error as `psql -f` does: assert each **refuses** and changes nothing. Then, on a second copy of step 1's database with the five migrations applied and the new tables empty, run them: assert the schema and every pre-existing row match step 2 exactly, and that no new type, function, trigger or table remains.
7. Apply forward again, to prove the set can be repeated.
8. Read each migration's SQL and fail on: a file that does not open with `BEGIN` and `SET LOCAL lock_timeout = '5s'` and end with `COMMIT`; any other statement but the six kinds in 9.1, so any other transaction statement too; a second action in one `ALTER TABLE`; any `ALTER TABLE`, `CREATE INDEX` or `CREATE TRIGGER` naming a table the file does not create; any `ALTER TYPE`; any `ADD CONSTRAINT … CHECK` or `FOREIGN KEY` on a pre-existing table without `NOT VALID`; any `CREATE INDEX` on a pre-existing table without `CONCURRENTLY`; any `UPDATE`, `DELETE`, `INSERT`, `DROP`, `RENAME` or `ALTER … TYPE`. **The file is not cut with `.split(";")`.** A trigger's function body is dollar-quoted and holds semicolons of its own, and the words `UPDATE`, `DELETE` and `TRUNCATE` in `BEFORE UPDATE OR DELETE` and in the message it raises. The reader walks the text once, tracks `$$` and `$tag$` quotes, single-quoted strings and comments, and cuts a statement only at a semicolon outside all three; the forbidden words are looked for at the start of a statement, never inside a quoted body. The test carries its own cases for this: a function body with three semicolons is one statement, and an `UPDATE` hidden inside a dollar-quoted body run by `DO` still fails, because `DO` is not one of the six kinds.
9. With a second connection holding `"User"` under `ACCESS EXCLUSIVE`, run the real `prisma migrate deploy`: assert the first migration fails within about 5 seconds and leaves no table, enum or function behind. When the lock is gone, assert that `prisma migrate resolve --rolled-back` and a new deploy succeed. The command itself is run because `pg` wraps a whole file in a transaction of its own and hides a missing `BEGIN`.

The second copy exists because nothing can empty `StaffRecord` or `AiCall` once a row is in: that is the point of the trigger, and the test does not work around it.

### 9.3 Leaving, purge, and append-only

- **Staff cannot leave while staff.** `repository.ts:567` already refuses; an ended `StaffMember` with no `StaffAssignment` row can.
- **Purge** (`finishDeletion`): deletes by name, in an order the foreign keys allow, the member's `ModerationNotice`, `Appeal`, `MediaCheck` (its held object first, as the picture's is, and only for a row whose `kind` is `photo` or `banner`: a `link` row's `key` is a link's id and names no object, so `accountFiles` in `deletion.ts` never hands one to the file store), `PageTakedown`, `AccountHold`, `AccountStrike`, `StaffPractice`, `StaffAway`, `StaffSession`, `StaffCodeApp`, `StaffTick` and `StaffMember`. **`BannedPhone` stays**: it holds no id, and it is what keeps a banned person from joining again. **`ChildSafetyCase` stays**, with its file and what it copied, unless it was a wrong call that is cleared (section 5.5). **`StaffRecord`, `AiCall`, `StaffNote`, `StaffAsk` and `StaffLookOver` stay**: they name a person only by an opaque id, and what staff type has the common shapes of a phone number, an email and a birth date blotted out (section 3.1). A name or a street someone typed stays. The audit trail must outlive an account. Privacy says both (Gate 6).
- A `.pg.ts` test purges a member with a row in every table above and asserts: no row with a foreign key to them remains; the held object was deleted before the rows, and no delete was asked of the file store for a `link` row; the record lines about them remain and hold only their id; nobody else's rows were touched.
- **Append-only:** `tests/scripts/seed.test.ts`'s list gains `staffRecord`, `aiCall`, `staffNote`, `staffLookOver`, `moderationNotice` and `bannedPhone`.
- **`tests/scripts/seed.pg.ts`**, in Unit A. `TABLES` is "the tables the seed writes", and the test asserts each holds a row after the second run. So it gains **only the tables the seed fills, and the seed fills every one it gains**: `StaffMember`, `StaffTick`, `StaffCodeApp`, `StaffRecord`, `AiCall`, `AiSpotCheck`, `AiBudget`, `AccountStrike`, `AccountHold`, `BannedPhone`, `PageTakedown`, `MediaCheck`, `HeldPost`, `Appeal`, `ModerationNotice`, `StaffAsk`, `StaffSwitch`, `StaffNote`, `StaffLookOver`, `StaffPractice`, `StaffHowTo` and `StaffHowToSuggestion`. `StaffSession` and `StaffAway` are left out, as `Session` and `DeletionRequest` are: a sign-in or a journey makes those rows, never the seed. `keys` gains each of those with no `id` column.

### 9.4 The preview seed

Written whole in **Unit A**, so `seed.pg.ts` is green at its merge commit; Unit M makes one last pass and adds no table. Every person is synthetic, every address is on the test domain, and nobody takes a name from the mockup's story.

**Nothing that exists is given a new meaning.** The tests on `main` read the seed's people by name and assert exact lists, so the rule is: no new row hangs off `seed-member-one` to `-five`, `seed-maker-pixel`, `seed-maker-moss`, their pages, their games or their posts. `seed-staff-one` keeps its one `StaffAssignment`, `curator`, and gains only what the door needs to let it keep working: a `StaffMember` row with the job Checker, working alone, and a code app.

**Staff, all new accounts but the first.**

| Account | Job | `StaffAssignment` | Notes |
|---|---|---|---|
| `seed-staff-one` (exists) | Checker | `curator`, unchanged | every existing staff journey signs in as this one |
| `seed-staff-owner` | Owner | `owner` | named as `changedById` on this month's `AiBudget` row |
| `seed-staff-lead` | Lead | `head_curator`, `moderator` | |
| `seed-staff-new` | Checker, first week | `curator` | has the call waiting in `StaffLookOver`, and the `StaffPractice` rows |
| `seed-staff-help` | Help | `support` | holds the one seeded `StaffTick` (`record`) |
| `seed-staff-money` | Money | `finance` | |
| `seed-staff-reader` | Read only | `support` | |
| `seed-staff-fresh` | Checker | `curator` | no code app, for the set-up journey |
| `seed-staff-left` | ended | none | an ended job, for `.out` |

Each but `seed-staff-fresh` and `seed-staff-left` has a `StaffCodeApp` whose secret is a fixed test value sealed under the preview's own auth secret, so a journey can work out the six numbers with `totp.ts`. A seal takes a fresh IV each time, so a second seed run would change the row: **the seed inserts a `StaffCodeApp` only with that person's new `StaffMember` row**, and never updates one or puts back one that staff reset.

**Moderation, all on new accounts** named `seed-mod-*`, with one game, `seed-mod-game`, made by `seed-mod-maker`, for the posts that need a game.

| Rows | On |
|---|---|
| a reported page with three `PageReport` rows | `seed-mod-reported`, reported by `seed-mod-reporter-one` to `-three` |
| a `PageTakedown` with its `page_taken_down` notice, and the reporter's `page_report_taken_down` | `seed-mod-down`; `seed-mod-reporter-one` |
| one `AccountStrike` | `seed-mod-strike` |
| a second strike and a 7-day `AccountHold` | `seed-mod-held` |
| a `for_good` hold and a `BannedPhone` | `seed-mod-gone` |
| `MediaCheck`: a held picture, a held banner, a refused picture, a held link, a shown link | `seed-mod-media` |
| a reported review on `seed-mod-game` that the `fake` hides, with its `HeldPost` and `AiCall` | `seed-mod-writer`, reported by `seed-mod-reporter-one` |
| a second review on `seed-mod-game` that the `fake` is unsure about, with its `AiCall` and no report: a report would change the queue whose length `reviews.pg.ts` holds | `seed-mod-media`, since one person has one review of a game |
| an `Appeal` that is open (the takedown) and one decided (the strike) | `seed-mod-down`; `seed-mod-strike` |
| a maker's report of a player's message | `seed-mod-maker`, about `seed-mod-writer`, on `seed-mod-game` |

**Three that staff can open.** `/staff/accounts/[id=id]` takes only ids of a real account's shape, which `seed-mod-*` ids don't have. Ids already seeded in a preview don't change, so three more people have such ids: Test Case Reported (`seedcasereportedxxxxxxxx`, a page up with two reports), Test Case Struck (`seedcasestruckxxxxxxxxxx`, one strike) and Test Case Held (`seedcaseheldxxxxxxxxxxxx`, one strike, 7 days and a note). They are written once, with a first record line of their own, so a preview that already has the rest gains them on its next run.

**The rest of `TABLES`.** An open `StaffAsk` (gone for good, for `seed-mod-held`); a second one, for a refund that waits for Money, asked by `seed-staff-help` on Test Case Reported, with the first refund's record line and the ask's own (Unit M; a preview that already has the rest gains them on its next run); `StaffNote` rows; `StaffRecord` lines of each kind; five `AiCall` rows in the last full Chicago week before the seed runs, with one `AiSpotCheck` answered and four waiting; this month's `AiBudget`, only when the table is empty, since the newest limit carries over; the `StaffHowTo` pages and one open `StaffHowToSuggestion`. **No switch is seeded off.** `StaffSwitch` holds one row, `ai_game_check` with `off: false`, the row a switch leaves after it was turned off and on again. Sign-ups, new games and the hide stay on, so no journey on `main`, and none this slice adds, meets a closed door it did not close itself.

**Phone numbers.** The eight people on `main` hold `+13125550101` to `+13125550108`, and `seed.pg.ts` builds each as `` `+1312555010${index + 1}` ``. A ninth person would be right at `…0109`, and a tenth would come out as `+131255501010`, which is too long and is not a made-up number. So the suffix is four digits, zero-padded, `0101` to `0199`: the first eight do not move, the new people take `0109` on in the order of the tables above, and Unit A changes the assertion to build the number the same way.

**The exact assertions Unit A updates in `tests/scripts/seed.pg.ts`**, and no others: the count and the loop of the "eight scrypt sign-ins" test (the eight stay asserted as they are, and the new people in a list of their own); the `MakerPage` list; the `StaffAssignment` list; the `PageReport` list; the unscoped counts of `HelpReport` (`1`) and of open `HelpThread` rows (`5`) at lines 338, 340 and 346 on `main`, which the maker's report and its thread on `seed-mod-game` raise; the fixture expectations that list every game, at lines 115, 228 and 258, which gain `seed-mod-game`; the fixed-id count (`35`) at `tests/scripts/seed.test.ts:90–91`; and the `GameReport` and feed-order lists only if `seed-mod-game` shows in one, named in the PR text; and the "upgrades existing accounts" test, which no longer scrambles the new people's pages, since those are written once. Unit A's proof is the whole `.pg.ts` suite and every journey on `main` green at its merge commit with those the only test edits.

The seed stays repeatable: it never updates or deletes an append-only row, and makes each by a fixed id only when it is missing.

**A later run undoes no staff decision.** A person's role, tick and code app are written only with their new `StaffMember` row. The new people's accounts and pages are written once. The moderation and desk rows are written once, together, in one transaction: a decision often deletes rows, so a missing one is not put back. `seed-mod-game` is left alone once staff take it down or send it back. Two things are renewed, because time alone spends them. When the last full Chicago week has no seeded `Decisions` calls, the run adds that week's five, one of them answered, under ids that hold the week's Monday, so a second run in the same week adds nothing. And the 7-day holds on `seed-mod-held` and Test Case Held start again once they are over, unless someone lifted one or another hold is on.

**A visitor may hold a seeded number.** Before it writes accounts, and after its checks for real people, the seed takes a seeded number off an account whose address ends in `@preview.ruken.invalid`, and off no other.

## 10. Feature architecture, layers, words, rules, and security invariants

```
src/features/record/         new, directly after shell
  record.ts                  server barrel: appendRecord, recordAiCall, tell, recordLines, namesOf, spot checks, budget
  record.browser.ts          browser barrel: types only
  repository.ts              the only file here that reaches Prisma
  ports.ts                   Press, RecordLine, AiCallLine
  lines.ts                   pure: builds each line; refuses personal shapes in detail
src/features/staff/
  staff.ts  staff.browser.ts barrels; one export line per room file, all written in Unit A
  jobs.ts                    pure: may(job, ticks, power, on?), the rooms, the role mapping of 2.5
  totp.ts  seal.ts           pure: the code app and its seal
  refunds.ts                 pure: the rule of section 8
  repository.ts              re-exports store/*.ts and nothing else
  store/<room>.ts            access, team, asks, desk, notes, held: the staff tables, one file per unit
  store/reads.ts             read-only Prisma for the AI and the Desk; no write can be typed in it (6.4)
  rooms/<room>.ts            one service file per room
  ai/                        everything that calls an AI port (6.4)
  *.svelte                   StaffShell, MeCard, Desk, AskAI, AIFinding, Queue, AccountPage, WhyGate, StaffNote, ReasonCard, …
src/lib/server/              + ai-decisions.ts, ai-writer.ts, picture-check.ts, link-check.ts (port, off, fake each);
                             root.ts gains ai.decisions, ai.writer, pictures, links, staff.sealKey and bans.phoneKey
src/features/accounts/       repository.ts gains strikes, holds, banned phones, and the hold in the session read,
                             in computerByHash and behind answerSignIn; computer-keys.ts refuses a held key
src/features/profiles/       + checks.ts; repository.ts gains MediaCheck, PageTakedown and mediaAccess; pageEditor takes checkers
src/features/childsafety/    new, before profiles: the cases, the locked file's move, and the Owner's three answers (5.5)
src/features/membership/     ports.ts gains Refunds; + fake-refunds.ts
src/features/checks/, reviews/, talks/, gethelp/   each decision gains press and appendRecord; reviews and talks gain restore
src/features/gethelp/        reports on a player's message too; studioNotices for /make/inbox
src/features/inbox/          the notice query reads ModerationNotice where studio is false
src/features/actions/        sweepCommands also deletes notices older than 90 days
src/features/pages/          + HeldPage.svelte
src/lib/words/staff/         every staff word
```

### Layers

`LAYERS` gains `src/features/record` between `src/features/shell` and `src/features/accounts`. `BARRELS` gains `"record"`. Unit H3 adds `childsafety` to both, between `checks` and `profiles`. No other entry moves, and `people` stays between `membership` and `games`, as its own rule asserts.

Every import this slice adds, checked against `LAYERS` at `283d89d`:

| From | To | Direction |
|---|---|---|
| any feature | `record` | down |
| `staff` | `accounts`, `membership`, `people`, `games`, `checks`, `profiles`, `reviews`, `talks`, `gethelp`, `inbox`, `studio`, `record` | down |
| `staff/ai/` | `src/lib/`, `staff/ports.ts`, `staff/store/reads.ts` | same feature or down, and nothing else |
| `staff/store/reads.ts` | `src/lib/` and the Prisma client | down |
| `profiles`, `accounts`, `membership`, `checks`, `reviews`, `talks`, `gethelp` | `record`, `src/lib/server` | down |
| `pages` (`HeldPage`) | `src/lib` | down |
| routes and `hooks.server.ts` | `staff` and anything | down |
| `src/lib/server/*-check.ts`, `ai-*.ts` | `src/lib` only | same layer or down |

Nothing imports up. In particular: `accounts` does not import `staff` (the hook hands it the hold as part of its own session read, and the routes hand it the switch); `profiles` does not import `staff` (staff reads the queue from `profiles`); `inbox`, `gethelp` and `actions` do not import `staff` (each reads or sweeps a table, and the writer is `record`, below them all); `src/lib/ui` imports nothing from `src/lib/files` or `src/lib/server`; and the four ports import no feature.

### Words

`src/lib/words/staff/` holds every staff word, complete in shape and in English in Unit A, grouped by room. Members' words go where the member reads them: the notices in `src/lib/words/inbox/`; `Being checked`, `We couldn't use your new picture`, the taken-down Tile and the look-again card in `src/lib/words/profiles/`; the Studio's notices in `src/lib/words/maker/`; `/held` and the two switch lines in `src/lib/words/site/`, which a route picks and hands down (section 7.4). **`src/lib/words/en.ts` gains nothing**, so `/feed`'s first load does not grow.

### Architecture rules (`tests/architecture.test.ts` and, for the staff rules, `tests/staff-rules.test.ts`)

Added in Unit A unless a unit is named, each shown to fail when broken by a mutation quoted in the PR text:

1. `LAYERS` and `BARRELS` include `record`, directly after `shell`; `record` imports `src/lib/` only.
2. **Prisma in `staff`.** The Prisma rule also allows `src/features/staff/store/*.ts`. Those files are imported only by `src/features/staff/repository.ts`, which re-exports them and holds no code of its own. This is what lets parallel units own different files. One of them, `store/reads.ts`, may also be imported by files under `src/features/staff/ai/` (rule 6). Another, `store/access.ts`, may also be imported by `rooms/sign-in.ts`, which every request asks, so the Worker doesn't load all of staff as it starts.
3. **Only `src/features/record/repository.ts` names `StaffRecord`, `staffRecord`, `AiCall` or `aiCall`**, in Prisma or raw SQL, and it calls only `create` and reads on them.
4. **The repository classification** gains `record` ("Staff-only lines") and `staff` ("Staff views are unfiltered, as section 2.2 of Slice 7 rules") as reasoned exceptions.
5. **The press manifest** (section 3.2): every mutating handler under `src/routes/api/staff/` and every form action under `src/routes/staff/` has a row in one of `tests/features/staff/presses/<unit>.ts`, and every row a handler. Staged like Slice 7's `NOT_YET`: Unit A lists the four handlers on `main` under `NOT_YET`; Unit D removes them; Unit M asserts the list is empty and deletes it.
6. **The AI's folder and its one read** (section 6.4). Files under `src/features/staff/ai/` import only `src/lib/`, `../ports.ts` and `../store/reads.ts`. `store/reads.ts` imports only `src/lib/` and the Prisma client, and a static check of its text, the same kind `src/features/inbox/repository.ts` has, fails it on any write: `create`, `update`, `upsert`, `delete`, their `Many` forms, `$executeRaw`, `$transaction`, raw SQL that is not one `SELECT`, and the names `phoneNumber`, `email`, `paperEmail`, `adultOn` and `ipAddress`. Unit A lands the empty file and the rule; the mutations quoted are a `prisma().talk.update` in `store/reads.ts` and an import of `../repository.ts` from `ai/`.
7. **The fakes.** `fake` adapters of the four ports and `fake-refunds` are imported only by `src/lib/server/root.ts` and `src/features/membership/` respectively, and are handed out only on the non-production branch.
8. **Binding names.** The names a vendor secret will take are added to the `BINDING` pattern now, so no file but `root.ts` can ever name one.
9. **The feed.** The feed's browser barrel walk and `/feed`'s static-import walk may not reach `src/features/record/`, `src/features/staff/` or `src/lib/words/staff/`.
10. **Every `/staff` page checks a power.** Each `+page.server.ts` and `+server.ts` under `src/routes/staff/` and `src/routes/api/staff/`, other than sign-in, calls `staffLoad` or `staffPress` with a power that `jobs.ts` knows (Unit C).
11. **The legal dates.** `src/features/pages/changed.ts` and `src/features/pages/legal/signed.ts` are in no Slice 8 diff; Unit M's PR text shows it.

The existing strict-Origin rule covers every new handler with no entry in its `older` or `existing` lists, and the `[slug]` and `[handle]` guard rule covers `api/staff/reports/page/[handle]` with no exemption. Both read the handler's own statements, so both guards are written inline in each `+server.ts` and never inside `staffPress` (section 7.8).

### Security and privacy invariants

1. **No staff power without a code.** Every `/staff` and `/api/staff` address but sign-in needs `locals.staff`. A member session with a staff role and no staff session opens nothing.
2. **The server decides.** `may` runs on every read and press. A refused press is a `404` with no body, the same as a missing address.
3. **Every press has a line, in its transaction.** Nothing changes or deletes a line.
4. **The AI writes nothing**, except the hide of 6.3, done by the caller through the post's own repository, and never on a post nobody reported, and the send-back of 6.3.1, done by the caller through the checks' own service.
5. **The AI may hold, never release.** No code path lets an AI verdict show a picture, put a post back, let a game in, lift a hold or answer an ask.
6. **Personal details are behind a why.** A phone number or sign-in place reaches a staff screen only after a reason is recorded. No list, queue, search result or error body holds one.
7. **Reporters are named to nobody**: not to staff screens, not to the reported person, not in the record, not in a notice.
8. **Nobody answers their own ask**, and nobody decides an appeal of their own call, unless solo, and then the line says so.
9. **One Owner, and Leads are the Owner's.** The index allows one Owner; no press ends the Owner's job or changes it; a Lead can touch nothing of the Owner's or of another Lead's; and nobody's press lands on their own account.
10. **A secret is never readable.** The code app's secret is sealed and is shown once, at set-up. A staff session's token is kept as a hash. A banned phone is kept as a keyed hash.
11. **Checked before anyone sees.** No response to anyone but its owner and a staff session holds a picture, banner or link whose `MediaCheck` is not `shown`, and no response that carries one can be kept by a shared cache.
12. **A held account is a stranger, through every door.** It reads nothing as itself and writes nothing: not with its session, not with a computer key on `/api/v1/`, and not by linking a new computer. It can ask once to be looked at again, about its hold and nothing else.
13. **Limits before the transaction**; `private, no-store` on every staff answer; strict Origin on every mutation; `x-robots-tag: noindex` on every staff page.
14. **Nothing leaves.** No request goes to any vendor from any environment in this slice. A test builds `root` for production with no vendor secret and asserts each port's name is `off` or `local`.
15. **A locked file is served to nobody but the Owner, in its case**, and no code path deletes the case or the only copy (section 5.5).

### State attributes (`data-state`)

| Where | Attribute and values |
|---|---|
| Staff sign-in | section 2.1 |
| Every room | `data-staff-room="<room>"` and `data-state` `loading`, `ready`, `empty`, `failed`, `nogo` |
| `Queue` | `loading`, `ready`, `empty`, `failed`, `more`, `more-failed`; `data-view` `yours`, `everything` |
| `CaseScreen` and each `Your call` | `rest`, `asking`, `saving`, `failed`, `done`; `data-ai` `none`, `sure`, `fairly`, `unsure`, `off` |
| `WhyGate` | `closed`, `asking`, `open`, `failed` |
| `SecondYes` | `asked`, `approved`, `refused`, `taken-back`, `alone` |
| `AskAI` | `rest`, `asking`, `answered`, `none`, `no-role`, `off` |
| A switch | `on`, `off-asking`, `busy`, `off`, `on-asking` (one press with `Sure?`), `on-asked` (`sign_ups`, waiting for the second yes), `locked` |
| A member's picture, banner or link | `data-check` `none`, `checking`, `held`, `refused` |
| A held picture on a staff card | `data-blur` `on`, `off` |
| `/held` | `ready`, `asking`, `asked`, `failed` |

Playwright waits on these within the shared budget; no sleeps and no clock waits.

### Keys, the pad, layouts and engines

Every staff screen works with the keyboard alone and with a gamepad (`REVIEW.md`): the room list, each queue row and its pick box, every `Your call` button, each card and the code boxes are reachable by Tab and by the D-pad or left stick; the triggers move along the room list; B closes a card and returns focus to what opened it. `HintRow` shows on each card.

Every new screen and state is checked at tablet portrait 820x1180, phone portrait 360x640, phone landscape 844x390 and desktop landscape 1440x900, in Chromium and macOS WebKit, in that order of design. The room list is reachable at every one. Nothing sticks out of its card: a long name in a queue row, a long reason in a notice and the six code boxes at 360 are named cases. The follow-ups "Replace the `:global(.staff .card:has(...) .body)` scrolling rule with a `Card.svelte` prop" and "Quiet buttons inside `<div inert><Tile>`" (`plan.md`, PR 155) are fixed in Unit C, which is the unit that rebuilds those screens' frame.

## 11. Acceptance criteria

1. A signed-out visitor, a member and a maker get `404` at every `/staff` address but `/staff/sign-in`, and that page answers a non-staff account as it answers a wrong password.
2. A staff account with no code app sets one up from the picture or the typed key; the next sign-in asks for six numbers; a used code is refused; the fifth wrong code in 15 minutes locks staff sign-in for 15 minutes, and a right one doesn't open it until then.
3. A staff session ends after 30 minutes idle and after 12 hours, and at once on sign-out, reset, pause and leaving staff.
4. Each job sees its rooms and no other; a press the job may not make is `404` and writes no line. A Lead cannot make, change, pause, reset or take off a Lead, and nobody's press on their own account goes through.
5. Every row of the press manifest writes exactly one line in the transaction of its press; `UPDATE` and `DELETE` on a line raise.
6. The Record shows every line to the Owner, a Lead and Read only, and to anyone else only their own.
7. A reported page can be left up or taken down; each reporter gets one inbox row; the page's owner cannot put a taken-down page back and can ask once to be looked at again.
8. The second strike makes a 7-day hold; a held member lands on `/held` whatever they open, and their computer key gets `401` on every `/api/v1` call; lifting the hold, which a Lead or the Owner does, lets the session and the key in on the next request.
9. Gone for good needs a second person, or the Owner's `Sure?` while solo with `done alone`; the phone cannot sign up again.
10. A look again goes to someone who did not make the call; a second ask on the same decision is refused.
11. A new picture the check is not sure of shows `Being checked` to its owner and the old picture to everyone else until a person lets it in, and is served `private, no-store` until then; one the check passes is up in the same request, as today; a refused one is deleted and the owner is told.
12. A link the local rules refuse is on nobody's page but the owner's and `/out/[link]` is `404` for it.
13. With the `fake`, a clearly bad reported review is hidden and waits in Held; `Put it back` shows it again; with `off` nothing is ever hidden.
14. Built for production with no vendor secret, every port's adapter is `off` or `local`, and a test that fails on any outgoing request passes through the whole staff suite.
15. A first-week Checker's call takes effect and waits to be looked over; a practice call changes nothing.
16. A refund through the `fake` goes through alone once, and the second for the same member becomes an ask for Money.
17. Every screen passes axe, keys alone and a gamepad on the four layouts in both engines; `/feed`'s first load stays under 153,600 B.
18. All seven migrations apply to a copy of today's schema with every existing row unchanged; each rollback refuses with rows.
19. `signed.test.ts` is green and `changed.ts` and `signed.ts` are in no diff.

## 12. Plan: ordered PR-sized units

Each unit is one PR, reviewed by Neon, and by Opus too when it changes a screen. A unit over about 1,000 changed lines is split before review along the line its row names; the parts merge one after the other in the unit's place.

**Three lanes run side by side after Unit C** (owner, 2026-12-12 13:19 and 14:01 UTC). Three things make parallel PRs collide, and Unit A removes each:

- `docs/superpowers/features.md` is changed by every unit that writes a journey. Unit A adds `## Staff (slice 8)` with one sub-heading per unit.
- `scripts/seed-preview.ts` and `tests/scripts/seed.pg.ts` are written whole in Unit A.
- The staff barrels, `repository.ts`, `src/lib/words/staff/` and the press manifest are written whole in Unit A: one export line per room file, one empty `store/` and `rooms/` file per unit, every word, and one `presses/<unit>.ts` per unit with every row marked `NOT_BUILT` until its unit lands. A later unit fills its own files and flips rows in its own manifest file only.
- `tell`, the one function that writes a notice, is in `record` and whole in Unit A. Units H, E, F and I all tell people things, and none waits for another to build the writer.

```mermaid
flowchart TD
  A[A Foundations: migrations, seed, record, ports, layers, words, rules, purge] --> B[B The door: code app, staff session, hook]
  B --> C[C The shell, jobs and powers]
  C --> D[D The record on every press, and the Record room]
  C --> G[G Look up, the account page, WhyGate, notes]
  C --> H[H Pictures, banners and links checked, and Held]
  D --> E[E Reports on pages and people, notices in the inbox]
  H --> E
  G --> F[F Strikes, holds, bans, look again]
  E --> F
  D --> I[I The staff AI: findings, sorting, the hide, spot checks]
  H --> I
  E --> I
  F --> L[L The refund rule and port]
  D --> K[K The team: Staff room, first week, practice, How we do it]
  F --> J[J The Desk, Owner room, Set up]
  I --> J
  K --> J
  J --> M[M Close: Privacy, Cookies, seed, feature map]
  L --> M
```

Lanes after C: **1** is D → K; **2** is H → E → I; **3** is G → F → L. E waits for D (the press argument and the manifest) and H (`profiles`). F waits for G (the account page) and E (the inbox reads). **I waits for D, H and E**: it changes `reviews` and `talks` after D, adds held posts to H's queue, and puts `AIFinding` and sorting on the reports queue and on `/staff/reports/page/[handle]`, both of which E builds. H needs nothing of E's: it tells people through `tell`, which is A's, and E adds the inbox reads and the notice journeys after. J comes when F, I and K have merged, since the Desk counts what they make. At most three PRs are open at once. A builder may prepare a unit on a local branch before its arrows are met and opens the PR when they are.

| Unit | What | Merges after | Split line if large | Proof |
|---|---|---|---|---|
| **A** | Foundations, no behaviour change for anyone: the four migrations, `staff.prisma`, the relation fields, four rollback files, `slice8-migrations.pg.ts` with the statement reader of 9.2 step 8; the whole seed of 9.4 on its own accounts, with `TABLES` holding only what the seed fills, `keys`, the padded phone numbers, the exact assertions 9.4 names and the append-only list; the purge and its test, deleting objects for `photo` and `banner` rows only; `src/features/record/` complete, **`tell` included**; the four ports with `off` (or `local`) and `fake` in `src/lib/server/`, and `root.ts` handing them out with `staff.sealKey` and `bans.phoneKey`; `Refunds` in `membership/ports.ts`; the staff barrels, `repository.ts`, and empty `store/`, `rooms/` and `ai/` files, **`store/reads.ts` among them with rule 6**; `src/lib/words/staff/` complete; `LAYERS`, `BARRELS`, rules 1 to 9 and 11; the press manifest, one file per unit, with `NOT_YET` and `NOT_BUILT`; the consent rule and its cases in `it.each`; `held` reserved; the `features.md` headings | Slice 7 merged | migrations, rollback and purge / seed / record, ports and root / layers, words, rules and manifest | the `.pg.ts` tests; every `.pg.ts` and journey on `main` green with only the test edits 9.4 names; architecture test with its mutations; consent test; words tests; the production-root test of invariant 14 |
| **B** | The door: `totp.ts`, `seal.ts`, `store/access.ts`, which also exports `resetCodeApp` and `endStaffSessions` for Unit K; `/staff/sign-in` with every state of 2.1; the used step refused in one `UPDATE`; `rk_staff` with `secure` from `cookiePolicy` and its name as a literal; `locals.staff` in `hooks.server.ts` and `app.d.ts`, with the gate on `/staff` and `/api/staff`; `StaffMember` made at set-up (2.5); `POST /jobs/staff-code-reset`; the Cookies entry (dates not moved); the journeys' sign-in helper | A | code app and seal / session and hook | RFC 6238 vectors; seal round trip and a moved row refused; route tests of every state and lock; two requests with one code at once, one wins; `privacy-cookies.test.ts` and `signed.test.ts` green; every existing staff journey green through the helper, in WebKit on `http://localhost` too |
| **C** | The shell and powers: `jobs.ts` complete; `staffLoad` and `staffPress` taking a power; `StaffShell`, `MeCard`, the room list from the library's `RoomList`; `src/routes/staff/+layout`; the existing games and reports screens moved under the shell and behind their powers; `/staff` redirecting to the Desk's address, which shows a plain list of rooms until J; rule 10; the two PR 155 follow-ups | B | powers / shell | unit test of the whole table of 2.4; a route test per job per address; stories of the shell at four layouts; axe, keys and pad |
| **D** | The record on every press that exists: `press` and `appendRecord` in `checks`, `reviews`, `talks` and `gethelp`; the four manifest rows off `NOT_YET`; `presses.pg.ts`; `/staff/record` with its chips, search, the visibility rule and `Save as a file` | C | the writes / the room | `presses.pg.ts`; a refused press writes nothing; a failed append rolls the press back; the visibility rule on the response; journey |
| **E** | Reports on pages and people: `/staff/reports/page/[handle]` and its API, with both guards inline (7.8); `PageTakedown` in `profiles`, `putBack` refusing, the owner's Tile; the reports queue with Yours, Everything and many at once; **the readers of notices**: `inbox/repository.ts` for `studio = false`, `studioNotices`, `forMaker` and `studioInboxCount` in `gethelp/repository.ts` with the Studio inbox component for `studio = true`, every kind's row and words, and the 90-day delete in `sweepCommands()` (`actions/repository.ts`); a maker's report of a player's message: `report`, `pending`, `reported`, `caseForStaff` and `decide` in `gethelp/repository.ts` taking both directions, the staff case and queue row labelled, `POST /api/make/[game]/help/[thread=id]/messages/[message=id]/report`, its `/api/v1` twin, `message` checked in `api.server.ts`, `ruken inbox report`, `report_message` and the `help-report` parity row | D, H | page case and takedown / notice readers and sweep / the maker's report | `.pg.ts`: one notice per active reporter, none for the owner, no id of thing or person; a `studio` notice in `/make/inbox` and its count and not in the member's inbox, and the other way round; a notice gone after 90 days; a maker's report listed, opened and decided, with the maker told in Studio and no `help_answer` outcome written; a player still cannot report a player, nor a maker a message on another's game; a malformed `message` is `404` before any key is read; byte-equality of a taken-down page and a missing one for a visitor; `inbox/parity.pg.ts` cases; the parity test; journeys |
| **F** | Standing: strikes, holds and banned phones in `accounts/repository.ts`; the active hold read in the session read, in `computerByHash` and behind `answerSignIn`, with `readKey` in `computer-keys.ts` refusing a held key; the ban's one transaction taking `lockComputers(tx, userId)` and deleting `Session`, `ComputerKey` and `ComputerSignIn`; every standing write locking the account's `User` row and refusing an account on staff or with any `StaffAssignment`; `locals.held` and the redirect in the hook; `/held` and `HeldPage`; `store/asks.ts` and the second yes; `Appeal` with `POST /api/appeals` taking `locals.held` for that hold only, the Studio form action, `POST /api/v1/games/[game]/appeal`, `ruken look-again`, `ask_look_again` and the parity row; the look-again queue; the account page's `Your call` with `.own`; lifting for a Lead and the Owner; `/staff/safety`. Once a refused picture or link can be asked about, `held.keepLine` in the staff words gets back its second sentence, `They can ask us once to look again.` (H2 left it out, as it was not true yet) | G, E | strikes and holds / the second yes and bans / look again | `.pg.ts`: the step worked out from unfaded strikes with a fake clock; a held session reads as signed out everywhere; **a held account's computer key gets `401` on a read and on a mutation under `/api/v1/`, works again after a lift, and is gone after a ban**; a held account cannot link a computer; sign-up refused for a banned number; the asker and the first caller refused; a held member's appeal of anything but their hold is `404`; a Checker's lift, and anyone's press on their own account, is `404`; a hold on an active, a paused and a not-yet-set-up staff account each refused; a hold and an add to staff at once, one commits; a ban racing `exchangeComputerKey` leaves no key; a held account with a planted staff cookie gets `locals.staff = null`; the parity test and a CLI contract test; journeys |
| **G** | Look up and the account page: `/staff/find`; `/staff/accounts/[id=id]`; the WhyGate and its details call; `store/notes.ts` and StaffNote | C | look up / account page | route test that no personal detail is in the first response; a look writes its line; a whole phone number matches and a part does not; journey; stories |
| **H** | Checks before anyone sees: `profiles/checks.ts`; `MediaCheck` on the photo, banner and link paths; the check asked inside the upload request, with `fine` swapping the key there and anything else holding it; `pageEditor` taking `checkers`, with every caller and `tests/api/v1-cli.pg.ts`'s stub `root` handing them in; `photoCheck`, `bannerCheck` and each link's `check` on the page calls, and `Photo: being checked` in the CLI and MCP; the owner's `Being checked` and `We couldn't use your new picture`; `mediaAccess` and the media route answering a held key `private, no-store` with `vary: Cookie` to its owner and a staff session and `404` to anyone else; `/out/[link]`; `store/held.ts` and `/staff/held` for pictures and links, blurred until tapped, with `Let it show` and `Keep it out`, each telling the owner through `tell` | C | upload and page / link / queue | `.pg.ts` per arrow of 5.1; `fine` leaves the new key on the page before the upload answers; the old picture still served to a visitor while the new is held; a held key is `404` to a stranger and `private, no-store` to its owner; the object deleted on refuse; two uploads at once leave one pending and none orphaned; `page-editor.pw.ts`, `people/editor.pw.ts` and `v1-cli.pg.ts` green with no assertion changed; a CLI test of `Photo: being checked` with the `off` adapter; `ruken-v1-golden.test.ts` green and its file not in the diff; a refuse writes its notice row (the inbox shows it from Unit E); journey; stories |
| **H3** | Child safety: `childsafety/`, its migration and rollback, `Lock it: it could harm a child` on the held card, the case room (section 5.5) | H | server / screens | every other press, the purge and the hourly job against a lock, one after the other and at once; every viewer at the old key, the new key and the room; a move that fails at each step |
| **I** | The staff AI: `ai/` complete and `store/reads.ts` filled; `AIFinding` on the game, report, reported-page and held cases; queues sorted by the finding; `POST /jobs/staff-ai` and its line in `cloudflare/worker.ts`; the hide of 6.3 with `HeldPost` and its `post_hidden` notice, and `restore` in `reviews` and `talks`; held posts in `/staff/held`; `/staff/ai` with the limit and spot checks | D, H, E | findings and sorting / the hide and restore / Our AI | unit tests of each clause of 6.3 separately; `off` never hides; `restore` refused without an open `HeldPost`; the ask-shape test of 6.4; rule 6 under both its mutations; journey with the `fake` |
| **J** | The Desk, the Owner room and Set up: `store/desk.ts`; Waiting now; the Ask box; away mode; who does what; the services list; the four switches of 7.4, with a second yes to turn `sign_ups` back on and one press for the rest; the four routes that pass a switch and its words down (`api/accounts/getting-in`, `api/make/[game]/send`, `api/v1/games/[game]/send`, `api/v1/games/[game]/new-version`); Up now | F, I, K | Desk and Ask / Owner room / Set up | route tests of `.asknorole` before any call; `.pg.ts` on its own database: `sign_ups` off changes the sign-up answer to the drawn line, on needs a second person; `new_games` off refuses a send and a new version alike, through the browser route, both `/api/v1` routes, `npx ruken update` and `send_new_version`, and comes back with one press; `accounts` and `studio` still import no site words; journeys that turn off only `ai_game_check`; stories |
| **K** | The team: `store/team.ts`; `/staff/people` and one person; jobs written with their roles (2.5); ticks; reset, pause and take off through the helpers Unit B exports; Leads made and managed by the Owner alone; nobody acting on themselves; add, let back in and put back locking the account's `User` row and refusing an active `AccountHold`; `/staff/first-week`, `/staff/practice` and look-over; `/staff/how` with suggestions | D | Staff room / first week and practice / How we do it | `.pg.ts`: job and roles in one transaction; nobody can touch the Owner; a Lead's press on a Lead, and to make one, is `404`; a press on oneself is `404`; a suspended and a banned account each refused at add, let back in and put back; a second Owner refused; a reset ends that person's staff sessions; a first-week call is real and listed to look over; a practice call writes only its own table; journeys |
| **L** | The refund rule: `refunds.ts`; `fake-refunds.ts`; the account page's four refund states; the `StaffAsk` for Money | F | — | unit tests of the rule; the same key refunds once; production's adapter is `off`; journey with the `fake` |
| **M** | Close: the Privacy lines, with `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED` and `OWNER_READ` left as they are and Slice 8's lines added to the Gate 6 hand-back; `signed.test.ts` untouched and green; the manifest's `NOT_YET` and `NOT_BUILT` asserted empty and removed; the last seed pass; `features.md` complete; `plan.md` ticks for lines 155–159, the queue row, the topic 11 rows and the follow-ups this slice closed; `map/staff.md` brought in line with what was built; the notes for `rollback.md`'s next holder; asking to delete an account (`beginDeletion` holds the account, then the posts) and hiding a post (it holds the post, then tells its writer) take their locks in one order, with a test that has them meet; a last run of the whole matrix | all | — | section 13 in full |

### File ownership (one owner at a time)

A file in this table is changed by one open PR at a time. The table says which units may change it, in order. A unit changes no file of this table that its row does not give it; one that finds it needs to hands the change to the unit that holds the file, or takes it in its own turn and says so first in the review.

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice8-migrations.pg.ts` | A |
| `scripts/seed-preview.ts`, `tests/scripts/seed.pg.ts`, `seed.test.ts` | A, M |
| `tests/architecture.test.ts` | A; C (rule 10) |
| `tests/staff-rules.test.ts` | A; D (shrinks `NOT_YET`); M (removes it) |
| `tests/features/staff/presses.ts` (joins the files below) | A |
| `tests/features/staff/presses/<unit>.ts` | A writes each with its rows `NOT_BUILT`; then only the unit it is named for |
| `src/features/record/` (`tell` included) | A; I (spot checks, budget reads, and its reads over `AiCall`) |
| `src/lib/server/root.ts`, `ai-decisions.ts`, `ai-writer.ts`, `picture-check.ts`, `link-check.ts` | A |
| `src/features/staff/staff.ts`, `staff.browser.ts`, `repository.ts`, `ports.ts` | A |
| `src/features/staff/jobs.ts`, `StaffShell.svelte`, `MeCard.svelte`, `src/routes/staff/+layout.*`, the eight components on `main` | C; then E changes the help case and queue row for a player's message, and I adds `AIFinding` |
| `src/features/staff/totp.ts`, `seal.ts`, `store/access.ts`, `src/routes/staff/sign-in/`, `src/routes/jobs/staff-code-reset/` | B. Unit K calls `resetCodeApp` and `endStaffSessions` through `repository.ts` and does not change `store/access.ts` |
| `src/hooks.server.ts`, `src/app.d.ts` | B, F |
| `src/features/staff/store/<room>.ts`, `rooms/<room>.ts`, and each room's routes and components | the one unit that builds that room |
| `src/features/staff/ai/`, `src/routes/jobs/staff-ai/`, `cloudflare/worker.ts` | I |
| `src/features/staff/store/reads.ts` | A (empty, with rule 6); I; then J (the Desk's counts) |
| `src/features/checks/`, `src/features/gethelp/` | D; E (`gethelp`: both directions of a report, and the Studio's notices) |
| `src/features/actions/repository.ts` (`sweepCommands`) | E |
| `src/features/reviews/`, `src/features/talks/` | D, I |
| `src/features/profiles/` (`editor.ts` and `pageEditor`'s callers included) | H, E |
| `src/routes/api/v1/page/`, `tests/api/v1-cli.pg.ts` | H; then E and F add their own CLI cases to the test |
| `src/routes/media/[...key]/`, `src/routes/out/[link]/` | H |
| `src/features/inbox/`, `src/lib/words/inbox/`, `src/lib/words/maker/` | E |
| `src/features/accounts/repository.ts` | A (purge), F |
| `src/features/accounts/computer-keys.ts` | F |
| `src/features/accounts/deletion.ts` | A |
| `src/features/membership/ports.ts` | A |
| `src/features/membership/fake-refunds.ts`, `src/features/staff/refunds.ts` | L |
| `src/features/staff/AccountPage.svelte`, `src/routes/staff/accounts/` | G, F, L |
| `src/features/pages/HeldPage.svelte`, `src/routes/held/` | F |
| `src/features/shell/consent-routes.ts` and its test | A |
| `src/lib/words/staff/` | A; later units change a word only with the review saying so |
| `src/lib/words/profiles/` | H, E |
| `src/lib/words/site/` | F, J |
| `src/lib/words/en.ts`, `shape.ts` | nobody in this slice |
| `packages/ruken/`, `src/routes/api/v1/` (`api.server.ts` included) | H (the page calls and their words), E (`inbox report`, `message`), then F (`look-again`) |
| `src/routes/api/accounts/getting-in/+server.ts`, `src/routes/api/make/[game]/send/+server.ts`, `src/routes/api/v1/games/[game]/send/+server.ts`, `src/routes/api/v1/games/[game]/new-version/+server.ts` | J |
| `src/features/studio/`, `src/routes/make/`, `src/routes/api/make/` (but `[game]/send`, which is J's, and `page/banner`, which is H's with the rest of the picture paths) | E (the maker's report, the Studio's notices), then F (look again) |
| `docs/superpowers/features.md` | each unit, under its own sub-heading |
| `src/features/pages/legal/`, `src/lib/words/legal/` | B, M |
| `src/features/pages/changed.ts`, `src/features/pages/legal/signed.ts` | nobody in this slice |
| `plan.md`, `map/staff.md` | M |

The places that more than one lane touches each have a fixed order: `profiles/` is H then E; `reviews/` and `talks/` are D then I; `packages/ruken/`, `src/routes/api/v1/` and `tests/api/v1-cli.pg.ts` are H, E, then F; `studio/`, `src/routes/make/` and `src/routes/api/make/` are E then F; `AccountPage.svelte` is G, F, then L; `store/reads.ts` is I then J. A unit whose turn has not come rebases on the one before.

### Review focus

**Neon (code), every unit:** `may` on every read and press; the line in the press's transaction; the strict Origin guard inline and first in each handler, never only inside `staffPress`; limits before the transaction; `private, no-store`; no Prisma outside `repository.ts` and `staff/store/`; layer direction; no word outside a words module; no personal detail and no reporter in any response, line or log; tests that fail for the right reason.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A | every statement in the four migrations is a create on its own table behind `lock_timeout`; no `ALTER TYPE`; each trigger refusing `UPDATE`, `DELETE` and `TRUNCATE`; the statement reader holding a dollar-quoted body as one statement; each rollback refusing with rows and with no `CASCADE`; purge order against `RESTRICT`, and no object delete for a `link` row; the seed touching nothing of the people on `main`, seeding every table in `TABLES` and no switch off; `record` importing only `src/lib`; `store/reads.ts` failing on a write; production's `root` handing out `off` and `local` only; each new rule failing under its mutation | — |
| B | the constant-time compare; one step either side and no more; the used step refused by one `UPDATE`, under two requests at once; the seal's additional data; the token kept only as a hash; the cookie's `secure` from `cookiePolicy` and its name a literal; the non-staff answer byte-equal to a wrong password's; the gate covering every `/staff` and `/api/staff` id; the legal dates untouched | sign-in against `#login` and each of its six states at four layouts; the code boxes at 360; `.lostp` without the back-up code button |
| C | the table of 2.4 cell by cell; `404` and not `403` for a job without the power; a room never only hidden; rule 10 under its mutation | the shell and the room list against `.kside` and `.kmenu`; the Rooms button on a phone and a tablet |
| D | a line cannot commit without its press nor the press without its line; nothing personal in `detail`; the visibility rule in the query, not the page; the CSV holding only what the screen holds | the Record against `#record` and its filters; an empty record |
| E | no reporter and no reported id in a notice; `studio` set only from the table of 4.4, and each inbox reading only its own; the taken-down page byte-equal to a missing one for a visitor; `putBack` refused; many at once writing a line each; `report()` letting a maker report only a player's message on their own game; no `help_answer` outcome for a player's message; `message` checked before a key is read; both guards inline on the page handler | the page case against `#report1.page`; the owner's Tile; the inbox rows in both inboxes |
| F | the step from unfaded, unlifted strikes with the clock passed in; a held account refused at all three doors, the computer key above all; the ban deleting sessions, keys and waiting sign-ins in its one transaction; the banned hash under its own key; the asker and the first caller refused in SQL as well as in code; one appeal per decision; a held member's appeal bound to their hold; lift refused for a Checker; self-action refused | `/held` reading as complete and calm; the suspend and lift cards against `#acct.suspq`, `#liftq` and `#banned`; `.own` |
| G | personal details absent from the first response; the why recorded before the details are read; a part of a phone number matching nothing | the account page against `#acct`; the WhyGate against `.whyq`, `.whypick`, `.seen` |
| H | `fine` swapping in the upload request and nothing else swapping there; the old key served until `shown`; a held object `404` to a stranger and never `public` or cacheable; the swap under the row lock; the object deleted after the swap or on refuse; a check that throws is `unsure` and the upload still succeeds; no field or word of an existing page call changed | `Being checked` and `We couldn't use your new picture` against `profile.html`; the Held cards against `#holdp`, blurred first, with `Let it show` |
| I | each clause of 6.3 on its own; `off` never hides; the AI's folder importing nothing that writes; members' words passed as data; `restore` only with an open `HeldPost`; the job's 50-an-hour cap | `AIFinding` on each case; Our AI against `#ourai` |
| J | `.asknorole` decided before any call; a switch and its words reaching `accounts` and `studio` as data; `new_games` closing all three send routes, the new version included; with no site words imported there; only `sign_ups` needing a second person to come back on; no journey closing sign-ups for the others; no vendor billing call | the Desk against `#desk` and `.solo`; the Owner room against `#owner`; the switches against `#switches` and `#offq` |
| K | job and roles in one transaction; the Owner untouchable; a Lead untouchable by a Lead, and made by the Owner only; nobody acting on themselves; the one-Owner index; a practice call writing one table | the Staff room against `#people`, `#addp` and `#person1` with `.islead`; the first week against `#onboard` and `#practice` |
| L | the rule's three clauses; the key refunding once; `off` in production; the fake unreachable there | the four refund states against `#acct` |
| M | `changed.ts` and `signed.ts` not in the diff; both manifest lists gone; the owed lines in the hand-back; every journey on a line; the plan ticks matching what merged | the long reads with their new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `totp.ts` against RFC 6238's vectors; `seal.ts`; `jobs.ts` for every cell of 2.4; `lines.ts` refusing personal shapes; the strike step; the state rule of 5.1; `LinkChecker` `local` rule by rule; each clause of 6.3; `refunds.ts`; the ask-shape test of 6.4; words shapes complete | pure logic |
| Route tests | every new handler: Origin, staff session, power, shape, body size, replay, limit, status codes, `private, no-store`, and that no body holds a personal detail or a reporter | the contract of section 7.8 and the addresses of 1.1 |
| Postgres (`.pg.ts`), the record | `presses.pg.ts` for every manifest row; the triggers; the visibility rule | invariant 3 |
| Postgres, privacy | notices per reporter and per inbox; the taken-down page; held media per viewer and its cache headers; a held account on every read, and its computer key on `/api/v1/`; the new `inbox/parity.pg.ts` cases; the purge | who sees what |
| Postgres, concurrency | two answers to one ask at once (one wins); two uploads at once (one pending, none orphaned); a hide racing a staff take-down (one outcome, one line each); two job changes at once; two set-ups at once | writes under load |
| Migration and rollback | `slice8-migrations.pg.ts`, steps 1 to 9 | additive only; append-only; refuses with rows; lock timeout |
| Architecture | `tests/architecture.test.ts` and `tests/staff-rules.test.ts` with section 10's rules, each with its mutation | layers, the record's one home, the AI's folder, the fakes, the feed |
| No spend | the production-root test; a `fetch` stub that fails the suite on any request to a host that is not the app's own | invariant 14 |
| Parity | `tests/packages/ruken-parity.test.ts`, `ruken-pack.test.ts`, `ruken-v1-golden.test.ts` | look again and a maker's report in the browser, the CLI and MCP; V1's words unchanged |
| Consent and site | the consent test; `tests/routes/privacy-cookies.test.ts`; `tests/features/pages/signed.test.ts` (unchanged); `tests/journeys/legal.pw.ts`; the no-raw-words and layout-words tests; `robots.txt` and `sitemap.xml` (no staff address) | the frame |
| Stories (Storybook) | each new component in each `data-state`, for each job that sees it differently, on the four layouts, Chromium and WebKit | the look, for Opus |
| Journeys (Playwright) | the titles below, on 360x640, 820x1180, 844x390 and 1440x900, in Chromium and macOS WebKit, no retry | the whole path |
| Accessibility | axe on every new page, card and state, on all four layouts in both engines; a keys-only and a gamepad-only pass of sign-in, a report case, the Held queue and a switch | WCAG 2.2 AA |
| Budget | `tests/journeys/site/feed-budget.pw.ts` and `frame.pw.ts`, numbers printed by E, H and M | `/feed` under 153,600 B |

### Journeys for `docs/superpowers/features.md`

Under `## Staff (slice 8)`:

- the door: `tests/journeys/staff/sign-in.pw.ts` › `staff addresses answer 404 without a staff session`, `a new staff member sets up a code app`, `six numbers open the Desk`, `wrong numbers say so and too many lock`, `a lost phone asks a Lead`
- jobs: `tests/journeys/staff/rooms.pw.ts` › `each job sees only its rooms`, `the room list opens on a phone`
- the record: `tests/journeys/staff/record.pw.ts` › `every press shows in the Record`, `a Checker sees only their own lines`, `the Record saves as a file`
- reports on pages: `tests/journeys/staff/page-reports.pw.ts` › `a reported page is taken down and the reporter hears`, `a page left up tells the reporter`, `many reports are decided at once`
- a page taken down: `tests/journeys/staff/page-down.pw.ts` › `the owner sees why and asks once to be looked at again`
- a maker's report: `tests/journeys/studio/help-report.pw.ts` › `a maker reports a player's message`, `the maker hears in the Studio inbox`
- strikes and holds: `tests/journeys/staff/standing.pw.ts` › `a second strike pauses the account`, `a paused member sees only the paused page`, `a hold is lifted`
- gone for good: `tests/journeys/staff/ban.pw.ts` › `gone for good waits for a second person`. The journeys share one staff team, so nobody there is ever alone: `tests/stories/bans.pw.ts` › `the owner alone confirms it while solo`
- look again: `tests/journeys/staff/look-again.pw.ts` › `a different person looks again`, `a maker asks once about a sent-back game`
- look up: `tests/journeys/staff/look-up.pw.ts` › `look up finds a member and opens their account`, `personal details wait for a why`, `a staff note is kept`
- checks: `tests/journeys/staff/held.pw.ts` › `a new picture is checked before anyone else sees it`, `a held picture is blurred until tapped`, `a refused picture tells its owner`, `a held link is let in`
- child safety: `tests/journeys/staff/child-safety.pw.ts` › `a picture that could harm a child is locked, reported and kept`, `a picture on someone's page is locked from their account`, `a picture on a reported page is locked from its report`, `a post that could harm a child is locked, and the owner reads its words`, `a wrong call goes back to Held`, `a wrong call about a picture with no check goes back to Held`
- the AI: `tests/journeys/staff/ai.pw.ts` › `a clearly bad reported post is hidden until a person looks`, `a person puts a hidden post back`, `five calls are checked this week`
- the Desk: `tests/journeys/staff/desk.pw.ts` › `the Desk says what needs a person`, `the Ask box answers with where it looked`, `the Ask box says when the AI is resting`
- the Owner room and Set up: `tests/journeys/staff/set-up.pw.ts` › `a Lead turns the AI game checker off and on again`, `the owner sets away mode`. Turning `sign_ups` off and asking for it back is proved in `tests/features/staff/switches.pg.ts`, on a database of its own, and in a story: a journey that closed sign-ups on the shared preview database would fail every sign-up journey running beside it
- the team: `tests/journeys/staff/people.pw.ts` › `the owner adds someone to staff and changes what they can do`, `a Lead pauses someone, resets their code app and takes them off, with a gamepad`, `a Lead can't change another Lead, and can't make one`; `tests/journeys/staff/first-week.pw.ts` › `a first-week call is looked over`, `a practice call changes nothing`; `tests/journeys/staff/how.pw.ts` › `a suggested handbook change is taken`, `a Lead changes a page by hand, and a Checker only reads it`
- refunds: `tests/journeys/staff/refund.pw.ts` › `Help refunds one payment alone`, `a second refund asks Money`
- keys and pad: `tests/journeys/staff/staff-keys.pw.ts` › `a report is decided with keys alone`, `a report is decided with a gamepad`

Each unit adds the lines for the journeys it writes; the feature-map test fails on a line with no test. The four journeys under `## Staff review and game reports (slice 4)` and `staff-posts.pw.ts` keep their titles and gain the sign-in helper.

## 14. Plan coverage

### 14.1 The roadmap's lines

| Line in `plan.md` (154–160) | Where |
|---|---|
| Staff sign-in with an authenticator app | sections 2.1 to 2.3; Unit B |
| Staff roles, one superadmin with Leads | sections 2.4 and 2.5; Units C, K |
| Every staff action recorded | section 3; Units A, D |
| The only place the owner signs in for daily work; every job can be handed to hired staff | sections 1.2, 7.1 and 7.6; Units C, J, K |
| An Owner room (only-you items, who does what, away mode, every outside service and its spend) | section 7.3; Unit J |
| A new hire's first week (practice on past cases, then a second person checks) | section 7.6; Unit K |
| How we do it pages kept up by the AI | section 7.7; Unit K. Suggestions need a writer and are empty with `off` |
| Review queue on screens | `main` has it; Unit C puts it in the shell |
| AI plays each game and says yes or no | sections 6.1 and 6.2; Unit I. A finding on the case, as advice, from the `fake` or `off`. Playing a game is the vendor's (decision 6, Gate 3) |
| Staff see appeals | section 4.3; Unit F |
| Gemini quick calls with a how-sure score; Claude writes | sections 6.1, 6.2 and 6.6, as ports; Units A, I, J. Vendors are Gate 3 |
| Read only; every question recorded | sections 3.1 and 6.4; Units A, I |
| Hide a clearly bad post until a person looks | section 6.3; Unit I |
| One Help person may refund one membership payment alone | section 8; Unit L. The real refund is Slice 9's |
| Reports queue; take down a game or page, suspend an account, remove a review, each with a reason sent to the maker | sections 4.1, 4.2 and 4.4; Units E, F. Games and reviews are on `main` and gain the record in Unit D |
| Photos, banners and links checked automatically before anyone sees them | section 5; Unit H. With no service, a new picture shows at once (decision 7) |

Also closed here: Slice 5b's 14.2 rows "Outcomes for page reports" and "a maker reporting a player's message"; Slice 7's 14.2 rows on automatic checks and `held`; `plan.md` section 3a's "the notice when a held picture or link is put back up"; the two staff follow-ups from PR 155.

### 14.2 Scope rulings: what the mockup draws and this slice does not build

| Drawn or planned | Ruling |
|---|---|
| Money rooms: `#rmoney`, `#payrun`, `#heldpay`, `#disputes`, `#canpay`, `#mclose`, `#rcash`, `#pay1`, and the odd-play cases that hold a payout | Out → Slice 10 (`map/staff.md`: "`money` for Ruken's own money rooms (slice 10)"). The second-yes machine they need is built here |
| Help: `#helpq`, `#chat1`, saved answers, AI drafts | Out → Slice 11 (roadmap line 196). The Help job exists, with the Desk, Look up and the refund |
| Fan clips: `#fanclips` | Out → Slice 10a. The queue, the finding and the look again are built here and are what it will use |
| Verified ticks: `#ticks`, `#tick1` | Out: Gate 3 (Didit) and a bar of three months and 5,000 players nobody can meet yet. Slice 7's decision 2 placed it "one unit after Slice 8"; it is proposed as that unit, with its card |
| Law: `#law` (data copies, deletes, copyright, police, things kept safe) | **Not placed.** Child safety reports are in, by the owner's yes of 2026-12-22 (section 5.5). The rest is not in lines 155–159. Proposed as its own unit before Slice 12. Section 15 says what covers it meanwhile |
| Tell people: `#tell` | Out → Slice 11, with the texts it sends |
| Numbers: `#nums`, and the members' numbers to publish in `#record` | Out: proposed after Slice 10, when there are money numbers to chart. The Ask box is on the Desk here |
| Set up: `#countries`, the rule book's editing (`#rulesr`), the switches for buying, payouts, fan clips and live streams | Out. Countries are code in `src/features/accounts/countries.ts`. The reasons staff pick from are code. Each switch comes with its slice |
| The switches `clipw` (the AI clip, picture and link checker) and `helpw` (Ask Ruken's AI helper) | Out. `clipw` would change nothing while no picture check is switched on; it comes with the picture card. `helpw` is the members' help chat, Slice 11 |
| The owner's back-up codes (`#lostp`, `#person1.me`) | Out: decision 4. The owner's way back is `POST /jobs/staff-code-reset` |
| `It could harm a child` on a held card (`#holdp`), which opens `#law.child.case` | **In**, by the owner's yes of 2026-12-22 (section 5.5), for pictures and banners. The room is `Child safety`, on its own until the Law desk exists |
| `Mine` in the held queue (`#holdp.mine`: `Nothing is yours yet`, `Pick one under Everything to make it yours`) | Out: nothing stores who took a held picture or link, and each is one short decision, so two people at once is answered by `This one isn't waiting any more.` No unit builds it; proposed with the first hire |
| Age checks: `#agechk`, `#age1` | Out: Didit's results (Gate 3) |
| The staff game page `#game1` beyond what the review case shows; `SideBySide` | Out: proposed with Slice 9, when a game has a store to show |
| `AccessCheck` (`#access`) | Out: with one person on staff there is nothing to review. Proposed with the first hire |
| Account summaries and drafted answers (roadmap line 157) | The `Writer` port has the purposes. A summary has nothing to show with `off`, so its place on the account page comes with the Claude card; drafted answers are Help's, Slice 11 |
| A text to a new staff member, and on a sign-in from a new device | Out: not built, and no staff code sends a text. It comes with its Gate 3 card (decision 5) |
| How Ruken decides, for members (`site.html#decide`) | Unchanged: a reading page, and its numbers need Numbers. Unit M checked its drawn words against what this slice built: the [hand-back](#gate-6-hand-back-for-the-owner) lists what isn't true. The page isn't live |
| Automatic re-check of links "from time to time" | Out until the unsafe-sites card: the local rules do not change between checks |
| A banner video and the Spotify song | Still out (Slice 7 decision 3). The picture check is now in place for the first |

## 15. Recommended defaults and open owner decisions

Under the overnight directive of `2026-12-21T02:17:42Z` and the rule of 2026-12-17 05:42 UTC, each recommended default below is taken; none waits for a yes, and all are reversible in code. The things **not** covered by "go with recs" are set apart first.

### Items that need the owner, by gate

| Gate | Item | What happens meanwhile |
|---|---|---|
| **Gate 1** (dependency) | None | — |
| **Gate 2** (workflows, Cloudflare account) | None. One line is added to the hourly job list in `cloudflare/worker.ts`, which is code, not a trigger | — |
| **Gate 3** (vendor, secret, spend) | **Five cards**, each its own small unit after its yes: (1) Google's Gemini Decisions API for the quick calls, and whether it also plays games; (2) the Claude API for writing; (3) an image-check service, or Gemini for pictures; (4) an unsafe-sites list; (5) a text on a new staff sign-in. Each card names the monthly limit, exactly what is sent to the vendor, and the Privacy line it needs. Didit for verified ticks stays a sixth, with its own unit | Every port answers `off` or `local` in production. People decide everything, as today |
| **Gate 4** (production data) | **(a)** Seven migrations run on the live database under the automatic deploy: five that only create, `slice8_was_up`, which adds two empty columns, and `slice8_wrong_lock_clears`, which adds one and replaces one function. **(b)** Running a rollback file once its tables hold rows is a production delete. **(c)** The first real strike, hold, takedown or ban is a staff press by the owner, which is theirs to make | (a) proceeds; (b) Worker rollback, or fix forward |
| **Gate 5** (screens not drawn) | `/held`; the owner's Tile on a taken-down page; `Ask us to look again` in Studio, on a page and in a notice; a maker's Report on a player's message; the rows for eighteen notice kinds in the two inboxes; `.lostp` without the back-up code button; the plain list of rooms the Desk's address shows between Units C and J | Each merges on Opus's design review |
| **Gate 6** (the owner's words) | The Cookies line for `rk_staff` (Unit B); the Privacy lines (proposed in the [hand-back](#gate-6-hand-back-for-the-owner), on the page since the owner's yes of 2026-12-28); every notice; `/held`; the two switch lines. Slice 8 itself left the four legal values unmoved | The owner read the Cookies and Privacy lines on 2026-12-28, and the dates and `OWNER_READ` moved with them. Part 4 of the hand-back still waits |
| **Child safety** | Decided on 2026-12-22: "we lock the file, quarantine, and report" (section 5.5). The Privacy page says what a locked case keeps after the account is deleted, since the owner's yes of 2026-12-28 | Nothing |
| **How long a browser keeps a photo or banner** | It was a year, `immutable`, so a locked one could stay in a browser that showed it (section 5.5). **Built with the AI moderation spec, and shut:** it stays a year until `POST_LOCK_SINCE` opens, as speed comes first. Then it is one hour for photos, banners, and a game's pictures and clips, asked again by its tag, which costs one small request an hour for each one a person sees. Nobody waits for that request: for a day more the browser shows its own copy while it asks | One hour, from the day the lock opens |
| **The owner's own first step** | After Unit B, the owner's next visit to `/staff` asks them to set up a code app | Nothing is lost if they wait. [Owner's first sign-in to staff](../owner-first-sign-in.md) has every step. If the phone is lost, `POST /jobs/staff-code-reset` |

### Decisions taken at their recommended default

1. **One Owner, by an index.** V1 said "at least two superadmins"; the owner's card of 2026-12-12 04:47 UTC says "one superadmin only ... no rule may need two superadmins". The newer card holds. Every step that wants two people has the solo rule beside it.
2. **A separate staff session, 12 hours at most and 30 minutes idle, bound to the member session.** The map asked for "a separate staff session with a short life". Both numbers are constants.
3. **The code app uses Web Crypto and no package.** SHA-1, six digits and 30 seconds are what every code app expects. The seal key is derived from the existing auth secret, so no secret is made; the cost is that rotating that secret makes everyone set up again.
4. **No step-up code, and the owner's back-up codes are replaced by a job.** V1 asked for "a fresh code" on money actions, which are Slice 10's. **The mockup does draw back-up codes for the owner**: `#lostp` says "Are you the owner? Type one of the back-up codes you saved when you set up" with `Use a back-up code`, and `#person1.me` shows `Backup codes · 8 of 10 left` with `New codes`. This slice builds neither and puts `POST /jobs/staff-code-reset` in their place. Ten codes would be a second set of sign-in secrets to make, seal, show once, count down and replace, for one person, and whoever holds a copy holds the Owner's door. The job needs the jobs secret, which only the owner has and which already made the first owner. A lost phone for anyone else goes to a Lead or the Owner, as drawn. **This departs from an approved picture and is the owner's to overturn**; putting the codes back is one small unit after B, with no migration needed beyond a create-only table.
5. **No text on a new staff sign-in yet.** It is a real message that costs money. The line is always in the record, and the Desk shows the Owner every staff sign-in from the last day.
6. **A person presses every button; the AI's word on a game is advice.** Sources differ. V1's roadmap and line 156 say the AI "says yes or no" and staff "see appeals"; the map draws `passedByAI`; the newer card of 2026-12-12 04:42 UTC says "the staff AI is read only ... people press every button", and the map's own rule is "the AI may hold, never release". Recommended: the read-only card holds for games, reports and pictures in this slice. Nothing here can play a game, and letting an unproved verdict release one would be the one mistake that cannot be taken back in front of players. An AI that passes the clear ones alone is a later owner card, with the vendor. **This is the owner's to overturn.** **Overturned in part, 2026-12-22:** "A human plays every accepted game, AI functions like a resume ATS, rejects the obvious no's". The AI may turn down an obvious no alone (6.3.1); it still never lets a game in.
7. **With no picture service, a new picture or banner shows at once.** Decided by the owner on 2026-12-22, against this spec's first default of holding each one for a person (section 5.2).
8. **Links are checked by local rules, which are real and cost nothing.** They catch the shapes that are never a maker's own site. The unsafe-sites list is the vendor card.
9. **Outcomes for page reports go in a new table.** `ReportOutcomeKind` gains no `page`: an older Worker reading that value would throw, which would break the Worker rollback the live rules protect.
10. **A page Ruken took down cannot be put back by its owner, and they can ask once.** Without this, `Take it down` would be undone by one tap.
11. **A held account is treated as signed out and sees one page.** It reuses the rule every read already has for a stranger, so no read needs a new case.
12. **A ban keeps a keyed hash of the phone number, and keeps it after the account is purged.** It is what "banned phones ... are kept" needs. Privacy says so (decision 17).
13. **The record has no foreign keys, a trigger, and no end date.** A line must outlive both the staff member and the person it is about, so it holds ids and never details. How long lines are kept is the owner's and the lawyer's to set; nothing deletes one in this slice, and the trigger means a later rule to delete is a deliberate migration.
14. **The numbers behind "how sure"**: `Sure` from 90, `Fairly sure` from 60, a hide at 95. Constants, proposed with no data behind them; the first weeks of spot checks are what should move them.
15. **Jobs keep `StaffAssignment` in step, and nothing is backfilled.** The lower layers keep their own check, with no import upward. The live owner's row is made by their own set-up.
16. **A first-week call takes effect and is looked over after.** The map says "every call is looked over by someone else until work alone". Holding each call until a second person agreed would stop a solo team's only new hire from clearing a queue; a wrong call is put right by the person who looks.
17. **Proposed words** (Gate 6), each the nearest to a drawn line:
    - Cookies (Unit B): `Staff sign-in. If you work at Ruken, we keep a second sign-in on this device while you use the staff pages.`
    - Privacy (Unit M): corrected to what is true and moved to the [hand-back](#gate-6-hand-back-for-the-owner).
    - Notices: `We looked at a page you reported. It doesn't break our rules. Thank you for telling us.` / `It's down.`; `Ruken took your page down.`; `Your page is back up.`; `We couldn't use your new picture.`; `Your picture is up.`; `We couldn't use one of your links.`; `Your link is back.`; `We hid something of yours until a person looks.`; `It's back up.`; `We took down something you wrote.`; `You got a warning.`; `Your account is paused until <date>.`; `Your account is back.`; `We looked again and changed our call.`; `We looked again. Our call stands.` In the Studio inbox: `We looked at a message you reported. It doesn't break our rules. Thank you for telling us.` / `It's down.`
    - `/held`: `Your account is paused` / `Until <date>.` / the reason / `Ask us to look again` / `We'll tell you soon.` (never a promise of how long: owner, 2026-12-05 16:49 UTC).
    - Switches: the mockup's own lines from `#offq`, used as drawn: `Joining is closed for a bit. Try again later.` and `Sending games is closed for a bit.`
    - The CLI, for a held picture: `Photo: being checked` and `Banner: being checked`.
18. **The Law desk is not built, and its duties still exist.** Until its unit, a data copy, a delete, a copyright notice or a police ask is handled by hand, by the owner. **Help has no contact address yet**, so nobody outside has a way to send one. Which address it is waits on the owner, before Slice 12; account deletion is already self-serve. Recommended: a card before Slice 12 to place the unit, since public launch is when these start to arrive. A child safety report is always a person's, and is the Owner's, in the Child safety room (section 5.5).
19. **Limits.** Staff sign-in: the lock of 2.1. The Ask box: 30 questions an hour for each person. Look up: 120 a minute. The WhyGate: 60 looks an hour for each person, and the Desk tells the Owner at 30. A look again: one per decision, and 5 a day for each member. Each is one constant in its store.
20. **Staff screens stay unfiltered by the apart rule**, as Slice 7's decision 18 ruled: staff see every review, talk and page.
21. **Lifting a suspension is a Lead's or the Owner's**, as `#liftq` says, and a Checker's is not. Suspending stays a Checker's.
22. **Leads are the Owner's to make and manage, and nobody acts on their own account**, as `#addp`, `#owner`, `#person1.islead` and `#acct.own` draw. An account on staff, paused or not yet set up included, is taken off before it can be struck or held; a held account cannot be added, let back in or put back; both writes lock the account's `User` row first; and the hook gives a held account no staff session. So a hold never meets a live staff session.
23. **Only `sign_ups` needs a second yes to come back on** in this slice, as the card of 2026-12-12 04:51 UTC and `#switches` say; `new_games` and the AI switches come back with one press. `clipw` and `helpw` are drawn and not built (section 14.2).
24. **A held account is refused at the computer key too.** The hold leaves the account `active`, so the key's own check would let a suspended maker go on working from `npx ruken`. A days hold refuses the key and keeps it; gone for good deletes it.
25. **A picture the check passes goes up in the same request; one it does not is served privately.** The first keeps today's behaviour, and today's tests, wherever a checker can say `fine`. The second means a held picture is never in a shared cache.
26. **A player's message that a maker reports gets notices, not a `ReportOutcome`.** The outcome kind there is `help_answer`, whose words are about an answer, and the enum gains no value (decision 9).
27. **The seed keeps `seed-staff-one` a Checker and adds an Owner beside it**, so no test on `main` that signs in as that account, or lists the seed's rows, changes its meaning.
28. **Nobody decides about their own game, post or message, about what anyone posted on their own game, or a report they made, unless nobody else active on staff has the power of that press and no case of their own in it** (section 2.4). The owner can change this. The other choices are to let nobody do it, which would leave an Owner with no team unable to let in a game of their own, or to let everyone and only mark the line.

### Gate 6 hand-back for the owner

**Parts 1 and 2 are done.** The owner approved them on 2026-12-28, some in newer words than these, and they are on the pages. `Harm to a child` and the live line on questions to a maker went up in corrected words, with a yes of their own that day. Part 4 still waits.

Written by Unit M, 2026-12-23, from the code. **No legal page, date or `OWNER_READ` value was changed.** Read this with Slice 7's lines, which are in decision 16 of the [Slice 7 spec](2026-12-21-slice-7-people-design.md).

**1. Privacy lines proposed for Slice 8.** Each was true of the live site that day, and none was on the page then.

- `Pictures and banners. A new picture or banner shows at once. Nobody at Ruken looks at it first. Anyone can report a page, and then a person at Ruken looks. We send your pictures to no outside checker.`
- `Links. We check the address of a new link against our own rules before anyone else sees it. We send it to nobody. If it doesn't pass, a person at Ruken looks at it.`
- `When Ruken acts. If we send a game back, take something down, give a warning or pause an account, we keep what we did, when and why. Staff can also write notes about an account. We keep these after an account is deleted. They name the account by a code, and we hide phone numbers, emails and birth dates that staff type.`
- `If we tell you about something we decided, the message stays in your inbox for 90 days. If you ask us to look again, we delete your words with your account.`
- `If we close an account for good, we keep a scrambled copy of its phone number, so it can't be used to join again. We keep it after the account is deleted.`
- `Harm to a child. If a picture or banner could harm a child, we lock it away and may report it to the CyberTipline, as the law asks. We keep the picture and who put it up, with their name, address on Ruken, phone number, the day they turn 18, country and region, when they joined, the email they pay with if there is one, and up to 50 sign-ins with the internet address, the kind of device and roughly where. We keep this after the account is deleted.`

Two limits on the third line. The hiding knows shapes, not meaning, so a name or a street that staff type stays. When an outside picture, link or AI service is switched on, the first two lines change in the same PR, and its Gate 3 card says so.

**2. Live lines that are no longer the whole truth** (`src/lib/words/legal/en.ts`).

| Where | What it says | What is true |
|---|---|---|
| Privacy, Questions to a maker | `Ruken staff read it only if an answer is reported.` | A maker can report a player's message too, and staff then read it |
| Privacy, Deleting your account | `we remove your phone number, email, name and age` | Not for someone with a child-safety case, and a banned number stays as a scrambled copy |
| Privacy, Deleting your account | the list of records that stay | It leaves out what staff did and why, staff notes, and the two above |
| Terms | `We can pause an account that breaks the rules, and we tell you why.` | When the reason is harm to a child, the person reads only "something we don't allow" |

**3. Two things to decide.** Both decided by the owner, 2026-12-23.

- **A child-safety case is kept for good even when the lock was a mistake.** The picture goes back, but the copied name, phone number and sign-in places stay, because the database refuses to delete a case. If the account's page is gone by then, the picture stays locked too. A rule that clears a wrong call would be its own migration. **Decided:** 7 days after a wrong call with nothing reported, the copied details are cleared, and so is the locked copy of the picture (section 5.5, step 6). Cases decided before this shipped are left as they are until the owner says.
- **`A different person looks`** is on the site, in the card that asks us to look again. It is true unless nobody else on staff may answer. Then the same person answers, and the Record says `done alone`. With one person on staff that is every time. **Decided:** the site no longer says who looks. It says `We'll look at it again.` How the person is chosen has not changed.

**4. How we decide, for members** (`/decide`). The page isn't live. It is drawn in `docs/mockups/player/site.html`, and Unit 11 of the [public pages spec](2026-12-22-public-pages-design.md) builds it after your yes. These drawn sentences are not true today, so the page can't use them as they are:

| Drawn | True today |
|---|---|
| The AI plays every game sent to us | Nothing plays a game but people. No AI is switched on |
| The AI looks at fan clips, pictures and links | Fan clips aren't built. Pictures aren't looked at first. Links are checked by our own rules |
| The AI makes quick calls, and a person looks when it isn't sure | People make every call |
| The AI can hide a clearly bad post until a person looks | Built, and off |
| A person looks at every new creator's first clip | Fan clips aren't built |
| Only people move money or answer the police | Refunds are off, and payouts and police asks aren't built |
| We say whether a person or the AI decided | A message gives the reason and doesn't say who decided |
| A different person looks the second time | Unless nobody else on staff may |
| Each quarter we show our numbers | Not built |

In section 9.2 of that spec, the sentences for while the AI is off, and the one about links and pictures, are true today. The ones for once it is on wait for its card.
