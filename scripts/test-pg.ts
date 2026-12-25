// `pnpm test:pg`: every *.pg.ts file under tests/, run by Bun. Finding them here rather than with a shell's
// $(find …) works on every system, and finding none is a failure. Anything after the command goes to `bun test`.
import { spawnSync } from "node:child_process";
import { readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { startTestDatabase } from "../tests/features/accounts/database.ts";
import { slashed } from "./paths.ts";

const files = readdirSync("tests", { recursive: true, encoding: "utf8" })
  .filter((name) => name.endsWith(".pg.ts"))
  .map((name) => "./tests/" + slashed(name))
  .sort();
if (files.length === 0) {
  console.error("test:pg: no *.pg.ts files under tests/");
  process.exit(1);
}

if (process.env.CI === "true" && process.env.TEST_DATABASE_URL) {
  const admin = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  try {
    await admin.connect();
    await admin.query("ALTER SYSTEM SET max_wal_size = '4GB'");
    await admin.query("ALTER SYSTEM SET checkpoint_timeout = '30min'");
    await admin.query("ALTER SYSTEM SET checkpoint_completion_target = 0.9");
    await admin.query("SELECT pg_reload_conf()");
  } catch {
    // Non-superuser Postgres environments keep their defaults.
  } finally {
    await admin.end().catch(() => {});
  }
}

// The first test database runs every migration, and the others are copies of it. Made here, it is ready before any test's
// time starts. Otherwise the workers would each run every migration at the same moment, and keep only one.
if (process.env.TEST_DATABASE_URL) await (await startTestDatabase()).stop();
function run(args: string[], env = process.env) {
  const { status, error } = spawnSync(process.execPath, ["test", ...args], { stdio: "inherit", env });
  if (error) throw error;
  return status ?? 1;
}

const args = process.argv.slice(2);
const benchmark = "./tests/features/money/creator-budget.pg.ts";
// Approximate seconds on Linux CI, so Bun starts the longest files first.
const WEIGHTS: Record<string, number> = {
  "./tests/features/money/creator-lines.pg.ts": 270,
  "./tests/features/money/looks.pg.ts": 250,
  "./tests/scripts/seed.pg.ts": 165,
  "./tests/features/staff/presses.pg.ts": 140,
  "./tests/features/staff/child-safety.pg.ts": 140,
  "./tests/features/money/leaving.pg.ts": 130,
  "./tests/features/money/adds-up.pg.ts": 50,
  "./tests/features/staff/payday-room.pg.ts": 50,
  "./tests/features/looks/files.pg.ts": 50,
  "./tests/features/staff/sign-in.pg.ts": 45,
  "./tests/features/staff/gate.pg.ts": 45,
  "./tests/api/v1-cli.pg.ts": 45,
  "./tests/features/staff/team.pg.ts": 40,
  "./tests/features/money/sending.pg.ts": 35,
  "./tests/features/play/playing-now.pg.ts": 30,
  "./tests/features/money/play-days.pg.ts": 30,
};
const weight = (file: string) => WEIGHTS[file] ?? (file.startsWith("./tests/scripts/") ? 40 : 5);

if (args.length) {
  const sync = !process.env.PG_SYNC_COMMIT && args.some(arg => arg.includes("creator-budget.pg.ts"));
  process.exitCode = run(["--parallel=4", ...args], sync ? { ...process.env, PG_SYNC_COMMIT: "1" } : process.env);
} else {
  // Bun reorders parallel files. Give its scheduler relative weights so migration rehearsals start early.
  const batch = files.filter(file => file !== benchmark);
  const timings = join(tmpdir(), `test-pg-${crypto.randomUUID()}.json`);
  const weights = Object.fromEntries(batch.map(file => [file.slice(2), weight(file)]));
  writeFileSync(timings, JSON.stringify({ version: 1, files: weights }), { flag: "wx" });
  try {
    if (batch.length) process.exitCode = run(["--parallel=4", "--timings=" + timings, ...batch]);
  } finally {
    unlinkSync(timings);
  }
  // Measure latency with normal commit durability and no competing workers.
  if (!process.exitCode && files.includes(benchmark)) process.exitCode = run([benchmark], { ...process.env, PG_SYNC_COMMIT: "1" });
}
