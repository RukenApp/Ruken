// `pnpm test:pg`: every *.pg.ts file under tests/, run by Bun. Finding them here rather than with a shell's
// $(find …) works on every system, and finding none is a failure. Anything after the command goes to `bun test`.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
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
// Each file has databases of its own, so four processes share the files out. GitHub's machine has four processors.
const { status, error } = spawnSync(process.execPath, ["test", "--parallel=4", ...files, ...process.argv.slice(2)], { stdio: "inherit" });
if (error) throw error;
process.exit(status ?? 1);
