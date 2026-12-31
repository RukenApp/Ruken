<p align="center"><img src="src/features/pages/company/art/ruken-icon.png" width="96" alt="" /></p>

# Ruken

Swipe through clips of games, press Play, and play right there in the browser. Every maker gets a page for their games and links.

**[ruken.io](https://ruken.io)** is in private beta, for people 18 and older. Anyone can look around. A new account needs an invite, or a place on the wait list.

## Run it

You need Node 24, pnpm 10 and Docker (or a Postgres of your own).

```sh
docker run -d --name ruken-db -e POSTGRES_PASSWORD=ruken -p 127.0.0.1:5432:5432 postgres:16
pnpm install --frozen-lockfile
pnpm dev
```

Then open <http://localhost:4173>. It has made-up people and games, and needs no account anywhere. [Development](docs/development.md) says how to sign in there, run the tests and find your way around.

## What is where

| Folder | What it holds |
|---|---|
| `src/` | The website: SvelteKit on a Cloudflare Worker |
| `packages/ruken/` | [`@ruken/cli`](https://www.npmjs.com/package/@ruken/cli), Ruken from a terminal |
| `static/kit.js` | The kit a game uses for achievements, saves and scores |
| `apps/desktop/`, `apps/phone/` | The computer and phone apps |
| `cloudflare/` | The Workers beside the website, such as the clip encoder |
| `prisma/` | The database |
| `docs/` | [What Ruken does and the test for each part](docs/features.md), [the screens](docs/map/README.md) and the runbooks |

The part that decides the order of the feed is private, so nobody can game it. Without it the feed uses a plain, public order.

## Help and problems

- Something on ruken.io: [write to us](https://ruken.io/contact). You don't need an account.
- A bug in the code: [open an issue](https://github.com/RukenApp/Ruken/issues/new/choose).
- A security problem: [tell us privately](SECURITY.md), never in an issue.

We read every bug report. We don't take code from outside yet: [Contributing](CONTRIBUTING.md) says why.

## License

Ruken's source is open to read, but it isn't "open source".

- **Ruken** is under the [Functional Source License](LICENSE.md) (FSL-1.1-ALv2). You can read, run, change and share it for anything but a product that competes with Ruken. Each version becomes Apache 2.0 two years after it came out.
- **The command line tool** (`packages/ruken/`) and **the kit for games** (`static/kit.js`) are under the [MIT license](packages/ruken/LICENSE). Use them however you like.

The name Ruken, its logo, and the games, clips and pictures people put on it aren't part of either license. [ruken.io/licenses](https://ruken.io/licenses) lists the code and fonts other people made that Ruken uses. Other companies' names and logos belong to them.
