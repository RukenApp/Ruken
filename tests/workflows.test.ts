// The workflows' own tests (slice 1 unit A: spec criteria 6, 7 and 8). The shape checks read the YAML; the behaviour
// checks run a step's own shell script, taken out of the workflow file, in a scratch folder with stand-in commands
// (gh, curl, psql) on the PATH, so a test fails when the step's logic is wrong, not only when its words change.
import { describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = resolve(import.meta.dir, "..");
const WORKFLOWS = join(ROOT, ".github/workflows");

type Step = { name?: string; id?: string; run?: string; uses?: string; if?: string; env?: Record<string, string> };
type Job = {
  name?: string;
  needs?: string[] | string;
  steps: Step[];
  container?: { image: string };
  services?: Record<string, { image: string }>;
  strategy?: { matrix: Record<string, unknown> };
  environment?: string | { name: string; url?: string };
  permissions?: Record<string, string>;
  if?: string;
  "runs-on": string;
};
type Workflow = {
  on: {
    workflow_run?: unknown;
    workflow_dispatch?: { inputs: Record<string, { required: boolean }> };
    schedule?: { cron: string }[];
  };
  jobs: Record<string, Job>;
  concurrency?: { "cancel-in-progress": boolean };
};

const load = (file: string): Workflow => Bun.YAML.parse(readFileSync(join(WORKFLOWS, file), "utf8")) as Workflow;
const ci = load("ci.yml");
const preview = load("preview.yml");
const deploy = load("deploy.yml");
const uptime = load("uptime.yml");

const jobOf = (wf: Workflow, name: string): Job => {
  const found = wf.jobs[name];
  if (!found) throw new Error(`no job "${name}"`);
  return found;
};

const step = (job: Job, name: string): Step => {
  const found = job.steps.find((s) => s.name === name || s.id === name);
  if (!found) throw new Error(`no step "${name}" in ${job.name}`);
  return found;
};

// Runs a step's script with bash in `cwd`, with `bin` (stand-in commands) first on the PATH.
function runStep(script: string, cwd: string, env: Record<string, string> = {}, bin?: string) {
  const out = join(cwd, ".github-output");
  writeFileSync(out, "");
  const result = spawnSync("bash", ["-e", "-c", script], {
    cwd,
    encoding: "utf8",
    env: { PATH: `${bin ? `${bin}:` : ""}${process.env.PATH}`, HOME: cwd, GITHUB_OUTPUT: out, ...env },
  });
  const outputs = Object.fromEntries(
    readFileSync(out, "utf8")
      .split("\n")
      .filter((l) => l.includes("="))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
  );
  return { code: result.status, stdout: result.stdout + result.stderr, outputs };
}

const scratch = () => mkdtempSync(join(tmpdir(), "ruken-wf-"));
function fakeBin(dir: string, commands: Record<string, string>) {
  const bin = join(dir, ".bin");
  mkdirSync(bin, { recursive: true });
  for (const [name, body] of Object.entries(commands)) {
    writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  }
  return bin;
}

const APP_JOBS = ["postgres", "journeys", "journeys-webkit"] as const;

describe("ci.yml: the app's jobs", () => {
  test("journeys run Chromium in 6 pieces inside the Playwright image pinned by digest, the same as the stories", () => {
    const job = jobOf(ci, "journeys");
    expect(job.name).toBe("journeys (chromium ${{ matrix.piece }}/6)");
    expect(job.strategy?.matrix.piece).toEqual([1, 2, 3, 4, 5, 6]);
    expect(job.container?.image).toMatch(/^mcr\.microsoft\.com\/playwright@sha256:[0-9a-f]{64}/);
    expect(job.container?.image).toBe(jobOf(ci, "stories").container!.image);
    expect(step(job, "Run the journeys").run).toContain(`pnpm journeys --project='chromium*' --shard="$PIECE/6"`);
  });

  test("WebKit runs on a Mac runner, all its layouts", () => {
    const job = jobOf(ci, "journeys-webkit");
    expect(job.name).toBe("journeys (webkit)");
    expect(job["runs-on"]).toMatch(/^macos-/);
    expect(step(job, "Run the journeys").run).toContain(`pnpm journeys --project='webkit*'`);
  });

  test("every app job has a Postgres 16 to talk to", () => {
    expect(jobOf(ci, "postgres").services?.postgres?.image).toBe("postgres:16");
    expect(jobOf(ci, "journeys").services?.postgres?.image).toBe("postgres:16");
    // A Mac runner has no service containers, so its Postgres 16 is installed and started by a step.
    expect(step(jobOf(ci, "journeys-webkit"), "Start Postgres 16").run).toContain("postgresql@16");
    expect(step(jobOf(ci, "postgres"), "Run the database tests").run).toContain("pnpm test:pg");
  });

  for (const name of APP_JOBS) {
    describe(`${name}: is there an app yet?`, () => {
      const guard = step(jobOf(ci, name), "app").run!;
      test("no wrangler.jsonc: nothing to run, and it passes", () => {
        const dir = scratch();
        const r = runStep(guard, dir);
        expect(r.code).toBe(0);
        expect(r.outputs.has).toBe("false");
        expect(r.stdout).toContain("nothing to run");
      });
      test("wrangler.jsonc without tests/journeys/: fails", () => {
        const dir = scratch();
        writeFileSync(join(dir, "wrangler.jsonc"), "{}");
        const r = runStep(guard, dir);
        expect(r.code).not.toBe(0);
        expect(r.stdout).toContain("tests/journeys/");
      });
      test("wrangler.jsonc and tests/journeys/: runs", () => {
        const dir = scratch();
        writeFileSync(join(dir, "wrangler.jsonc"), "{}");
        mkdirSync(join(dir, "tests/journeys"), { recursive: true });
        const r = runStep(guard, dir);
        expect(r.code).toBe(0);
        expect(r.outputs.has).toBe("true");
      });
      test("only notes changed: nothing to run, even with an app", () => {
        const dir = scratch();
        writeFileSync(join(dir, "wrangler.jsonc"), "{}");
        mkdirSync(join(dir, "tests/journeys"), { recursive: true });
        const r = runStep(guard, dir, { NOTES_ONLY: "true" });
        expect(r.code).toBe(0);
        expect(r.outputs.has).toBe("false");
      });
      test("every later step waits on the answer", () => {
        for (const s of jobOf(ci, name).steps.slice(jobOf(ci, name).steps.findIndex((s) => s.id === "app") + 1)) {
          expect(s.if ?? "").toContain("steps.app.outputs.has == 'true'");
        }
      });
    });
  }
});

describe("ci.yml: sized runs (this-repo's notes list)", () => {
  const script = step(jobOf(ci, "scope"), "Which files changed?").run!;
  const ghWith = (files: string[]) => ({
    gh: `if [[ "$*" == *"&page=1 "* ]]; then printf '%s\\n' ${files.map((f) => `'${f}'`).join(" ")}; fi`,
  });
  const scope = (files: string[], event = "pull_request") => {
    const dir = scratch();
    return runStep(script, dir, { EVENT: event, NUMBER: "7", GITHUB_REPOSITORY: "o/r" }, fakeBin(dir, ghWith(files)));
  };
  test("only notes: notes-only", () => {
    expect(scope(["README.md", "docs/superpowers/plan.md", ".claude/skills/x/SKILL.md", "docs/a.txt"]).outputs["notes-only"]).toBe("true");
  });
  test("any code, workflow or a .md the product ships: everything runs", () => {
    expect(scope(["README.md", "src/app.html"]).outputs["notes-only"]).toBe("false");
    expect(scope(["docs/x.md", ".github/workflows/ci.yml"]).outputs["notes-only"]).toBe("false");
    expect(scope(["src/lib/words/notes.md"]).outputs["notes-only"]).toBe("false");
  });
  test("a push to main or the merge queue runs everything", () => {
    expect(scope(["README.md"], "push").outputs["notes-only"]).toBe("false");
    expect(scope(["README.md"], "merge_group").outputs["notes-only"]).toBe("false");
  });
  test("no answer from GitHub: everything runs", () => {
    const dir = scratch();
    const r = runStep(script, dir, { EVENT: "pull_request", NUMBER: "7", GITHUB_REPOSITORY: "o/r" }, fakeBin(dir, { gh: "exit 1" }));
    expect(r.outputs["notes-only"]).toBe("false");
  });
});

describe("ci.yml: the gate collects every job", () => {
  const gate = jobOf(ci, "gate");
  const needs = gate.needs as string[];
  const run = step(gate, "Every check passed").run!;
  test("every other job is in the gate's needs", () => {
    expect(needs.sort()).toEqual(Object.keys(ci.jobs).filter((j) => j !== "gate").sort());
  });
  test("each app job's result is checked, and re-read on an edit", () => {
    for (const env of ["POSTGRES", "JOURNEYS", "JOURNEYS_WEBKIT", "SCOPE"]) {
      expect(run).toContain(`test "$${env}" = "success"`);
    }
    expect(step(gate, "Every check passed").env!.POSTGRES).toBe("${{ needs.postgres.result }}");
    expect(step(gate, "Every check passed").env!.JOURNEYS).toBe("${{ needs.journeys.result }}");
    expect(step(gate, "Every check passed").env!.JOURNEYS_WEBKIT).toBe("${{ needs.journeys-webkit.result }}");
    expect(run).toContain("postgres");
    for (const n of [1, 2, 3, 4, 5, 6]) expect(run).toContain(`"journeys (chromium ${n}/6)"`);
    expect(run).toContain(`"journeys (webkit)"`);
  });
});

describe("preview.yml: the app with the catalogue", () => {
  const job = jobOf(preview, "preview");
  test("with an app: build, migrate and seed the preview branch, then upload the app config", () => {
    const build = step(job, "Build what the preview shows").run!;
    expect(build).toContain("wrangler.jsonc");
    expect(build).toContain("cloudflare/preview/site/catalogue/");
    const migrate = step(job, "Migrate and seed the preview database");
    expect(migrate.env!.DIRECT_DATABASE_URL).toBe("${{ secrets.PREVIEW_DIRECT_DATABASE_URL }}");
    expect(migrate.run).toContain("prisma migrate deploy");
    expect(migrate.run).toContain("seed:preview");
    expect(step(job, "upload").run).toContain('--config "$CONFIG"');
  });
  test("the seed runs only when the script exists", () => {
    const run = step(job, "Migrate and seed the preview database").run!;
    const dir = scratch();
    const bin = fakeBin(dir, { pnpm: 'echo "pnpm $*" >> calls.log' });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ scripts: {} }));
    runStep(run, dir, { DIRECT_DATABASE_URL: "postgres://x" }, bin);
    expect(readFileSync(join(dir, "calls.log"), "utf8")).not.toContain("seed:preview");
    writeFileSync(join(dir, "package.json"), JSON.stringify({ scripts: { "seed:preview": "x" } }));
    writeFileSync(join(dir, "calls.log"), "");
    runStep(run, dir, { DIRECT_DATABASE_URL: "postgres://x" }, bin);
    const calls = readFileSync(join(dir, "calls.log"), "utf8");
    expect(calls.indexOf("migrate deploy")).toBeLessThan(calls.indexOf("seed:preview"));
  });
  test("no preview database address: the step stops and says so", () => {
    const run = step(job, "Migrate and seed the preview database").run!;
    const dir = scratch();
    const r = runStep(run, dir, { DIRECT_DATABASE_URL: "" }, fakeBin(dir, { pnpm: "true" }));
    expect(r.code).not.toBe(0);
    expect(r.stdout).toContain("PREVIEW_DIRECT_DATABASE_URL");
  });
  test("the app config binds the preview's own database, bucket and media, and nothing of production", () => {
    const text = readFileSync(join(ROOT, "cloudflare/preview/app.wrangler.jsonc"), "utf8");
    const config = Bun.JSONC.parse(text) as Record<string, unknown>;
    expect(config.name).toBe("ruken-preview");
    expect(config.main).toBe("../worker.ts");
    expect(config.assets).toEqual({ binding: "ASSETS", directory: "./site" });
    expect(config.hyperdrive).toEqual([{ binding: "HYPERDRIVE", id: "263c7772ae634c6ba022b4950d0cd689" }]);
    expect(config.r2_buckets).toEqual([{ binding: "GAME_FILES", bucket_name: "ruken-preview-games" }]);
    expect(config.media).toEqual({ binding: "MEDIA" });
    for (const key of ["routes", "route", "triggers", "services", "durable_objects", "containers", "env"]) {
      expect(config[key]).toBeUndefined();
    }
  });
});

describe("deploy.yml", () => {
  test("runs after CI on main, or by hand with a rollback, one at a time and never cancelled", () => {
    expect(deploy.on.workflow_run).toEqual({ workflows: ["CI"], types: ["completed"], branches: ["main"] });
    expect(deploy.on.workflow_dispatch?.inputs.rollback?.required).toBe(false);
    expect(deploy.concurrency?.["cancel-in-progress"]).toBe(false);
  });
  test("only a green push on main of this repository deploys", () => {
    const cond = jobOf(deploy, "target").if!;
    for (const part of ["workflow_run.event == 'push'", "conclusion == 'success'", "head_repository.full_name == github.repository"]) {
      expect(cond).toContain(part);
    }
  });
  test("the deploy and rollback jobs run only when the target job says so, in the production environment", () => {
    expect(jobOf(deploy, "deploy").if).toContain("needs.target.outputs.deploy == 'true'");
    expect(jobOf(deploy, "rollback").if).toContain("needs.target.outputs.rollback != ''");
    for (const j of [jobOf(deploy, "deploy"), jobOf(deploy, "rollback")]) {
      expect((j.environment as { name: string }).name).toBe("production");
    }
  });
  test("migrations are checked, then applied, then the Worker deploys, then /health is called", () => {
    const names = jobOf(deploy, "deploy").steps.map((s) => s.name);
    const order = ["Check the migrations", "Apply the migrations", "Deploy the Worker", "Check /health"].map((n) => names.indexOf(n));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(step(jobOf(deploy, "deploy"), "Check the migrations").run).toContain("prisma migrate status");
    expect(step(jobOf(deploy, "deploy"), "Apply the migrations").run).toContain("prisma migrate deploy");
    expect(step(jobOf(deploy, "deploy"), "Deploy the Worker").run).toContain("wrangler deploy --env production");
    expect(step(jobOf(deploy, "rollback"), "Roll back").run).toMatch(/wrangler(@4)? rollback "\$VERSION"/);
  });

  describe("the target", () => {
    const script = step(jobOf(deploy, "target"), "target").run!;
    const pick = (env: Record<string, string>, files: string[] = ["wrangler.jsonc"]) => {
      const dir = scratch();
      // GitHub stand-in: the tip of main, whether wrangler.jsonc is on main at the tip, and the tip's CI run.
      const gh = [
        'if [[ "$*" == *commits/main* ]]; then echo "$TIP"',
        'elif [[ "$*" == *contents/wrangler.jsonc* ]]; then [ "$HAS_WRANGLER" = 1 ]',
        'else echo "$RUNS"; fi',
      ].join("\n");
      const has = files.includes("wrangler.jsonc") ? "1" : "0";
      return runStep(script, dir, { GITHUB_REPOSITORY: "o/r", HAS_WRANGLER: has, ...env }, fakeBin(dir, { gh }));
    };
    test("no wrangler.jsonc on main: nothing to deploy, and it passes", () => {
      const r = pick({ EVENT: "workflow_run", RUN_SHA: "aaa", TIP: "aaa" }, []);
      expect(r.code).toBe(0);
      expect(r.outputs.deploy).toBe("false");
      expect(r.stdout).toContain("nothing to deploy");
    });
    test("the tip of main whose CI just passed deploys", () => {
      const r = pick({ EVENT: "workflow_run", RUN_SHA: "aaa", TIP: "aaa" });
      expect(r.outputs.deploy).toBe("true");
      expect(r.outputs.sha).toBe("aaa");
    });
    test("main moved on and its run is not green yet: skip, the newer run decides", () => {
      const r = pick({ EVENT: "workflow_run", RUN_SHA: "aaa", TIP: "bbb", RUNS: "in_progress " });
      expect(r.outputs.deploy).toBe("false");
    });
    test("main moved on and its run is green: deploy the tip", () => {
      const r = pick({ EVENT: "workflow_run", RUN_SHA: "aaa", TIP: "bbb", RUNS: "completed success" });
      expect(r.outputs.deploy).toBe("true");
      expect(r.outputs.sha).toBe("bbb");
    });
    test("a rollback by hand names the version and deploys nothing", () => {
      const r = pick({ EVENT: "workflow_dispatch", ROLLBACK: "0f2c6a1e-1111-4222-8333-944445555666", TIP: "bbb" });
      expect(r.outputs.rollback).toBe("0f2c6a1e-1111-4222-8333-944445555666");
      expect(r.outputs.deploy).toBe("false");
    });
    test("a rollback that is not a version id is refused", () => {
      const r = pick({ EVENT: "workflow_dispatch", ROLLBACK: "latest; rm -rf /", TIP: "bbb" });
      expect(r.code).not.toBe(0);
    });
  });

  // V1's live check waited for the new version to be at 100% before looking at the site, so an ok from the version
  // before it never passes the check (review of PR 85, finding 1).
  for (const [jobName, label] of [["deploy", "deploy"], ["rollback", "rollback"]] as const) {
    describe(`${label}: /health waits for the version to be live`, () => {
      const healthStep = step(jobOf(deploy, jobName), "Check /health");
      const check = (statusLine: string, healthy = true) => {
        const dir = scratch();
        const bin = fakeBin(dir, {
          wrangler: `echo "${statusLine}"`,
          curl: healthy ? `echo '{"ok":true,"db":"ok"}'` : `echo '{"ok":false,"db":"failed"}'`,
          sleep: "true",
        });
        const env = { URL: "https://ruken.example.workers.dev", VERSION: "0f2c6a1e-1111-4222-8333-944445555666", WAIT_SECONDS: "0", WRANGLER: "wrangler" };
        return runStep(healthStep.run!, dir, env, bin);
      };
      test("names the wrangler command and the Cloudflare keys it needs", () => {
        expect(healthStep.env!.WRANGLER).toMatch(/wrangler/);
        expect(healthStep.env!.CLOUDFLARE_API_TOKEN).toBe("${{ secrets.CLOUDFLARE_API_TOKEN }}");
        expect(healthStep.run).toContain("deployments status --name ruken");
      });
      test("/health ok but another version at 100%: fails", () => {
        const r = check("(100%) 99999999-1111-4222-8333-944445555666");
        expect(r.code).not.toBe(0);
        expect(r.stdout).toContain("100%");
      });
      test("this version at 100% and /health ok: passes", () => {
        expect(check("(100%) 0f2c6a1e-1111-4222-8333-944445555666").code).toBe(0);
      });
      test("this version at 100% but /health not ok: fails", () => {
        expect(check("(100%) 0f2c6a1e-1111-4222-8333-944445555666", false).code).not.toBe(0);
      });
    });
  }

  describe("the migration check", () => {
    const script = step(jobOf(deploy, "deploy"), "Check the migrations").run!;
    const check = (local: string[], rows: string[]) => {
      const dir = scratch();
      for (const m of local) mkdirSync(join(dir, "prisma/migrations", m), { recursive: true });
      writeFileSync(join(dir, "prisma/migrations/migration_lock.toml"), "");
      writeFileSync(join(dir, "rows"), rows.join("\n"));
      const bin = fakeBin(dir, { psql: `cat "${dir}/rows"`, pnpm: 'echo "prisma said its piece"' });
      return runStep(script, dir, { DIRECT_DATABASE_URL: "postgres://x" }, bin);
    };
    test("everything applied: nothing to apply", () => {
      const r = check(["20261101_a", "20261102_b"], ["20261101_a applied", "20261102_b applied"]);
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("nothing to apply");
    });
    test("new migrations after the last applied one are expected", () => {
      const r = check(["20261101_a", "20261103_c"], ["20261101_a applied"]);
      expect(r.code).toBe(0);
      expect(r.stdout).toContain("20261103_c");
    });
    test("drift: applied in the database but not here: stops", () => {
      const r = check(["20261101_a"], ["20261101_a applied", "20261102_b applied"]);
      expect(r.code).not.toBe(0);
      expect(r.stdout).toContain("20261102_b");
    });
    test("a failed migration in the database: stops", () => {
      const r = check(["20261101_a", "20261102_b"], ["20261101_a applied", "20261102_b failed"]);
      expect(r.code).not.toBe(0);
    });
    test("a pending migration older than the last applied one: stops", () => {
      const r = check(["20261101_a", "20261102_b", "20261103_c"], ["20261101_a applied", "20261103_c applied"]);
      expect(r.code).not.toBe(0);
      expect(r.stdout).toContain("20261102_b");
    });
    test("the database cannot be read: stops", () => {
      const dir = scratch();
      mkdirSync(join(dir, "prisma/migrations/20261101_a"), { recursive: true });
      const r = runStep(script, dir, { DIRECT_DATABASE_URL: "postgres://x" }, fakeBin(dir, { psql: "exit 2", pnpm: "true" }));
      expect(r.code).not.toBe(0);
    });
  });
});

describe("uptime.yml", () => {
  const job = jobOf(uptime, "uptime");
  test("runs on a schedule and may write issues", () => {
    expect(uptime.on.schedule?.[0]?.cron).toBeTruthy();
    expect(job.permissions).toEqual({ issues: "write", deployments: "read", contents: "read" });
  });

  const healthStep = step(job, "Check /health and keep the outage issue");
  const health = healthStep.run!;
  const run = (opts: { up: boolean; open: string }) => {
    const dir = scratch();
    const gh = [
      'echo "gh $*" >> "$CALLS"',
      'if [[ "$*" == *"state=open"* ]]; then echo "$OPEN"; fi',
    ].join("\n");
    const curl = opts.up ? `echo '{"ok":true,"db":"ok"}'` : `echo '{"ok":false,"db":"failed"}'`;
    const env = { OWNER: healthStep.env!.OWNER ?? "", CALLS: join(dir, "calls"), OPEN: opts.open, URL: "https://ruken.example.workers.dev", GITHUB_REPOSITORY: "o/r", TRIES: "1", PAUSE: "0" };
    writeFileSync(env.CALLS, "");
    const r = runStep(health, dir, env, fakeBin(dir, { gh, curl, sleep: "true" }));
    return { ...r, calls: readFileSync(env.CALLS, "utf8") };
  };
  test("down with no open issue: opens one, assigned to the owner", () => {
    const r = run({ up: false, open: "" });
    expect(r.calls).toMatch(/gh api .*issues .*assignees\[\]=mcthaydt/);
  });
  test("still down with an issue open: no second issue", () => {
    const r = run({ up: false, open: "41" });
    expect(r.calls).not.toMatch(/-X POST repos\/o\/r\/issues /);
    expect(r.calls).not.toContain("state=closed");
  });
  test("back up with an issue open: comments and closes it", () => {
    const r = run({ up: true, open: "41" });
    expect(r.calls).toContain("issues/41/comments");
    expect(r.calls).toMatch(/issues\/41 .*state=closed/);
  });
  test("up with nothing open: quiet", () => {
    const r = run({ up: true, open: "" });
    expect(r.calls).not.toContain("POST");
    expect(r.calls).not.toContain("PATCH");
  });

  const first = step(job, "deployed").run!;
  test("no successful deploy yet: nothing to check", () => {
    const dir = scratch();
    const r = runStep(first, dir, { GITHUB_REPOSITORY: "o/r" }, fakeBin(dir, { gh: "echo ''" }));
    expect(r.code).toBe(0);
    expect(r.outputs.url ?? "").toBe("");
    expect(r.stdout).toContain("nothing to check");
  });
  test("a successful deploy: checks its address", () => {
    const dir = scratch();
    const r = runStep(first, dir, { GITHUB_REPOSITORY: "o/r" }, fakeBin(dir, { gh: "echo 'https://ruken.example.workers.dev'" }));
    expect(r.outputs.url).toBe("https://ruken.example.workers.dev");
  });
});

describe("every workflow", () => {
  const files = readdirSync(WORKFLOWS).filter((f) => f.endsWith(".yml"));
  test("names no ruken.io address (it stays on ruken-offline until slice 6)", () => {
    for (const f of files) expect(readFileSync(join(WORKFLOWS, f), "utf8")).not.toContain("ruken.io");
    for (const f of readdirSync(join(ROOT, "cloudflare/preview"))) {
      if (f.endsWith(".jsonc") || f.endsWith(".js")) expect(readFileSync(join(ROOT, "cloudflare/preview", f), "utf8")).not.toContain("ruken.io");
    }
  });
  test("pins every action by its full commit", () => {
    for (const f of files) {
      const wf = load(f);
      for (const job of Object.values(wf.jobs)) {
        for (const s of job.steps ?? []) if (s.uses) expect(s.uses).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });
});
