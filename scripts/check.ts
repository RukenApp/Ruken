import { spawnSync } from "node:child_process";

// Give only the checker room for the full project on CI.
const { error, signal, status } = spawnSync(
  process.execPath,
  [
    "--max-old-space-size=6144",
    "node_modules/svelte-check/bin/svelte-check",
    "--tsconfig",
    "./tsconfig.json",
    "--fail-on-warnings",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
if (error) throw error;
if (signal) process.kill(process.pid, signal);
else process.exitCode = status ?? 1;
