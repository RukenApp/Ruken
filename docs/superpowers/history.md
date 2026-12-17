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
