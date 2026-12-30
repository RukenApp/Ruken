import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import worker from "../../cloudflare/games/worker.ts";
import { makePass, newPassId } from "../../src/features/play/pass.ts";
import type { R2Bucket } from "../../src/lib/files/r2-store.ts";
import { readJsonc } from "../support/jsonc.ts";

// The game gate is a second Worker, so a game's files never come from Ruken's own address (design 7.3). These tests
// read the files that make it one, as text, so a change that gives it a route, a variable, a database or a real
// address fails here first.

const read = (path: string) => readFileSync(path, "utf8");

interface GateConfig {
  name?: string;
  main?: string;
  compatibility_flags?: string[];
  workers_dev?: boolean;
  preview_urls?: boolean;
  r2_buckets?: Record<string, unknown>[];
  [key: string]: unknown;
}

const CONFIG = "cloudflare/games/wrangler.jsonc";
const config = () => readJsonc(CONFIG) as GateConfig;

describe("the gate's wrangler.jsonc", () => {
  it("is the Worker ruken-games, run from worker.ts", () => {
    expect(config().name).toBe("ruken-games");
    expect(config().main).toBe("worker.ts");
  });

  it("asks for Node's crypto, which checking a play pass needs", () => {
    expect(config().compatibility_flags).toContain("nodejs_compat");
  });

  // The games domain's route, given on the command line, is its only address: no free address beside it.
  it("has no free address and no preview addresses: it answers only on the games domain's route", () => {
    expect(config().workers_dev).toBe(false);
    expect(config().preview_urls).toBe(false);
  });

  it("reads the one bucket the site writes to", () => {
    expect(config().r2_buckets).toEqual([{ binding: "GAME_FILES", bucket_name: "ruken-games" }]);
  });

  it("holds no variable, no route and no database: those are the Owner's, or the site's", () => {
    for (const key of ["vars", "route", "routes", "hyperdrive"]) expect(config()).not.toHaveProperty(key);
  });

  it("names no real address: the repository is public and the games domain is the Owner's", () => {
    // The schema's own line is the one place a web address may sit.
    const withoutSchema = read(CONFIG).replace(/^.*\$schema.*$/m, "");
    expect(withoutSchema).not.toContain("https://");
    expect(withoutSchema).not.toMatch(/[a-z0-9-]+\.(com|net|org|io|dev|gg|games)\b/);
  });
});

describe("the gate's worker.ts", () => {
  // play.ts, the feature's entry, brings the database with it, and this Worker has none.
  it("imports the gate and the R2 store directly, and nothing else", () => {
    const source = read("cloudflare/games/worker.ts");
    const imports = [...source.matchAll(/^import [^;]*? from "(.*)";$/gm)].map(match => match[1]);
    expect(imports.sort()).toEqual(["../../src/features/play/gate.ts", "../../src/lib/files/r2-store.ts"]);
  });

  // On a local run (the path-form browser test) the game is in the path; the setting says which host that is.
  it("reads PATH_HOST and hands it to the gate as pathHost", () => {
    const source = read("cloudflare/games/worker.ts");
    expect(source).toMatch(/PATH_HOST\??:\s*string/);
    expect(source).toContain("pathHost");
  });
});

it("serves the seed over HTTP through the local Worker and its own R2 bucket", () => {
  execFileSync("node", ["tests/features/play/local-gate.ts"], { stdio: "inherit" });
}, 60_000);

it("allows only this account's PR apps to frame the preview, even with a valid pass", async () => {
  const preview = readJsonc("cloudflare/games/preview.wrangler.jsonc") as GateConfig & {
    vars: { PATH_HOST: string; PREVIEW_ANCESTOR: string };
  };
  expect(preview.name).toBe("ruken-preview-games");
  expect(preview.r2_buckets).toEqual([{ binding: "GAME_FILES", bucket_name: "ruken-preview-games" }]);
  const secret = "test-only";
  const pass = makePass(
    {
      id: newPassId(),
      game: "aaaaaaaaaa",
      pull: "p1",
      connect: [],
      expiresAtMs: Date.now() + 60_000,
    },
    secret,
  );
  const url = `https://ruken-preview-games.ruken-beta.workers.dev/g-aaaaaaaaaa/${pass}/`;
  const env = {
    ...preview.vars,
    PLAY_PASS_SECRET: secret,
    GAME_FILES: {
      head: async () => ({ size: 1, httpEtag: '"abc"' }),
      get: async () => ({ size: 1, httpEtag: '"abc"', body: new Response("x").body }),
    } as unknown as R2Bucket,
  };
  const valid = "https://pr-121-ruken-preview.ruken-beta.workers.dev";
  const frame = await worker.fetch(new Request(url, { headers: { referer: valid + "/" } }), env);
  expect(frame.status).toBe(200);
  expect(frame.headers.get("content-security-policy")).toBe(`frame-ancestors ${valid}; connect-src 'self' blob: data:`);
  expect(frame.headers.get("referrer-policy")).toBe("no-referrer");
  expect(frame.headers.has("access-control-allow-origin")).toBe(false);
  expect(await frame.text()).toBe("x");

  for (const [headers, allowed] of [
    [{ referer: valid + "/play/star" }, valid],
    [{ origin: valid }, valid],
    [{ origin: valid.replace("ruken-beta", "other") }, "'none'"],
    [{ origin: valid.replace("121", "x") }, "'none'"],
    [{ origin: valid.replace("https:", "http:") }, "'none'"],
    [{ referer: valid + ".example.org/" }, "'none'"],
    [{ origin: "null" }, "'none'"],
    [{}, "'none'"],
  ] as const) {
    const response = await worker.fetch(new Request(url + "index.html", { method: "HEAD", headers }), env);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toBe(
      `frame-ancestors ${allowed}; connect-src 'self' blob: data:`,
    );
    expect(response.headers.get("access-control-allow-origin")).toBe(allowed === "'none'" ? null : allowed);
    expect(response.headers.get("vary")).toBe("Origin, Referer");
  }
  expect((await worker.fetch(new Request(url), { ...env, PLAY_PASS_SECRET: undefined })).status).toBe(403);
});

it("uses the app preview's credential gate and requires an explicit production route", () => {
  type Step = { name?: string; if?: string; run?: string; env?: Record<string, string> };
  function deployStep(workflow: string) {
    const doc = Bun.YAML.parse(read(`.github/workflows/${workflow}.yml`)) as {
      jobs: Record<string, { steps: Step[] }>;
    };
    const steps = doc.jobs[workflow]!.steps;
    const games = steps.filter(step => step.run?.includes("cloudflare/games/"));
    expect(games).toHaveLength(1);
    return { games: games[0]!, steps };
  }
  const { games: preview } = deployStep("preview");
  expect(preview.if).toBe("steps.ready.outputs.make == 'true' && steps.build.outputs.app == 'true'");
  expect(preview.env?.CLOUDFLARE_API_TOKEN).toBe("${{ secrets.CLOUDFLARE_PREVIEW_TOKEN }}");
  expect(preview.run).toContain("deploy --config cloudflare/games/preview.wrangler.jsonc");
  const { games: production, steps } = deployStep("deploy");
  expect(production.if).toBeUndefined();
  expect(production.env?.GAMES_ROUTE).toBe("${{ secrets.GAMES_ROUTE }}");
  const names = steps.map(step => step.name);
  const health = names.indexOf("Check /health");
  expect(health).toBeGreaterThanOrEqual(0);
  expect(steps.indexOf(production)).toBeGreaterThan(health);
  expect(steps.indexOf(production)).toBeLessThan(names.indexOf("How to roll back"));

  const run = (env: Record<string, string>) =>
    execFileSync("bash", ["-c", 'pnpm() { echo "$*"; }\n' + production.run], { env, encoding: "utf8" }).trim();
  expect(run({})).toBe("GAMES_ROUTE is not set; skipping ruken-games deploy.");
  const route = "https://*.games.test/*";
  const output = run({ GAMES_ROUTE: route, CLOUDFLARE_API_TOKEN: "test", CLOUDFLARE_ACCOUNT_ID: "test" });
  const lines = output.split("\n");
  const mask = lines.indexOf("::add-mask::games.test");
  expect(mask).toBeGreaterThanOrEqual(0);
  const deploy = lines.indexOf(`exec wrangler deploy --config cloudflare/games/wrangler.jsonc --route ${route}`);
  expect(deploy).toBeGreaterThan(mask);
});
