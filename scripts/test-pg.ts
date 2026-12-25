// `pnpm test:pg`: every *.pg.ts file under tests/, run by Bun. Finding them here rather than with a shell's
// $(find …) works on every system, and finding none is a failure. Anything after the command goes to `bun test`.
import { spawnSync } from "node:child_process";
import { readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
// The first test database runs every migration, and the others are copies of it. Made here, it is ready before any test's
// time starts. Otherwise the four processes would each run every migration at the same moment, and keep only one.
if (process.env.TEST_DATABASE_URL) await (await startTestDatabase()).stop();
function run(args: string[], env = process.env) {
  const { status, error } = spawnSync(process.execPath, ["test", ...args], { stdio: "inherit", env });
  if (error) throw error;
  return status ?? 1;
}

const args = process.argv.slice(2);
const benchmark = "./tests/features/money/creator-budget.pg.ts";
function slow(file: string) {
  return file.startsWith("./tests/scripts/") || file === "./tests/api/v1-cli.pg.ts" ||
    file === "./tests/features/play/playing-now.pg.ts" || file === "./tests/features/money/play-days.pg.ts";
}

if (args.length) {
  process.exitCode = run(["--parallel=4", ...args]);
} else {
  // Bun reorders parallel files. Give its scheduler relative weights so migration rehearsals start early.
  const batch = files.filter(file => file !== benchmark);
  const timings = join(tmpdir(), `test-pg-${crypto.randomUUID()}.json`);
  const weights = Object.fromEntries(batch.map(file => [file.slice(2), slow(file) ? batch.length : 1]));
  writeFileSync(timings, JSON.stringify({ version: 1, files: weights }), { flag: "wx" });
  try {
    if (batch.length) process.exitCode = run(["--parallel=4", "--timings=" + timings, ...batch]);
  } finally {
    unlinkSync(timings);
  }
  // Measure latency with normal commit durability and no competing workers.
  if (!process.exitCode && files.includes(benchmark)) process.exitCode = run([benchmark], { ...process.env, PG_SYNC_COMMIT: "1" });
}
