- Task: recheck of the Slice 1 Base plan audit fixes, range 69e8000..d3209d2 (spec and live-state file only).
- Last commit: d3209d2 (the commit rechecked).
- Next step: the slice lead fixes finding 1 below; the same auditor rechecks only that diff.
- Open decisions: none for the owner.

# Slice 1 Base: plan audit, cycle 2 (recheck)

**d3209d2 FAIL: 1 important**

Same auditor as cycle 1 (Opus 5.5 medium), 2026-12-12. Only the fix diff `69e8000..d3209d2` was read, against the cycle 1 findings (`2026-12-12-slice-1-base-1-plan-audit.md`), plus the V1 files the fix names.

## Cycle 1 findings

| # | Finding | Result | Evidence |
|---|---|---|---|
| 1 | Encoder Durable Object kept on deploy | **Not fixed: the fix as written does not build** (finding 1 below) | V1 `cloudflare/encoder/durable-object.ts` imports, read at `fc1b05c` |
| 2 | Consent: two switches, no reopened question | PASS | criteria 9, 10 and 11 now define a two-choice `rk_consent` `v2.<day>.<errors><analytics>` record, V1's `v1.<day>` reads as both off, browser Sentry waits for "Finds what breaks" with a journey both ways, and the open question and live-state decision are gone |
| 3 | Feature map | PASS | criterion 16, B owns `docs/superpowers/features.md` and `tests/features-map.test.ts`, C adds its lines, Cookies covers save, read back, change and take back |

Follow-ups 2 to 10 from cycle 1 are taken in the diff (sizes, workers.dev and logs, crons, uptime, words between B and W, sample clips, references, open pull requests, first-load). Follow-up 1 (owner-rules line) stays with the coordinator.

## Important

### 1. Copying `cloudflare/encoder/` byte for byte breaks the build: it imports app code the new repo does not have

- UNIT: spec, Boundaries "The encoder is kept as it is", "Where it lives", criteria 1 and 2, unit B step 3.
- TAG: Important.
- REQUIREMENT: criterion 1 (`pnpm build`, the dry run) and criterion 15 (checks pass); finding 1 of cycle 1 (the deploy keeps the Durable Object working).
- REASON: `cloudflare/worker.ts` must export `ClipEncoder`, and V1's class file reaches into the app: `durable-object.ts` imports `../../src/features/games/streams.ts` and `../../src/lib/files/r2-store.ts`, which pull in `src/features/games/clips.ts`, `src/lib/files/{store,tar,byte-range}.ts`, `src/lib/video-choice.ts` and a type from V1's `src/lib/server/db.ts`. None exist in this repo, and the new `db.ts` is not V1's. So the Worker bundle fails to build, and copying that chain too would build the games feature ahead of its slice.
- EVIDENCE: V1 at `fc1b05c`: `cloudflare/encoder/` holds `Dockerfile`, `durable-object.ts`, `ladder.ts`, `server.ts`. `durable-object.ts` lines 5 to 7 are `import { DurableObject } from "cloudflare:workers"`, `import { encoderOver, streamClip } from "../../src/features/games/streams.ts"` and `import { r2FileStore } from "../../src/lib/files/r2-store.ts"`. `streams.ts` imports `../../lib/files/store.ts`, `../../lib/files/tar.ts` and `./clips.ts`. `clips.ts` imports `../../lib/server/db.ts` (type) and `../../lib/video-choice.ts`. `server.ts` imports only Node built-ins and `./ladder.ts`.
- EXPECTED: `pnpm build` and the production dry run pass with `ClipEncoder` exported, the `ruken_ClipEncoder` namespace and `ruken-clipencoder-production` container kept, and nothing from the games feature built early.
- FIX: in the spec only. Recommended: copy only the container side byte for byte (`cloudflare/encoder/Dockerfile`, `server.ts`, `ladder.ts`; they import nothing from `src/`) and give `cloudflare/worker.ts` a small `ClipEncoder` Durable Object class that keeps the namespace and answers every call with 503 "not yet" until slice 2 ports the encoder to MP4. Nothing calls `ENCODER` in slice 1, so nothing a person does changes. Keep V1's `containers` block and the `encoder-1` tag. Criterion 2's hash list covers those three files, and a unit test shows the stand-in answers 503. The other choice is to copy V1's whole import chain byte for byte (the seven files above, plus whatever `video-choice.ts` and the `ClipShape` type need), but that builds games code ahead of its user. Files: the spec.

## Nit

- "Words between B and W" says the frame's and NoConnectionCard's words are already in `en.ts`. `en.ts` on `main` (5513638) has no connection or no-connection key; it has only `tryAgain`. The fallback ("W adds it") covers this, so the line should say W adds them.

## Edge cases

Plan audit: no code ran. The four cases are unchanged from cycle 1 and still planned: leaving mid-request, slow or failed network, 360x640, and WebKit on the macOS runner.
