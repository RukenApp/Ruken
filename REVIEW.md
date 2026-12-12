# Review

The reviewer reads this file from `main`, never from the pull request being judged. It holds only what a diff can show. Each rule points at the test that enforces it, or at `this-repo` where none does.

## Order

1. The acceptance criteria come first: a gap in how one works is Important; a look or word off that breaks no standing rule is Minor.
2. `## Reaches`: every changed exported symbol's callers are listed, and the tests listed ran. A caller left out is Important.
3. The feature map (`docs/superpowers/features.md`): every journey the change touches still has its test.
4. The standing rules below.
5. What the criteria missed: exploratory checks, then nits.

## Measure, do not eyeball

Contrast, overlap between controls, sizes, positions and how much shows through a panel are measured from the pixels at the 3 sizes of the device matrix. Judge by eye only what cannot be measured.

## Edge cases and CI

- Each audit's `## Edge cases` section has one line per case in `build`'s quality bar (leaving mid-request, slow or failed network, the smallest phone, WebKit): what ran, its evidence, PASS or FAIL. A case with no line, or checked only by reading the code, is Important. Where WebKit cannot run (a cloud container has none), the line names the CI job that ran it.
- Before a PASS, the reviewer waits for every CI job at the commit it judges to end, reads the log of each one not green, and lists every job and its result in the audit. A PASS that skips a job counts for nothing.

## Standing rules

- Every journey creates, reads, updates and deletes what a person can make in it, and the journey tests cover all four.
- The drunk-grandma test: plain words, one main action per screen, big obvious buttons, no jargon.
- No two controls overlap, on any screen, at any size in the device matrix.
- A changed picture has the owner's approval (`visual-check`).
- Everything works with the keyboard alone, and focus is always visible; a focus outline shows only for keyboard focus.
- Every screen, clip and save exposes its state as `data-state`, and tests wait on it: no fixed sleeps, no clock waits, one wait budget for the suite (spec sections 8 and 11).
- Routes never touch Prisma; database access goes through the slice's repository port, and only the composition root knows Cloudflare (spec section 11).
- Like, Save, Repost, Follow, Send and Remove are commands with a device-made id; the screen moves on only after the server confirms.
- Feed lists are keyed by the stable item id (game id plus clip id), never by position or round.
- Screens build only from the component library; no raw colours, sizes or glass values outside the tokens file.
- Every screen fits 360 by 640 and is checked at tablet portrait, phone portrait, phone landscape and desktop landscape, on Chromium and WebKit.
- Ported code keeps its rules, words and tests; a port may move or split files but may not change behaviour.
- Each new screen or component names which reference it follows (Reels, Linktree or Game Pass).

## Tags

- **Important:** breaks how it works: a criterion's behaviour, a standing rule or a test. Blocks the merge.
- **Minor:** it works and breaks no standing rule and no test, but a look, a word or a rough edge is off. Goes to the follow-up list under the queue in `docs/superpowers/plan.md`. Never blocks.
- **Nit:** noted in the pull request, fixed when that file is next touched. Never blocks.
- **Pre-existing:** a bug that was there before this change. Queued and built without asking. Never blocks.

## Lessons

One line each, with its trigger (the paths or the kind of change a diff shows), what to look for and the failure behind it. The retrospective prunes them.
