// `pnpm dev`: Ruken on this computer, with made-up people and games (docs/development.md). It builds the app and serves it as the
// journeys do, in the Workers runtime the real site runs in, with a local bucket and nothing of the live site's. A change needs it run again;
// `pnpm storybook` shows a screen's changes at once.
import { spawn, spawnSync } from "node:child_process";
import { GAMES_PORT, LOCAL_PASS_SECRET } from "../tests/support/games-gate.ts";
import { checkTarget } from "./seed-preview.ts";

const PORT = 4173;
const url = process.env.DATABASE_URL ?? "postgres://postgres:ruken@127.0.0.1:5432/postgres";
const env = {
  ...process.env,
  DATABASE_URL: url,
  DIRECT_DATABASE_URL: url,
  TEST_DATABASE_URL: url,
  CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: url,
};
const target = checkTarget(env);
if (!target.ok || !target.local) {
  console.error("This only runs on a database on this computer. " + (target.ok ? "" : target.why));
  process.exit(1);
}

for (const step of ["prisma migrate deploy", "pnpm build:app", "node tests/support/local-bucket.ts"]) {
  const { status } = spawnSync("pnpm", ["exec", ...step.replace(/^pnpm /, "pnpm run ").split(" ")], {
    env,
    stdio: "inherit",
  });
  if (status !== 0) {
    console.error(`"${step}" didn't finish. Is Postgres running? docs/development.md says how to start it.`);
    process.exit(status ?? 1);
  }
}

const vars = {
  JOBS_SECRET: "local-journeys-only",
  PLAY_PASS_SECRET: LOCAL_PASS_SECRET,
  GAME_ADDRESS_PATTERN: `http://localhost:${GAMES_PORT}/{name}`,
  SITE_ORIGIN: `http://localhost:${PORT}`,
};
const running = [
  spawn("node", ["tests/support/games-gate.ts"], { env, stdio: "inherit" }),
  spawn(
    "pnpm",
    [
      ...["exec", "wrangler", "dev", "cloudflare/worker.ts", "--local", "--port", String(PORT)],
      ...["--persist-to", ".wrangler/journeys"],
      ...Object.entries(vars).flatMap(([name, value]) => ["--var", `${name}:${value}`]),
    ],
    { env, stdio: "inherit" },
  ),
];
const stop = () => running.forEach(one => one.kill());
for (const one of running) one.on("exit", stop);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, stop);
