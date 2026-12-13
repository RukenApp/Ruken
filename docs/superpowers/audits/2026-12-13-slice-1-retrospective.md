# Slice 1 retrospective

- Slice: 1, Base. Judged at main ec636d5 (2026-12-13 03:58 UTC). Session: Opus 5.5, medium, kept lean (usage about 10%).
- Sources: the spec, the three plan audits, the walk (PR 91, with Rerun 1), the design round (PR 93), the critic reports in the project files (`slice-1/critic-*`), the review audits (`reviews/slice-1-*`), the flake records, and PRs 82 to 94.
- Outcome: every unit merged, main green; the walk passed on its rerun and the design round passed. Six loops are worth a lesson. Two are already tests; the rest are proposed rule lines below, for the owner's yes (lane 3, a separate pull request).

## Loops and lessons

### 1. The plan audit failed twice on the live encoder Durable Object
- What: cycle 1 found the live `ruken` Worker carries the ClipEncoder Durable Object the plan left out; cycle 2 found its import chain still broken. Cycle 3 passed (f41a328).
- Cause: the plan described the Worker from the repo, not from what is deployed.
- Lesson (rule line, proposed): a plan that deploys to an existing Worker lists its live bindings and Durable Objects read with `wrangler`, and the audit checks the plan carries each one.

### 2. PR 86 stalled on the preview database, and the owner was handed commands
- What: the preview Neon branch was schema-only, so `_prisma_migrations` had no rows and migrate failed. Cloud containers cannot reach port 5432, so the owner was asked to run commands, which they disliked (owner 20:46 UTC 12-12).
- Already recorded: the owner rule that database steps run on the owner's Mac by Remote Control, never as commands handed over.
- Lesson (rule line, proposed, `this-repo`): a step that needs Postgres from outside CI goes to a Remote Control session on the owner's Mac at once; a cloud session never hands the owner database commands.

### 3. stories (webkit) hit its 30-minute timeout
- What: one WebKit Storybook job ran past its limit. Fixed by sharding it six ways (PR 88).
- Lesson: already a test in effect (the job's timeout fails it). No rule needed.

### 4. The walk found 3 Importants every reviewer and critic missed
- What: GamepadHelpCard never rendered (Frame.svelte), the WebKit phone chip landed past its heading, and a bare SvelteKit "404 Not Found". Six reviews and six critic rounds passed before it.
- Already tests: PR 92 added `tests/journeys/frame.pw.ts`, `legal.pw.ts` and `not-found.pw.ts` for each.
- Cause, shared by all three: reviewers read the diff and its stories, not the composed app. A component with a story passed although no screen mounted it; WebKit phone behaviour was taken from Chromium; the error route was never asked for.
- Reviewer-miss replay: **not run.** It needs a fresh reviewer session per miss, which the usage left cannot cover. Queued as a row to run at the start of Slice 2's first review.
- Lesson (REVIEW.md, proposed): a new component counts as reviewed only when a journey reaches it on a real route; a review names the route and the journey for each new component.

### 5. The owner's one issue: the sideways help card was rated Minor
- What: sideways (844 by 390) the gamepad help card shows 286 of 383 px of the pad; Move, Scroll and Choose sit hidden under the Done row. The walk rerun and the design round both saw it and tagged it Minor; the design round even called it "the one shot that reads broken". The owner had to ask why it was not fixed.
- Cause: "Minor" means "it works". A help card whose help is hidden does not work at a size in the device matrix, which breaks the standing rule "every screen fits ... at phone landscape". The reviewers graded by how small the fix was, not by whether the screen did its job.
- Lesson (REVIEW.md tag, proposed): at any size in the device matrix, content a screen exists to show that is cut off, hidden or unreachable is Important, never Minor. "Looks broken" in a reviewer's own words is Important.
- Test: the fix row (plan section 2, Design 8) carries a journey that the whole pad is inside the viewport at 844 by 390; it fails before the fix.

### 6. CI cancels, the pull request body race and identity traps
- What: rapid pushes cancelled running CI so no run finished; two sessions editing one pull request body overwrote each other; commits made with the container's default identity were refused by the identity hook.
- Lesson (rule line, proposed, `release`): push once per milestone and let the run finish; only the builder edits its pull request body, others comment. Set `git config user.name/user.email` to the owner's identity first thing in every session (the hook already refuses the rest, so this is a habit, not a new check).

## Flakes
- `2026-12-12-postgres-connection-count-lag.md`: fixed by reading the count until it settles; close after two green pushes.
- `2026-12-12-report-card-sending-overlap-webkit.md`: open. Two open, under the cap of 5.

## Pruning
- `REVIEW.md` Lessons is empty, so nothing to prune. The proposed lines above are its first.
- Project memory: `slice-1.md` trimmed to the facts a later slice needs; the build log it held is in the plan, the audits and the pull requests.

## Proposed rule changes (owner's yes, separate lane 3 pull request)
1. REVIEW.md, Tags, Minor: add "Content a screen exists to show that is hidden or cut off at any device-matrix size is Important."
2. REVIEW.md, Lessons: "New component (src/lib/ui/, src/features/): name the route and journey that mount it; a story alone is not reviewed. (Slice 1: GamepadHelpCard never rendered.)"
3. REVIEW.md, Lessons: "Deploy to an existing Worker (wrangler.jsonc, composition root): the plan lists the live bindings and Durable Objects read with wrangler. (Slice 1: encoder DO, two failed audits.)"
4. `this-repo`: database steps outside CI go to Remote Control on the owner's Mac; never hand the owner database commands.
5. `release`: one push per milestone; only the builder edits its pull request body.
