// Builds the app that `test:app` drives. Its No connection page may ask the stand-in on this computer, which a release's may not.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const folder = resolve(import.meta.dirname, "../src-tauri");
const { app } = JSON.parse(readFileSync(resolve(folder, "tauri.conf.json"), "utf8"));
const csp = app.security.csp.replace("connect-src https://ruken.io", "connect-src http://localhost:*");
const { status } = spawnSync("cargo", ["build", "--locked"], {
  cwd: folder,
  stdio: "inherit",
  env: { ...process.env, TAURI_CONFIG: JSON.stringify({ app: { security: { csp } } }) },
});
process.exitCode = status ?? 1;
