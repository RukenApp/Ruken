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

### Slice 3 Accounts and play

The spec and all nine units merged on `main` by 2026-12-19 UTC, in this order.

| PR | Work | Merge commit |
|---|---|---|
| PR 111 | Spec | `536f5a362cac4036da3b0ab94f2e1958be0fd6e4` |
| PR 113 | A · Migrations and preview seed | `193c216481b449bf37edabe35674933e977bb5c1` |
| PR 114 | C · Games Worker and play backend | `ea3ebc2d547c4466b2a2af21d5c8735aeec84ce5` |
| PR 115 | B · Accounts, CLI API and purge | `ef33549859f57684bda2fdd79e747698294c377a` |
| PR 116 | D · Consent, opening and parent permission | `be0b674a6e52b67a2a1aa3b855db8519db120a86` |
| PR 118 | E · Sign-in, sign-up and return | `2d77b70df255d697aa02c0fee01fc7d9bb2a4e00` |
| PR 119 | G · Membership at $0 | `39a4db22b7a9aef31d7cb56fc861afa3d4bf57c1` |
| PR 117 | F · Game page, gallery and age check | `e2f03a27dc9e36265ecb39eac4154d18eba6c7d2` |
| PR 120 | I · Settings, devices and deletion | `13cfe9eef023d7f691ae1fd4e0d86614d9cc3575` |
| PR 121 | H · Play screen | `626458e459a9dba7a78acaf1e77f049c41783219` |

#### What to keep in later slices

- Import UI components directly under `src/`. Never import through `src/lib/ui/index.ts` there. The `/feed` journey checks the 125 KiB first-load budget.
- On solid backgrounds, use solid felt sheets (`look="solid"`, `rk-solid`) instead of glass.
- Keep `.top { flex: none; }` in `Card.svelte` so wrapped titles keep their height and clear the body on long, narrow cards.
- In `FeedScreen.svelte`, clamp the snapshot index to `[0, items.length - 1]` on save and restore. Going back from `/search` during `loadingMore` then restores the last loaded clip.
- Keep `referrerpolicy="strict-origin"` on the `GameFrame.svelte` iframe. Its initial `GET` sends only the PR preview origin in `Referer` to `ruken-preview-games`. Game responses keep `referrer-policy: no-referrer` so the game URL stays private.
- CI runs WebKit on Linux since 2026-12-22 (owner's request): GitHub's few Mac runners cancelled queued jobs after 15 minutes and held up deploys for hours. WebKit on macOS runs locally before merge.
