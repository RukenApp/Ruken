# Independent review

Read this guide from `main`. Read the requested outcome and inspect the current diff independently of the implementation summary.

## Evidence

Check acceptance criteria, affected callers and journey coverage in the [feature map](docs/features.md).

- Checks show which commands passed for this revision.
- Review judges whether the change solves the problem and what could break.
- Trace the affected paths and reproduce the behavior on the current preview.
- State what you could not verify and why.

## Decisions

- Block incorrect behavior, security or privacy failures, data loss, broken accessibility and missing coverage for material risks.
- Broken behavior, standing rules or tests are **Important** and block merging. Only Important findings block.
- List **Minor** polish in the pull request, note **Nits** for the next edit and
  track **Pre-existing** bugs separately as follow-ups.
- Report each finding in this format.

`file:line | blocking or follow-up | evidence | expected behavior | fix`

## Experience

- Compare previews with approved mockups on real devices. Record screen sizes and screenshots.
- Check keyboard focus through dialogs and validation failures. Test authentication and permissions across users and roles.
- Check empty, loading and error states. Inspect preview responses and logs for secrets and real user data.
- Test create, read, update and delete for everything a person can make in each journey.
- Apply the drunk-grandma test with plain words, one main action per screen, big obvious buttons and no jargon.
- Check owner approval for visual changes. Each new screen or component names its reference
  (Instagram Reels, Linktree or Xbox Game Pass).
- Measure contrast, control sizes, positions, overlap and panel transparency from rendered pixels.
  Controls must never overlap. Check actual tablet portrait, phone portrait (including 360x640),
  phone landscape and desktop landscape sizes in Chromium and macOS WebKit.
  Match the four layouts in the [feed mockup](docs/mockups/player/feed-a-reels.html) and [shared styles](docs/mockups/player/shared.css).
  With browser bars visible, shrink controls and gaps in place. At 1024x640, 1080x660, 1133x590 and 1024x520,
  check the tablet wordmark, centered tabs, Search, six actions down the right, caption and bottom-center menu.
  Check the failure card against the header and Play. Verify solid felt on cards and empty tabs.
- Exercise leaving mid-request, slow and failed networks, 360x640 and WebKit. Record results for each.
- Everything works with the keyboard alone and with a gamepad. Keyboard focus stays visible.
  Show focus outlines for keys and gamepads only. Tap You and close Sign in first on WebKit. Check that no ring remains.

## Product and engineering

- Screens, clips and saves expose `data-state`. Tests wait on it within one shared budget. No sleeps or clock waits.
- Routes access data through the slice’s repository port and never touch Prisma. Only `src/lib/server/root.ts` reads Cloudflare bindings.
- Like, Save, Repost, Follow, Send and Remove use device-generated command IDs. Wait for server confirmation before advancing.
- Keep stable game and clip IDs. Key each appearance by ID and occurrence count. Verify signed-out Fresh
  prefetches through shuffled rounds without moving earlier clips, repeating adjacent games when others
  are available or showing an end card just because every game has appeared.
- Build screens only from library components. Keep raw colors, sizes and glass values in the tokens file.
- Ports preserve behavior, rules, words and tests even when files move or split.

## Workflow and security

- Check public text and logs for private names, secrets, credentials and session links. Verify author and committer identities.
- Inspect permissions, checkout refs and bypass paths. Only run the base-commit validator in the write-enabled identity job.
- PR edits rerun `commit-authors` independently without replacing `gate`. Verify mandatory fast checks and failure handling.
- Postgres and browser suites stay out of PR CI. They run once per push to `main`, unless a full run already passed on the same git tree. Check that failed or skipped required jobs block deployment.
- Review check results for the exact commit and inspect failures before passing it.

## Re-check

Have an independent reviewer reproduce each blocker on the original revision and repeat the same steps on the fix. Check for regressions and identify the reviewed commit before clearing it.
