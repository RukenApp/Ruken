// `pnpm test:pg`: every *.pg.ts file under tests/, run by Bun. Finding them here rather than with a shell's
// $(find …) works on every system, and finding none is a failure. Anything after the command goes to `bun test`.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { slashed } from "./paths.ts";

const files = readdirSync("tests", { recursive: true, encoding: "utf8" })
  .filter((name) => name.endsWith(".pg.ts"))
  .map((name) => "./tests/" + slashed(name))
  .sort();
if (files.length === 0) {
  console.error("test:pg: no *.pg.ts files under tests/");
  process.exit(1);
}
// Each file has databases of its own, so four processes share the files out. GitHub's machine has four processors.
const { status, error } = spawnSync(process.execPath, ["test", "--parallel=4", ...files, ...process.argv.slice(2)], { stdio: "inherit" });
if (error) throw error;
process.exit(status ?? 1);
