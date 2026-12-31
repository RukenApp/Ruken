# Development

How to run Ruken on your own computer, test it and find your way around. Nothing here needs an account with anyone, and nothing here can reach ruken.io.

## What you need

- Node 24, and pnpm 10 (`corepack enable` gets it)
- Docker, or a Postgres of your own
- [Bun](https://bun.sh) for the tests that need no browser
- A Mac or Linux. On Windows, use WSL
- A few gigabytes of room

## Start it

```sh
docker run -d --name ruken-db -e POSTGRES_PASSWORD=ruken -p 127.0.0.1:5432:5432 postgres:16
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` ([scripts/dev.ts](../scripts/dev.ts)) makes the tables, fills them with made-up people and games, builds the website, and serves it at <http://localhost:4173> in the same runtime Cloudflare uses. Games open from a second address, port 4178, as they do on the real site. It uses the Postgres above unless `DATABASE_URL` names another one on this computer, and it refuses any that isn't.

The website is built once, so run it again after a change. To see one screen change as you work on it, use `pnpm storybook`: every screen and every state of it is there.

## Sign in

Emails and texts are never sent. The made-up people sign in with a US phone number, and one password for all of them:

| Who | Phone number |
|---|---|
| Someone who plays | 312 555 0101 |
| Someone who makes games | 312 555 0104 |

The password is `test.ruken.invalid`. Everyone else is in [scripts/seed-preview.ts](../scripts/seed-preview.ts).

Your copy shows every feature, also those ruken.io hides, such as joining with a phone number. Set a cookie `as_live=1` to see it as ruken.io shows it. [A smaller Ruken](smaller-ruken.md) lists what is hidden.

## Settings

None are needed. Email, texts, GitHub and the AI always use stand-ins on your own computer, and the feed uses its plain, public order. The age check, payments, error reports and visit counts are off without a key. To try one of those, put its key in a file named `.dev.vars`, which git ignores. [src/lib/server/root.ts](../src/lib/server/root.ts) names every key there is.

## Test it

| | |
|---|---|
| `pnpm lint` and `pnpm check` | Style, types, and the rules a computer can check |
| `bun test` | Everything that needs no database. It takes about two minutes |
| `pnpm test:pg` | What touches the database. Each test makes a database of its own and removes it |
| `pnpm build && pnpm stories` | Every screen in a real browser, at each size |
| `pnpm journeys` | What a person does from start to end |

`pnpm test:pg` and `pnpm journeys` need `TEST_DATABASE_URL`, such as `postgres://postgres:ruken@127.0.0.1:5432/postgres`. The journeys need one that nothing else uses, so make another database for them.

Give the tests a file to run only that. For the browser ones, run `pnpm exec playwright install chromium webkit` once. `--project='chromium*'` skips WebKit, Safari's engine. Stop `pnpm dev` before the journeys, because they use the same ports.

## Find your way around

- `src/routes/` holds the addresses. Each one is thin and calls a feature.
- `src/features/<name>/` holds one part of Ruken: its screens, rules and database reads. Other code reaches it only through `<name>.ts` and `<name>.browser.ts`, and imports only go one way. `tests/architecture.test.ts` checks both, and lists the order.
- `src/lib/ui/` holds the buttons, fields and cards every screen is built from, and `tokens.css` the colors and sizes.
- `src/lib/words/` holds everything Ruken says, one file for each language. [Languages](languages.md) says how the other seven are written.
- [Feature map](features.md): what a person can do, and the test that proves it.
- [Component map](map/README.md): what each screen is made of.
- [Rollback](rollback.md) and [Moving ruken.io](cutover.md) are for the people who run the real site.

Comments that say "spec" point at design papers that aren't public.
