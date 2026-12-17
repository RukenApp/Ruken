# Review

Read this guide from `main`. Check the acceptance criteria, affected callers and journey coverage
in the [feature map](docs/superpowers/features.md). Report evidence and any checks you could not run.

## Product and engineering

- Test create, read, update and delete for everything a person can make in each journey.
- Apply the drunk-grandma test with plain words, one main action per screen, big obvious buttons and no jargon.
- Check owner approval for visual changes. Each new screen or component names its reference
  (Instagram Reels, Linktree or Xbox Game Pass).
- Measure contrast, control sizes, positions, overlap and panel transparency from rendered pixels.
  Controls must never overlap. Check actual tablet portrait, phone portrait (including 360x640),
  phone landscape and desktop landscape sizes in Chromium and macOS WebKit.
- Exercise leaving mid-request, slow and failed networks, 360x640 and WebKit. Record results for each.
- Everything works with the keyboard alone and with a gamepad. Keyboard focus stays visible.
  Show focus outlines only for keyboard focus.
- Screens, clips and saves expose `data-state`. Tests wait on it within one shared budget. No sleeps or clock waits.
- Routes access data through the slice’s repository port and never touch Prisma. Only the composition root reads Cloudflare bindings.
- Like, Save, Repost, Follow, Send and Remove use device-generated command IDs. Wait for server confirmation before advancing.
- Key feed entries by stable game ID plus clip ID, never by position or round.
- Build screens only from library components. Keep raw colors, sizes and glass values in the tokens file.
- Ports preserve behavior, rules, words and tests even when files move or split.

## Workflow and security

- Check public text and logs for private names, secrets, credentials and session links. Verify author and committer identities.
- Inspect permissions, checkout refs and bypass paths. Only run the base-commit validator in the write-enabled identity job.
- PR edits rerun `commit-authors` independently without replacing `gate`. Verify mandatory fast checks and failure handling.
- Postgres and browser suites run once per push to `main` and stay out of PR CI. Check that failed or skipped required jobs block deployment.
- Review check results for the exact commit and inspect failures before passing it.

## Findings

Broken behavior, standing rules or tests are **Important** and block merging. Queue **Minor** polish
in the [plan](docs/superpowers/plan.md), note **Nits** for the next edit and track **Pre-existing**
bugs separately. Only Important findings block the merge.
