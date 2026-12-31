# Ruken

Purpose: Linktree meets Xbox Game Pass (but local) meets Instagram Reels. Swipe through game clips,
play in the browser and find each maker’s games and links on their page.

Stack: Node 24, pnpm 10, TypeScript, SvelteKit 3 and Svelte 5 on Cloudflare Worker `ruken`.
Prisma on Neon Postgres via Hyperdrive, better-auth 1.7 with the phone-number plugin,
R2 (`GAME_FILES`), Cloudflare Media and the encoder container. Gate PostHog EU on consent. Use Sentry for errors.

## Local verification

Use Node 24, pnpm 10, and Bun. Run from the repository root.

- [ ] Install with `pnpm install --frozen-lockfile`.
- [ ] Run `pnpm format` (Prettier), then `pnpm lint`, `pnpm check`, `bun test`, and `pnpm build`.
- [ ] For DB/UI/journey changes, run targeted `pnpm test:pg`, `pnpm stories`, or `pnpm journeys` locally before pushing.
- [ ] For workflow edits, run `actionlint` and verify gate outcomes for PRs, metadata edits, and `main`.
- [ ] Run `git diff --check`, inspect staged changes, and report what passed or could not run.

## Routing

Use global `pstack` (`poteto-mode`) for multi-file changes, shared signatures, design or architecture decisions,
unknown-cause bugs and performance work. Handle trivial edits directly and verify the result on the real artifact.

Global `# Model preferences` override `pstack` defaults.

- Neon orchestrates and reviews code independently.
- Opus 5.6 (`xhigh`) creates specs and designs new multi-screen flows.
- Opus 5.6 (`high`) designs visuals, authors visual-heavy code where art direction matters, and reviews all designs (including multi-screen flows).
- Astra implements code.

## Never Block on the Human

Follow the [master plan and queue](docs/superpowers/plan.md) and the
[approved design spec](docs/superpowers/specs/2026-12-04-ruken-fresh-start-design.md).
Check [owner rules](docs/superpowers/owner-rules.md) and the [feature map](docs/superpowers/features.md).
Finish reversible work without routine confirmation. At a dead end, report the evidence and the smallest
decision needed. Continue independent work.

- Get owner approval for new product direction. Show visual mockups at real device sizes for approval
  before building new screens or changing visual direction.
- Ask before adding dependencies, changing workflows or protections, spending money or changing accounts.
- Get explicit approval for real data writes, releases, tags and production deploys.

## Implementation

Use archived `RukenApp/RukenAppV1` at `fc1b05c37a8d881c2c0ed75fd501446e98122d1b` as a read-only
reference. Preserve behavior, words and tests when porting. Keep `/api/v1` and the `PRIVATE`
contract compatible with `RukenApp/RukenPrivate`.

- Organize by feature in `src/features/<slice>/`. Keep imports one-way (`tests/architecture.test.ts`).
  Routes use repository ports and never touch Prisma. Only `src/lib/server/root.ts` reads Cloudflare bindings.
- Build screens only with the Bits UI component library, Storybook and `src/lib/ui/tokens.css`
  (`scripts/library-lint.ts`). Put every UI string in per-language files under `src/lib/words/`.
- Use Bun for unit tests. Playwright tests wait on `data-state` within the shared budget (`tests/test-kit.test.ts`).
- Keep components, services and utilities inside their feature. Inject clocks and random seeds for replay.
- Test observable behavior. Never weaken or skip tests to get a green build.

## App behavior

- Apply the drunk-grandma test with plain words, one main action per screen, big obvious buttons and no jargon.
- Name the reference for each screen or component (Linktree, Instagram Reels or Xbox Game Pass).
- Support keyboard and gamepad. Keep keyboard focus visible and show focus outlines only for keyboard use.
- Check tablet portrait, phone portrait (including 360x640), phone landscape and desktop landscape
  in Chromium and macOS WebKit.
- Stage database migrations safely and rehearse rollback before changing schemas.
- Use synthetic preview data and a mail sink. Keep production data and live mail out of previews.

## Delivery

- Work on a branch. Never push directly to `main`, force-push, use admin merge or weaken branch protection.
  Test locally before pushing, get independent review per [REVIEW.md](REVIEW.md) and wait for green `gate` and fail-closed `commit-authors`.
  Merge with a merge commit, never squash, and delete merged branches.
- PR CI runs fast checks only. PR text edits rerun `commit-authors` independently. A push to `main` runs
  fast checks, Postgres and Chromium/WebKit Storybook and journey tests once, all on Linux.
  Run the affected WebKit tests on a Mac before merging a screen change: Linux WebKit is close to Safari, not the same. Investigate failures immediately.
  Green `CI` on `main` automatically
  triggers `deploy.yml` to deploy `ruken` to `workers.dev`. `ruken.io` is served by `ruken` via Custom Domain.
  Roll back to `ruken-offline` per [cutover.md](docs/superpowers/cutover.md) if needed.
  Before merging, confirm with the owner whether to allow or skip the production deploy.
- Roll back code manually with `gh workflow run deploy.yml -f rollback=<version id>`. For data, follow the
  [Neon point-in-time restore procedure](docs/superpowers/rollback.md).
- When someone will try a PR, put the label `preview` on it, which makes and links a playable preview of its current head. Without it none is made: each one uses up the database's free hours. Protect private previews with Cloudflare Access.

## Identity and privacy

- Treat tracked files, logs, commits and PRs as public. Keep private names, credentials, secrets and session links out.
- For owner work set both author and committer to `McThayDT <107786093+mcthaydt@users.noreply.github.com>`.
  Preserve other contributors’ identities. Include a truthful `Checked:` trailer. Omit tool credits such as
  `Co-Authored-By: Claude`, `Claude-Session` and `Generated with/by Claude Code`.
- End owner PR descriptions with `Requested by **McThayDT**`. Verify after edits and preserve the `<!-- preview-link -->` line.

## Learning

- Apply principle-encode-lessons-in-structure to repeated mistakes with a regression test, lint or check script, or a short REVIEW.md rule.
- Run a short reflect pass at each milestone and update the playbook or docs with durable lessons.
