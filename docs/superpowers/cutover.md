# Moving ruken.io to Ruken

Unit H follows the [Slice 6 design](specs/2026-12-19-slice-6-ruken-io-switch-design.md). Get the owner's explicit approval in this sitting for each live change, spend, deploy and rollback by name. Keep tracing off. Use environment variables locally and keep credentials, account and zone IDs, personal details and raw API responses out of logs, issues and commits.

## Pre-flight

Tick each item in the cutover issue with sanitized evidence, a run link or dated owner approval. Stop if any box is empty. Commands below are read-only.

1. [ ] Confirm Slice 5 merged. Confirm 5b merged or the owner deferred it and a search of all words files finds no inbox promise.
2. [ ] Check the [stability record](flaky/README.md). Require 20 consecutive completed CI pushes on main green on attempt one.
3. [ ] Confirm A through G merged and the latest workers.dev deploy green.
4. [ ] Record the owner's approval after reading `/`, `/terms`, `/privacy`, `/cookies`, `/help`, every help page and `/legal/maker-agreement` on workers.dev. Resolve §15 decisions 1–3 on drafts, contact and joining.
5. [ ] Confirm production `encode` and `verify` from `scripts/reencode-clips.ts` completed and every feed clip plays as MP4. Defer `clean-hls` if needed. It always needs separate approval.
6. [ ] Confirm RukenPrivate merged and deployed and workers.dev `/healthz/feed` reports the picker answering, or record use of the documented public order.
7. [ ] Verify every Gate 3 secret by name only on `ruken`. Check both origins with live vendors including webhooks, GitHub App callback, PostHog EU and Sentry hosts and Resend sender. List single-address exceptions to move in this sitting.
8. [ ] With live vendors on workers.dev, walk one real person from landing through sign-up, age check, Join, Play, sign-out and sign-in. Confirm a test error reaches Sentry only with the first switch on and a visit reaches PostHog only with the second.
9. [ ] Identify the Custom Domain or exact zone route pattern pointing to `ruken-offline`. Inspect apex and www DNS privately and confirm the apex returns 503 with Back soon.
10. [ ] Write down the current deployed version and an older known-good version still listed for `ruken` privately. Confirm live deployments of `ruken-offline` and `ruken-games`.
11. [ ] Read the current Neon history window. Record UTC immediately before switching.
12. [ ] Verify the Unit H record PR is open, independently reviewed, green and unmerged.
13. [ ] Freeze all other merges to main and deploys from step 1 until the record deploy passes and the lead ends the freeze.

```sh
# 2 — expect {"runs":20,"green":20}
gh run list --workflow ci.yml --branch main --event push --status completed --limit 20 \
  --json conclusion,attempt \
  --jq '{runs: length, green: ([.[] | select(.conclusion == "success" and .attempt == 1)] | length)}'

# 9 — inspect privately, check every page if results are paginated
set +x
set -o pipefail
read_cloudflare() {
  printf 'Authorization: Bearer %s\n' "$CLOUDFLARE_API_TOKEN" |
    curl -fsS -H @- "https://api.cloudflare.com/client/v4/$1"
}
read_cloudflare "accounts/$CLOUDFLARE_ACCOUNT_ID/workers/domains?hostname=ruken.io" |
  jq '.result[] | {hostname,service,environment}'
read_cloudflare "zones/$CLOUDFLARE_ZONE_ID/workers/routes" |
  jq '.result[] | {pattern,script}'
for host in ruken.io www.ruken.io; do
  read_cloudflare "zones/$CLOUDFLARE_ZONE_ID/dns_records?name=$host" |
    jq '.result[] | {name,type,proxied,content}'
done
curl -sS -o /dev/null -w '%{http_code}\n' https://ruken.io/
curl -sS https://ruken.io/ | grep -io 'Back soon'

# 10
npx wrangler deployments status --name ruken
npx wrangler versions list --name ruken
npx wrangler deployments list --name ruken-offline
npx wrangler deployments status --name ruken-games

# 11
npx neonctl projects list --output json | jq '(.projects? // .)[] | {name, history_retention_seconds}'
date -u +%FT%TZ
```

## The switch

1. Set `SITE_ORIGIN` and `BETTER_AUTH_URL` on `ruken`, and `SITE_ORIGIN` on `ruken-games`, to the bare origin `https://ruken.io` (no trailing slash) first. Note each resulting version privately. Confirm workers.dev pages return 308 to the apex (still Back soon) while `/health` stays up.
2. Move the hostname in one change using the mechanism from check 9. Verify the API shape against Cloudflare's reference that day.
   - For a Custom Domain, PUT to `/accounts/$CLOUDFLARE_ACCOUNT_ID/workers/domains` with hostname `ruken.io`, zone from `$CLOUDFLARE_ZONE_ID`, service `ruken` and `"override_existing_origin": true`. Without override expect 409. Leave managed DNS and TLS in place.
   - For a zone route, edit the existing route in the dashboard to target `ruken`. Keep its pattern and zone. Never delete and recreate it.
3. Run [smoke checks](#smoke-checks) on both hosts. If any fail without a clear cause within minutes, [go back](#going-back) and investigate offline.

Merge the approved Unit H record PR with a merge commit. Verify its deploy and repeat both-host smoke. Move single-address vendors in this same sitting, have the owner set the RukenPrivate health address to `https://ruken.io`, then end the freeze.

## Record PR and rehearsal

Prepare before check 12. Record exactly one live route in `wrangler.jsonc` under `env.production` (custom_domain or existing pattern and zone). Set `workers_dev: true` there and keep the top-level flag so deploy health checks retain their address. Update the Wrangler guard to require both flags and that one route, with none at top level or in preview. Update the workflow guard to allow `https://ruken.io/health` only in deploy and uptime. Check both hosts in deploy and rollback, and the apex in uptime. Record the approved UTC time in `signed.ts`. Update stale offline instructions in AGENTS.md, Wrangler and deploy comments.

With separate approval, attach a throwaway Custom Domain to another Worker. Deploy `ruken-preview` listing it, inspect ownership, deploy without it, inspect again and remove the temporary hostname. Record whether deploy takes a listed hostname or releases an omitted one. Assume neither behavior during the switch. If omission releases it, revert the record on rollback before any further deploy.

**Rehearsal result (2026-12-20, `wrangler 4.173.1`, `CI=true`, throwaway hostname `rehearsal-cutover.ruken.io` on temp Workers, cleaned up):**
- Deploying **with** a listed `custom_domain` route silently **takes over** ownership from another Worker (exit `0`, no `409`, no prompt).
- Deploying **without** `routes` **leaves** an already-attached Custom Domain in place (it does not release it).
- `"workers_dev": true` alongside `routes` keeps `workers.dev` enabled and answering.

Implications: deploying `ruken` with `ruken.io` listed in `env.production.routes` takes it from `ruken-offline` in one step; removing the route from `wrangler.jsonc` does **not** release `ruken.io` on rollback (see Going back below).

## Smoke checks

Use bare origins. Each GET runs without credentials, cookies or redirect following. Require one PASS per check and exit zero. CI runs the same checks on the local build.

```sh
# Before switching
bun scripts/smoke.ts http://localhost:4173
bun scripts/smoke.ts "$PREVIEW_ORIGIN"
bun scripts/smoke.ts "$WORKERS_ORIGIN"
# After switching and after the record deploy
bun scripts/smoke.ts https://ruken.io --also "$WORKERS_ORIGIN"
```

Expect healthy database JSON, a private no-store landing with its title, 200 on feed, reading pages, all Help topics and articles, robots and sitemap. Only the apex allows indexing and names the public sitemap. Check the three old-address redirects, two app 404s and the unsigned games API's JSON 401. The second host redirects home to the apex, serves health and redirects healthz locally.

Have a returning V1 member open the apex, keep their session or sign in by number, see the notice once with both choices initially off, open a live game from Play and confirm it loads inside the frame with no 403 or CSP error (if it still answers 403 after setting `SITE_ORIGIN` on `ruken-games`, verify `PLAY_PASS_SECRET` matches on `ruken` and `ruken-games`). Verify no browser requests to Sentry or PostHog with both off. Check the next uptime run closes any outage issue.

From a checkout, approve the computer through `/me/link`, verify the account's games and sign out. Publishing to npm requires separate approval.

```sh
unset RUKEN_URL
node packages/ruken/bin.js sign-in
node packages/ruken/bin.js games
node packages/ruken/bin.js sign-out
```

## Going back

Keep the freeze during recovery. After **each** lever run `bun scripts/smoke.ts "$WORKERS_ORIGIN"` if offline (also repeat the apex 503 check), or the two-host command above if live.

1. **Unknown visitor failure, default in the first hour.** Reverse step 2 to reattach `ruken.io` to `ruken-offline` explicitly (`PUT /accounts/$CLOUDFLARE_ACCOUNT_ID/workers/domains` with `"override_existing_origin": true`, or a `ruken-offline` deploy with the route). Removing the route from `wrangler.jsonc` does **not** release `ruken.io` (confirmed in the 2026-12-20 rehearsal). Reset `SITE_ORIGIN` and `BETTER_AUTH_URL` on `ruken` and `SITE_ORIGIN` on `ruken-games` to the workers.dev origin and walk the app there. Immediately revert any merged record before any further `ruken` deploy — a deploy listing `ruken.io` silently reclaims it from `ruken-offline`. Verify Back soon after the revert deploy. Moving the hostname leaves migrations, secrets, R2 bucket contents and vendor settings unchanged.
2. **One bad version.** Confirm compatibility and use check 10's retained good version with `gh workflow run deploy.yml -f rollback="${GOOD_VERSION:?}"`. All current hosts serve that version. This leaves hostnames, bindings, migrations, secrets, R2 bucket contents and vendor settings unchanged. Check [Cloudflare limits](rollback.md) first.
3. **Bad writes.** Follow [Neon point-in-time restore](rollback.md) within the measured window. Get explicit owner approval for this exact UTC instant because later writes are lost from the active branch. This rewinds database state including schema at that instant. It does not reverse migration files, secrets, R2 bucket contents or vendor settings. Reconcile schema and code before reopening.

## Confirm V1

```sh
gh api repos/RukenApp/RukenAppV1 --jq '.archived' # true
gh pr list -R RukenApp/RukenAppV1 --state open --json number --jq '[.[].number] | sort'
# expect [508,512,514,515,516,517]
gh pr view 513 -R RukenApp/RukenAppV1 --json state --jq .state # MERGED
```

Unit I records that #513 merged before archive on roadmap line 142. Leave the archive and all PRs untouched.

## What happened

Unit I will record UTC times, sanitized evidence links, the outcome of both smoke runs, manual and CLI checks, V1 confirmation and any recovery here.
