- Task: plan audit of Slice 1 Base (`docs/superpowers/specs/2026-12-12-slice-1-base-design.md`), PR 82, commit 0ce7135.
- Last commit: 0ce7135 (the commit audited; this file is the only thing the auditor commits).
- Next step: the slice lead fixes the 3 Important findings in the spec; the same auditor rechecks only that diff.
- Open decisions: none for the owner from this audit (finding 2 removes one).

# Slice 1 Base: plan audit, cycle 1

**0ce7135 FAIL: 3 important**

Auditor: fresh session, Opus 5.5 medium, 2026-12-12 13:32 UTC. Audit prompt: "Audit all of your work for completeness, consistency, cohesion, and harmony, both within itself and relative to the spec and relative to the codebase. Assume nothing. Verify everything. Investigate any incomplete implementations or incomplete integrations. Do your best work."

Owner rule today (2026-12-12 13:19 UTC, via the coordinator): only findings that break function or a standing rule block; small items go to the follow-up list below.

## What was read

- The spec at 0ce7135, `plan.md` section 1 "Slice 1: Base" and its queue row (line 201), the fresh-start design, the component library spec, `owner-rules.md`, `REVIEW.md`, `history.md`, CLAUDE.md, the `review`, `staged-path`, `build` and `release` skills, `docs/superpowers/map/`, `docs/mockups/player/{site,sheets,profile}.html`.
- V1 at `fc1b05c` (`RukenApp/RukenAppV1`): `wrangler.jsonc`, `cloudflare/worker.js`, `cloudflare/preview/wrangler.jsonc`, `src/features/consent/`.
- Live Cloudflare account, read only with the session's scoped token: Durable Object namespaces, the `ruken` Worker's bindings, workers.dev setting and cron schedules, container applications.
- Graphify: `RukenApp/Ruken` is indexed (299 nodes) but before `src/`; this PR is docs only, so there are no callers to check. Reaches for the build units must come from grep until the index is rebuilt, as the spec already says.

## Important

### 1. The first production deploy fails: the live `ruken` Worker has the ClipEncoder Durable Object and the plan does not carry it

- UNIT: spec, Boundaries "Bindings", "Where it lives", unit B, criteria 1 and 8.
- TAG: Important.
- REQUIREMENT: criterion 8 (deploy `ruken --env production` after green), Outcome ("the encoder bound").
- REASON: `ENCODER` is a Durable Object binding whose class must be exported by the deployed Worker, with its container image and migration tag. The plan binds `ENCODER` "as V1" but no unit owns `cloudflare/encoder/`, `cloudflare/worker.ts` is not said to export `ClipEncoder`, and the `containers` block and `migrations` tag are not named. Cloudflare refuses a new version that drops a class existing Durable Objects depend on, so the first deploy after B merges fails, and a deploy that deletes the class (a `deleted_classes` migration) would be an irreversible lane 3 step nobody asked for.
- EVIDENCE: live account (read 2026-12-12 13:30 UTC): Durable Object namespace `ruken_ClipEncoder` on script `ruken`, class `ClipEncoder`; `ruken` bindings include `durable_object_namespace ENCODER`; container application `ruken-clipencoder-production`. V1 `wrangler.jsonc` env.production: `containers: [{ class_name: "ClipEncoder", image: "./cloudflare/encoder/Dockerfile", max_instances: 3, instance_type: "standard-2" }]`, `durable_objects.bindings ENCODER`, `migrations: [{ tag: "encoder-1", new_sqlite_classes: ["ClipEncoder"] }]`; V1 `cloudflare/worker.js`: `export { ClipEncoder } from "./encoder/durable-object.ts";`.
- EXPECTED: the production deploy keeps the existing Durable Object working and changes nothing about the encoder until slice 2.
- FIX: in the spec only. Unit B also owns `cloudflare/encoder/`, copied from V1 at `fc1b05c` byte for byte (add it to the criterion 2 hash list or a sibling list), `cloudflare/worker.ts` exports `ClipEncoder` from it, and `wrangler.jsonc` env.production keeps V1's `containers` block and the `encoder-1` migration tag unchanged. Criterion 1's dry run checks the export and the tag. Say in Boundaries that the deploy runner builds the encoder image (Docker on `ubuntu-latest`) and that slice 2 changes the encoder to MP4. Files: the spec.

### 2. The open question reopens a decided choice, and "V1's consent record" cannot hold the two approved switches

- UNIT: spec, criteria 9, 10 and 11, "Open product questions" 1, the live-state file's open decision.
- TAG: Important.
- REQUIREMENT: CLAUDE.md "An owner's decision is not reopened"; owner card 2026-12-11 22:55 UTC (owner-rules line 321: sign-in cookies always on; the notice, Settings and the Cookies page all offer the same two switches, "finds what breaks, shows what people like"); the approved mockups.
- REASON: the owner already decided that error reporting in the browser is a choice a person makes: the approved notice draws "Finds what breaks: Tells us when a screen fails" off by default, and the Cookies page says "Sentry's [cookies], to find what breaks". Running browser Sentry before that switch is on would make the switch untrue, and the card the spec plans to send asks the owner to undo their own approved design. Separately, criteria 9 and 11 say the switches write "V1's consent record", but V1's record is one cookie with one yes for everything (`rk_consent`, value `v1.<day>`); it cannot say "errors yes, analytics no", and it does not know sign-in cookies are always on.
- EVIDENCE: `docs/mockups/player/sheets.html` line 517 comment "#consent (both off), #consent.ckon (one turned on)", line 523 "Finds what breaks", line 524 "Shows what people like"; `site.html` lines 903, 909, 910, 913; `profile.html` line 2861; V1 `src/features/consent/cookies.ts` (`CONSENT_COOKIE = "rk_consent"`, `hasConsent` returns one boolean).
- EXPECTED: browser Sentry starts only when "Finds what breaks" is on; PostHog only when "Shows what people like" is on; both off before any answer; Worker Sentry runs either way (server errors, nothing on the device). No card goes to the owner on this.
- FIX: in the spec only. Delete open question 1 (and the live-state open decision). Criterion 10: browser Sentry waits for the "Finds what breaks" switch, journey both ways (no request to the stand-in Sentry host while off). Criteria 9 and 11: the consent record holds two choices (errors, analytics) plus the day, and the shell's consent port reads each; say how it relates to V1's `rk_consent` (for example: a new versioned value, with V1's `v1.<day>` read as both off, so the port of the notice and gating in slice 3 builds on it) and name that slice 3's port keeps V1's gate rules while using this record. Files: the spec.

### 3. No feature map: the first slice with journeys gives the review and the slice-end walk no rubric

- UNIT: spec, unit B (and C for its journeys), criterion 15.
- TAG: Important.
- REQUIREMENT: `review` skill: "The feature map (`docs/superpowers/features.md`, one line per journey with its test) is the review and walk rubric, and a test fails when a journey on it has no test"; the end-to-end walk "uses the feature map as its list of journeys"; `REVIEW.md` Order step 3.
- REASON: `docs/superpowers/features.md` does not exist on `main` or the branch, and the plan neither creates it nor the test that ties each journey to its test. Slice 1 adds the first journeys (the frame, `/health`, no connection, Privacy, Cookies), so without it the build reviews and the Slice 1 end walk have nothing to walk from.
- EVIDENCE: `git ls-tree -r HEAD` has no `features.md`; the spec's "Where it lives" and units list no such file or test.
- EXPECTED: one line per journey this slice adds, each naming its test, and a test that fails when a line has no test.
- FIX: in the spec only. Unit B owns `docs/superpowers/features.md` (frame, health, no connection) and the test (`tests/features-map.test.ts` or similar); unit C adds its lines (Privacy, Cookies with save, change and take back). Add it to criterion 15 or a new criterion. Files: the spec.

## Checked and sound

- Lane 3 overall, staged path, one spec as the brief with outcome, criteria, boundaries, budget (none), duration (about two days) and the overrun: matches `staged-path` and CLAUDE.md Risk.
- Splitting into units: `staged-path` says all builder work ships as one pull request, but the owner said yes to parallel builders on independent units at 2026-12-12 13:19 UTC (project memory; not yet in `owner-rules.md`, see follow-up 1), and `build` requires the CI workflow change (unit A) in its own pull request first. Wave 1 has 3 code writers, the Settings limit.
- Dependencies: every one named is in CLAUDE.md's Stack or the approved design (adapter, wrangler, Prisma 7.10 line with `pg`, Sentry, PostHog). Spend $0.
- ruken.io untouched (no routes, a test), migrations: none new, deploy refuses drift; standing permission in `history.md` covers `migrate deploy` after one review and green CI.
- Models: builders Opus 5.5 medium, reviewers Fable 5.2 medium, plan audit Opus 5.5 medium, lead Fable 5.2 medium, as Settings say.
- Owner's batch: given as CLI commands, `gh` first, once, before unit A merges. The live `ruken` Worker already has `PUBLIC_POSTHOG_KEY` and `SENTRY_DSN` (checked), as the spec says.
- Edge cases section covers all four of `build`'s bar (leaving mid-request, slow or failed network, 360 by 640, WebKit on the macOS runner).
- Privacy and Cookies words from `site.html` over V1's: the map's README says the mockup wins; `site.html` lines 882 and 913 name Sentry and PostHog.

## Follow-up list (small, does not block)

1. Write the owner's 2026-12-12 13:19 UTC yes (parallel builders on independent units, small findings to a follow-up list) into `owner-rules.md` before the units start, since the spec cites it as a reason; the coordinator owns that file.
2. Sizes: criterion 4 lists four sizes, criterion 6 and step 1 say "four layouts plus 360x640" and "five sizes". Name the fifth (phone portrait, for example 390x844) or say four everywhere (360x640 doubling as phone portrait, as the catalogue does).
3. `workers_dev` is off on the live `ruken` Worker today (read: `enabled: false`); `wrangler.jsonc` needs `workers_dev: true` for the deploy's health check and uptime. Also keep V1's `observability: { enabled: false }` (V1's owner rule: nothing about a visitor kept before the yes) or name why not.
4. The live `ruken` Worker still runs V1's crons (`17 9 * * *`, `0 * * * *`: account purge and decision day). The first deploy replaces them with a no-op until the accounts and review slices. Say so in Boundaries.
5. Uptime: say it, like deploy, does nothing until the first deploy has succeeded, so it does not open an outage issue before there is an app.
6. Unit B and unit W both need `src/lib/words/en.ts` in wave 1 (the frame's and NoConnectionCard's words vs W's reshape); criterion 3's words-lint widening is W's file but B's criterion. Name who adds which keys and that B rebases on W.
7. Unit D: clips "of both shapes" need video files in `ruken-preview-games`; add the R2 upload to D's scope or seed rows only.
8. `REVIEW.md` standing rule: the Cookies journey covers create, read, update and take back; and each new screen (the frame, LongRead) names its reference (Reels, Linktree or Game Pass).
9. Open pull requests: wave 1 opens three (A, B, W); Settings allow 3, so PR 80 and PR 82 must be merged first.
10. Criterion 13: browser Sentry, if it loads on the first page, counts in the 150 KB; after finding 2 it loads only after the switch, like PostHog.

## Edge cases

Plan audit: no code ran. Each of the four cases is checked as planned, not run: leaving mid-request (criterion and journey named, PASS as a plan), slow or failed network (journey named, PASS as a plan), smallest phone (criterion 4 at 360x640, PASS as a plan), WebKit (`journeys (webkit)` on the macOS runner, PASS as a plan).

## CI at 0ce7135

Read from GitHub at 13:33 UTC: lint, typecheck, unit, build, actionlint, hooks, commit-authors, preview link and stories (chromium 1/6 to 6/6) all success; stories (webkit) still running; gate not yet reported. A PASS would wait for every job; this verdict is FAIL on the plan, so it does not depend on them, and the recheck lists them again.
