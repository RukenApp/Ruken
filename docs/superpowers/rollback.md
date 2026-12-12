# Rollback, written down

How to put Ruken back the way it was: the code (the `ruken` Worker) and the data (the Neon database). Spec slice 1, criterion 14. A rollback is by hand, never automatic: the deploy may already have run a migration, so code and data are judged together before either is put back.

## Code: the Worker

One command, from any machine signed in to `gh`:

```sh
gh workflow run deploy.yml -f rollback=<version id>
```

`deploy.yml`'s `rollback` job runs `wrangler rollback <version id> --name ruken`, waits until that version is at 100% in `wrangler deployments status`, then calls `/health` on the workers.dev address until it says ok, inside one wait budget. The job fails, and says so, if either never happens.

Which version: each deploy's log prints `Current Version ID: …`, and the versions Cloudflare still keeps are listed by:

```sh
npx wrangler versions list --name ruken
npx wrangler deployments list --name ruken
```

Only a version Cloudflare still keeps can be rolled back to. On the preview Worker, which gets a new version on every push, a version from eight days before was gone: `wrangler rollback` answered "Version not found" (code 10210) while ten newer versions were listed (2026-12-12). Production gets far fewer versions, but check the list first.

A rollback puts back the code only. It does not undo a migration, R2 files, secrets or bindings. If the version being put back expects an older schema, put the data back first (below), or fix forward.

### Measured on a preview (2026-12-12)

Done on `ruken-preview` (never production) from a cloud session with the scoped Cloudflare token, wrangler 4.173.1, timed with `date`:

- 22:37:30 UTC, `wrangler rollback d35fc5aa-516a-4f74-a8cf-bd7f121846ca --name ruken-preview` (from the app at PR 86 `cada220` back to the catalogue at PR 83 `172f2e3`): the command took **2.6 s**, and the preview's main address served the older version **2.9 s** after the command started (polled every half second until its page changed).
- A first run the other way (22:32:45 UTC, to PR 86 `752a05a`) took 2.1 s for the command and 2.9 s until served.
- Afterwards the preview's main address was put back on the placeholder page (`wrangler deploy -c cloudflare/preview/wrangler.jsonc`); the version it showed before (2026-12-04) was no longer kept. Pull request previews (`pr-<number>` aliases) were not affected, and the Worker's secrets were unchanged.

The production rollback adds the GitHub runner's start and the `/health` check to those seconds.

## Data: the Neon database

Neon point-in-time restore. The restore window is the Neon project's history retention: **21600 seconds (6 hours)**, read from `history_retention_seconds` with the owner's command below on 2026-12-12 at 22:26 UTC (one project, `ruken`). A moment older than 6 hours cannot be restored. Read it again before relying on it; the plan can change it:

```sh
npx neonctl projects list --output json | jq '.[] | {name, history_retention_seconds}'
```

neonctl is signed in on the owner's computer, and cloud sessions cannot reach Postgres, so a session runs these there through Remote Control, never by handing them to the owner. Restoring production is a write of real data (lane 3): it needs the owner's word for that restore, by name.

1. Pick the moment, in UTC, just before the bad change (the deploy's run time, or the migration's time in `_prisma_migrations`).
2. Find the production branch's name: `npx neonctl branches list --project-id <ruken's project id>`.
3. Restore it in place, keeping the current state as a backup branch:

   ```sh
   npx neonctl branches restore <production branch> ^self@<YYYY-MM-DDTHH:MM:SSZ> --preserve-under-name <production branch>_before_restore --project-id <ruken's project id>
   ```

4. Check: `/health` on the workers.dev address says ok, and the next deploy's own `prisma migrate status` step finds nothing unexpected. If code was rolled back too, its `rollback` job's `/health` check is that check.
5. Once the restore is confirmed good, the backup branch can be deleted; until then it is the way back from the restore itself.

The preview branch (`preview`, schema only) holds only test data and is never restored: the next preview run migrates and seeds it again (`pnpm seed:preview`, idempotent).
