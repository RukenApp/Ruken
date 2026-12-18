# History

## Standing permissions

- 2026-12-04 22:39 UTC, owner's request: first-time setup from the kit (v15, apps), including the CI workflow files and hooks, is lane 2 and the request is its permission.
- 2026-12-04 22:42 UTC, owner (card): Prisma migrations on the live Neon database and CI workflow changes merge once their one review passes and CI is green. Neon point-in-time restore is the undo. It does not lower a lane or remove a check.
- 2026-12-04 22:35 UTC, owner approved the spec, which includes the setup steps outside this repo: RukenApp's deploy workflow off (found already off, 2026-12-04), and RukenPrivate's worker type check pointed at this repo.
- 2026-12-04 22:42 UTC, owner (card): cloud sessions hold a scoped Cloudflare token (cloud environment secrets).

## Setup

- Kit: mcthaydt/claude-md-kit at tag v15 (commit 2c17c6c), apps folder; base 15, apps 11.
- Kit updated to v18 (commit 558b682; base 18, apps 12) in PR 9, 2026-12-06, and to v20 (commit 4a3d314; base 20, apps 14) on 2026-12-10 22:25 UTC, from the owner's "We need to fetch the latest kit, be thorough". Every kit file was compared line by line with v20; what differs is a blank fill or a Ruken line from an owner rule (the queue in `plan.md`, the reference bar, the REST pull request line).
- Ruken migrated from the legacy `.claude/` kit to `AGENTS.md`, `.agents/kit-version.json`, fast PR CI and isolated `commit-authors.yml`, then updated to `mcthaydt/claude-md-kit` tag `v22` (`db03038`, base 22, apps 15).

## Milestones and lessons

- Workflow streamlining, Slice 1 review fixes, and kit v22 alignment merged (`PR 97` `64edee8`, `PR 98` `7a587d2`, `PR 99` `bf3f9d8`).
- Slice 2: Feed spec, all eight units (A through H), and the iPad preview walk and mockup-parity fixes merged onto `main` at `4b5e427` (`PR 100` spec, `PR 101` Unit A, `PR 102` Unit C, `PR 103` Unit B, `PR 104` Unit D, `PR 105` Unit E, `PR 106` Unit H, `PR 107` Unit G, `PR 108` Unit F, `PR 110` endless Fresh feed, approved 4-layout mockup parity with toolbar shrinking, touch/pointer focus hygiene, and card spacing).
- Durable engineering lessons from Slice 2:
  - Linux CI runners (`ubuntu-latest`) include Docker (to build the `cloudflare/encoder` image) but no host `ffmpeg` or `ffprobe`; encoder scripts and tests must support falling back to the encoder container when host binaries are absent.
  - Responsive landscape CSS must keep all four approved mockup layouts and shrink controls for browser toolbars rather than replacing tablet layouts; height-reduction rules that narrow `--feed-empty-top` must stay scoped away from `360x640` phones (`min-width: 37.5625rem`).
  - Global `corner-shape: var(--corner, round)` renders `border-radius: var(--radius-round)` as a squircle in supporting browsers unless true circular badges explicitly set `corner-shape: var(--corner-round)`.
  - Global focus-modality guards on `:focus-visible` must wrap root selectors in `:where(...)` so global specificity stays `(0,1,0)` and component overrides (`Card`, `CodeBoxes`, `.rk-field`) continue to win regardless of stylesheet order.
  - Sticky `.actions` bars inside `Card.svelte` must match `.card` bottom padding at every breakpoint (`--space-6`, `--space-5`, `--space-4`) or dialogs develop phantom scroll overflow equal to the padding mismatch.
  - Debounced search short-circuits must guard on an `inflight` counter so clearing or reverting mid-request immediately supersedes SvelteKit's in-flight `goto(...)` instead of letting a stale response overwrite the cleared input.
  - Shell Back `depth` tracking must follow push navigations via SvelteKit metadata rather than incrementing on `replace: true` navigations.
  - Running 7 concurrent macOS WebKit jobs on `main` pushes queued jobs past GitHub's 15-minute macOS runner queue limit (`steps: []`, cancelled); rerunning only failed/cancelled jobs recovers cleanly until workflow concurrency is adjusted with owner approval.
