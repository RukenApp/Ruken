// The workflows' own tests (slice 1 unit A: spec criteria 6, 7 and 8). The shape checks read the YAML; the behaviour
// checks run a step's own shell script, taken out of the workflow file, in a scratch folder with stand-in commands
// (gh, curl, psql) on the PATH, so a test fails when the step's logic is wrong, not only when its words change.
import { describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = resolve(import.meta.dir, "..");
const WORKFLOWS = join(ROOT, ".github/workflows");

type Step = {
  with?: Record<string, unknown>;
  "continue-on-error"?: boolean;
  name?: string;
  id?: string;
  run?: string;
  uses?: string;
  if?: string;
  env?: Record<string, string>;
};
type Job = {
  "continue-on-error"?: boolean;
  outputs?: Record<string, string>;
  "timeout-minutes"?: number;
  name?: string;
  needs?: string[] | string;
  steps: Step[];
  container?: { image: string };
  services?: Record<string, { image: string }>;
  strategy?: { "fail-fast"?: boolean; matrix: Record<string, unknown> };
  environment?: string | { name: string; url?: string };
  permissions?: Record<string, string>;
  if?: string;
  "runs-on": string;
};
type Workflow = {
  name: string;
  permissions?: Record<string, string>;
  on: {
    pull_request?: { types: string[] };
    push?: { branches: string[] };
    workflow_run?: unknown;
    workflow_dispatch?: { inputs: Record<string, { required: boolean }> };
    schedule?: { cron: string }[];
  };
  jobs: Record<string, Job>;
  concurrency?: { group: string; "cancel-in-progress": boolean | string };
};

const load = (file: string): Workflow => Bun.YAML.parse(readFileSync(join(WORKFLOWS, file), "utf8")) as Workflow;
const ci = load("ci.yml");
const preview = load("preview.yml");
const publish = load("preview-publish.yml");
const deploy = load("deploy.yml");
const uptime = load("uptime.yml");

const jobOf = (wf: Workflow, name: string): Job => {
  const found = wf.jobs[name];
  if (!found) throw new Error(`no job "${name}"`);
  return found;
};

const step = (job: Job, name: string): Step => {
  const found = job.steps.find(s => s.name === name || s.id === name);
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
    env: { PATH: `${bin ? bin + delimiter : ""}${process.env.PATH}`, HOME: cwd, GITHUB_OUTPUT: out, ...env },
  });
  const outputs = Object.fromEntries(
    readFileSync(out, "utf8")
      .split("\n")
      .filter(l => l.includes("="))
      .map(l => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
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

const quick = ["actionlint", "fast"];
const heavy = ["postgres", "stories", "journeys", "phone", "desktop"];
const prTypes = ["opened", "synchronize", "reopened"];

describe("ci.yml: fast PR checks and full main builds", () => {
  test("only code events run CI and only main pushes and runs by hand run the heavy jobs", () => {
    expect(ci.name).toBe("CI");
    expect(ci.on).toEqual({
      pull_request: { types: prTypes },
      push: { branches: ["main"] },
      workflow_dispatch: null,
    } as never);
    expect(ci.permissions).toEqual({ contents: "read" });
    expect(Object.keys(ci.jobs).sort()).toEqual(["tested", ...quick, ...heavy, "gate"].sort());
    for (const name of heavy) {
      expect(jobOf(ci, name).needs).toBe("tested");
      expect(jobOf(ci, name).if).toBe(
        "${{ !cancelled() && needs.tested.outputs.passed != 'true' && (github.event_name == 'workflow_dispatch' || (github.event_name == 'push' && github.ref == 'refs/heads/main')) }}",
      );
    }
  });

  test("actionlint and every fast check are mandatory unless these files already passed", () => {
    for (const name of quick) {
      expect(jobOf(ci, name).needs).toBe("tested");
      expect(jobOf(ci, name).if).toBe("${{ !cancelled() && needs.tested.outputs.passed != 'true' }}");
    }
    const fast = jobOf(ci, "fast");
    expect(fast.steps.filter(s => s.run).map(s => s.run)).toEqual([
      "pnpm install --frozen-lockfile",
      "pnpm lint",
      "pnpm check",
      "bun test",
      "pnpm build",
    ]);
    for (const s of fast.steps) {
      expect(s.if).toBeUndefined();
      expect(s["continue-on-error"]).toBeUndefined();
    }
  });

  test("the stories and the journeys each run both browsers in pieces on Linux, every piece once", () => {
    const pieces = (of: number) => Array.from({ length: of }, (_, at) => `${at + 1}/${of}`);
    const { engine, piece, exclude } = (
      jobOf(ci, "stories").strategy as unknown as {
        matrix: { engine: string[]; piece: string[]; exclude: { engine: string; piece: string }[] };
      }
    ).matrix;
    const runs = (one: string) => piece.filter(at => !exclude.some(out => out.engine === one && out.piece === at));
    expect(engine).toEqual(["chromium", "webkit"]);
    expect(runs("chromium")).toEqual(pieces(8));
    expect(runs("webkit")).toEqual(pieces(12));
    expect(jobOf(ci, "journeys").strategy).toEqual({
      "fail-fast": false,
      matrix: { engine: ["chromium", "webkit"], piece: [1, 2, 3, 4, 5, 6] },
    });
    expect((jobOf(ci, "stories").strategy as { "fail-fast": boolean })["fail-fast"]).toBe(false);
    for (const name of ["stories", "journeys"]) expect(jobOf(ci, name)["runs-on"]).toBe("ubuntu-latest");
    expect(jobOf(ci, "stories").name).toBe("stories (${{ matrix.engine }} ${{ matrix.piece }})");
    expect(jobOf(ci, "journeys").name).toBe("journeys (${{ matrix.engine }} ${{ matrix.piece }}/6)");
    // A file's name may hold no slash.
    expect(step(jobOf(ci, "stories"), "Keep the failure pictures").with?.name).toBe(
      "stories-${{ matrix.engine }}-${{ strategy.job-index }}",
    );
    expect(step(jobOf(ci, "journeys"), "Keep the failure pictures").with?.name).toBe(
      "journeys-${{ matrix.engine }}-${{ matrix.piece }}",
    );
    expect(step(jobOf(ci, "stories"), "Build the catalogue and test this piece").run).toContain(
      '--project="$ENGINE" --shard="$PIECE"',
    );
    expect(step(jobOf(ci, "journeys"), "Run the journeys").run).toContain(
      'pnpm journeys --project="$ENGINE*" --shard="$PIECE/6"',
    );
  });
});

describe("ci.yml: the app's jobs", () => {
  test("journeys run inside the Playwright image pinned by digest, the same as the stories", () => {
    const image = jobOf(ci, "journeys").container?.image;
    expect(image).toMatch(/^mcr\.microsoft\.com\/playwright@sha256:[0-9a-f]{64}/);
    expect(image).toBe(jobOf(ci, "stories").container!.image);
  });

  test("every app job has a Postgres 16 to talk to", () => {
    expect(jobOf(ci, "postgres").services?.postgres?.image).toBe("postgres:16");
    expect(jobOf(ci, "journeys").services?.postgres?.image).toBe("postgres:16");
    const postgres = jobOf(ci, "postgres");
    expect(postgres.name).toBe("postgres (${{ matrix.piece }}/2)");
    expect(postgres.strategy).toEqual({ "fail-fast": false, matrix: { piece: [1, 2] } });
    const database = step(postgres, "Run the database tests");
    expect(database.env?.PIECE).toBe("${{ matrix.piece }}");
    expect(database.run).toContain('pnpm test:pg --shard="$PIECE/2"');
  });
});

describe("ci.yml: the phone app", () => {
  const phone = jobOf(ci, "phone");
  test("builds what people get, then runs every test it has, with no secret", () => {
    expect(step(phone, "Build the app and run its quick tests").run).toContain(
      "./gradlew assembleRelease assembleDebug testDebugUnitTest lintDebug",
    );
    expect(step(phone, "Run the app's tests on it").run).toContain("apps/phone/scripts/android-tests.sh");
    expect(JSON.stringify(phone)).not.toContain("secrets.");
    for (const one of phone.steps) expect(one["continue-on-error"]).toBeUndefined();
  });
});

describe("ci.yml: the computer app", () => {
  const job = jobOf(ci, "desktop");

  test("it is tested, driven and built, and handed no secret", () => {
    expect(
      job.steps
        .filter(s => s.run)
        .map(s => s.run)
        .slice(2),
    ).toEqual([
      "pnpm install --frozen-lockfile",
      "pnpm test",
      "pnpm build:test",
      'xvfb-run -a -s "-screen 0 1280x800x24" dbus-run-session pnpm test:app',
      "pnpm build --bundles deb",
    ]);
    expect(JSON.stringify(job)).not.toMatch(/secrets\.|github\.token|"environment"|"permissions"/);
    for (const s of job.steps) expect(s["continue-on-error"]).toBeUndefined();
  });

  test("its version is the same in all three places", () => {
    const at = (file: string) => readFileSync(join(ROOT, "apps/desktop", file), "utf8");
    const { version } = JSON.parse(at("package.json"));
    expect(JSON.parse(at("src-tauri/tauri.conf.json")).version).toBe(version);
    expect(at("src-tauri/Cargo.toml")).toContain(`\nversion = "${version}"\n`);
  });
});

describe("ci.yml: tests that already passed on the same files", () => {
  const job = jobOf(ci, "tested");
  const look = step(job, "look");
  const tree = "a".repeat(40);
  type Run = { event: string; status: string; conclusion: string | null; head_commit: { tree_id: string } | null };
  const full: Run = {
    event: "workflow_dispatch",
    status: "completed",
    conclusion: "success",
    head_commit: { tree_id: tree },
  };
  const ask = (runs: Run[], answers: { commit?: string; list?: string } = {}) => {
    const dir = scratch();
    writeFileSync(join(dir, "commit"), JSON.stringify({ sha: "b".repeat(40), tree: { sha: tree } }));
    const listed = runs.map((run, at) => ({ ...run, html_url: `https://github.com/o/r/actions/runs/${at + 1}` }));
    writeFileSync(join(dir, "list"), JSON.stringify({ workflow_runs: listed }));
    const gh = `case "$2" in
      repos/o/r/git/commits/${"b".repeat(40)}) ${answers.commit ?? 'cat "$HOME/commit"'} ;;
      "repos/o/r/actions/workflows/ci.yml/runs?event=workflow_dispatch&per_page=100") ${answers.list ?? 'cat "$HOME/list"'} ;;
      *) echo "asked for $2" >&2; exit 9 ;;
    esac`;
    const env = { GITHUB_REPOSITORY: "o/r", GITHUB_SHA: "b".repeat(40) };
    return runStep(look.run!, dir, env, fakeBin(dir, { gh }));
  };

  test("only a push to main asks, and it can only read", () => {
    expect(job.if).toBe("github.event_name == 'push' && github.ref == 'refs/heads/main'");
    expect(job.permissions).toEqual({ contents: "read", actions: "read" });
    expect(job.needs).toBeUndefined();
  });

  test("the script's own answer is what the other jobs read, and a break in it leaves the run to the tests", () => {
    expect(job.outputs).toEqual({ passed: "${{ steps.look.outputs.passed }}" });
    expect(job["continue-on-error"]).toBe(true);
  });

  test("a full run that passed on the same files is enough, and is named", () => {
    const r = ask([{ ...full, head_commit: { tree_id: "c".repeat(40) } }, full]);
    expect(r.code).toBe(0);
    expect(r.outputs).toEqual({ passed: "true" });
    expect(r.stdout).toContain("https://github.com/o/r/actions/runs/2");
  });

  const no: Record<string, Run[]> = {
    "no run at all": [],
    "other files": [{ ...full, head_commit: { tree_id: "c".repeat(40) } }],
    "a run that failed": [{ ...full, conclusion: "failure" }],
    "a run that was cancelled": [{ ...full, conclusion: "cancelled" }],
    "a run that still goes": [{ ...full, status: "in_progress", conclusion: null }],
    "a pull request's fast checks": [{ ...full, event: "pull_request" }],
    "a push, which may have skipped its tests": [{ ...full, event: "push" }],
    "a run with no commit": [{ ...full, head_commit: null }],
  };
  for (const [what, runs] of Object.entries(no)) {
    test(`every test runs after ${what}`, () => {
      const r = ask(runs);
      expect(r.code).toBe(0);
      expect(r.outputs).toEqual({ passed: "false" });
    });
  }

  test("every test runs when GitHub doesn't answer, or answers something else", () => {
    for (const bad of ["exit 1", "echo '{}'", "echo nonsense", "true"]) {
      for (const answers of [{ commit: bad }, { list: bad }]) {
        const r = ask([full], answers);
        expect(r.code).toBe(0);
        expect(r.outputs).toEqual({ passed: "false" });
      }
    }
  });
});

describe("ci.yml: gate", () => {
  const gate = jobOf(ci, "gate");
  const check = step(gate, "Check job results");
  const main = "refs/heads/main";
  const pr = "refs/pull/1/merge";
  function run(event: string, ref: string, overrides: Record<string, string> = {}, passed = "false") {
    const asked = event === "push";
    const already = asked && passed === "true";
    const results = Object.fromEntries(
      [...quick, ...heavy].map(name => {
        const expected = already || (event === "pull_request" && heavy.includes(name)) ? "skipped" : "success";
        return [name, { result: overrides[name] ?? expected, outputs: {} }];
      }),
    );
    results.tested = {
      result: overrides.tested ?? (asked ? "success" : "skipped"),
      outputs: asked && passed ? { passed } : {},
    };
    return runStep(check.run!, scratch(), {
      GITHUB_EVENT_NAME: event,
      GITHUB_REF: ref,
      RESULTS: JSON.stringify(results),
    }).code;
  }

  test("always checks all other jobs", () => {
    expect(gate.if).toBe("always()");
    expect(gate.permissions).toEqual({});
    expect(gate.needs).toEqual(Object.keys(ci.jobs).filter(name => name !== "gate"));
    expect(check.env?.RESULTS).toBe("${{ toJSON(needs) }}");
  });

  test("accepts only fast green with heavy skipped on PRs and all green on main or by hand", () => {
    expect(run("pull_request", pr)).toBe(0);
    expect(run("push", main)).toBe(0);
    expect(run("workflow_dispatch", "refs/heads/topic")).toBe(0);
    expect(run("push", "refs/heads/topic")).toBe(1);
    expect(run("merge_group", main)).toBe(1);
  });

  test("accepts a push to main with every job skipped only after a clear yes", () => {
    const skipped = Object.fromEntries([...quick, ...heavy].map(name => [name, "skipped"]));
    expect(run("push", main, {}, "true")).toBe(0);
    for (const passed of ["false", ""]) expect(run("push", main, skipped, passed)).toBe(1);
    for (const tested of ["failure", "cancelled", "skipped"]) {
      expect(run("push", main, { ...skipped, tested }, "true")).toBe(1);
    }
    expect(run("workflow_dispatch", "refs/heads/topic", skipped)).toBe(1);
    expect(run("pull_request", pr, skipped)).toBe(1);
    for (const name of [...quick, ...heavy]) {
      for (const result of ["failure", "cancelled", "success"])
        expect(run("push", main, { [name]: result }, "true")).toBe(1);
    }
  });

  test("a push to main whose look at earlier runs broke passes only with every test green", () => {
    // GitHub calls a job that may fail a success, so an empty answer has to be enough.
    for (const tested of ["failure", "success"]) expect(run("push", main, { tested }, "")).toBe(0);
    expect(run("push", main, { tested: "failure", journeys: "skipped" }, "")).toBe(1);
  });

  for (const name of [...quick, ...heavy]) {
    test(`rejects unexpected ${name} outcomes`, () => {
      for (const result of ["failure", "cancelled", "skipped", "success"]) {
        if (result !== (heavy.includes(name) ? "skipped" : "success")) {
          expect(run("pull_request", pr, { [name]: result })).toBe(1);
        }
        if (result !== "success") {
          expect(run("push", main, { [name]: result })).toBe(1);
          expect(run("workflow_dispatch", "refs/heads/topic", { [name]: result })).toBe(1);
        }
      }
    });
  }
});

describe("commit-authors.yml", () => {
  const authors = load("commit-authors.yml");
  test("PR text edits rerun only the independent identity check", () => {
    expect(authors.on.pull_request?.types.slice().sort()).toEqual(["edited", "opened", "reopened", "synchronize"]);
    expect(authors.concurrency?.group).toBe("commit-authors-${{ github.event.pull_request.number }}");
    expect(authors.concurrency?.group).not.toBe(ci.concurrency?.group);
    expect(authors.concurrency?.["cancel-in-progress"]).toBe(true);
    expect(authors.permissions).toEqual({ contents: "read" });
  });

  test("runs the validator from the base commit without persisting credentials", () => {
    const job = jobOf(authors, "commit-authors");
    expect(job.permissions).toEqual({ contents: "read", "pull-requests": "write" });
    expect(job["timeout-minutes"]).toBe(5);
    expect(job.steps[0]?.uses).toMatch(/^actions\/checkout@/);
    expect(job.steps[0]?.with).toEqual({
      ref: "${{ github.event.pull_request.base.sha }}",
      "sparse-checkout": "scripts",
      "persist-credentials": false,
    });
    expect(job.steps.at(-1)?.run).toBe("node scripts/check-commit-authors.ts");
  });
});

describe("preview.yml: the app with the catalogue", () => {
  test("metadata edits do not rebuild previews", () => {
    expect(preview.on.pull_request?.types).toEqual([...prTypes, "labeled"]);
  });
  const job = jobOf(preview, "preview");
  test("a preview is made only for a pull request with its label, and another label starts none", () => {
    expect(job.if).toContain("contains(github.event.pull_request.labels.*.name, 'preview')");
    expect(job.if).toContain("(github.event.action != 'labeled' || github.event.label.name == 'preview')");
    expect(load("preview-publish.yml").jobs.publish!.if).toContain("conclusion != 'skipped'");
  });
  test("the half that runs a pull request's code builds, migrates and seeds, and never holds a Cloudflare key", () => {
    const text = readFileSync(join(WORKFLOWS, "preview.yml"), "utf8");
    expect([...text.matchAll(/secrets\.(\w+)/g)].map(m => m[1])).toEqual(["PREVIEW_DIRECT_DATABASE_URL"]);
    expect(preview.permissions).toEqual({ contents: "read" });
    expect(job.permissions).toBeUndefined();
    expect(job.if).toContain("head.repo.full_name == github.repository");
    const build = step(job, "Build what the preview shows").run!;
    expect(build).toContain("$site/catalogue/");
    expect(build).toContain('--dry-run --outdir "$PWD/preview/worker"\ntest -s preview/worker/worker.js\n');
    const migrate = step(job, "Migrate and seed the preview database");
    expect(migrate.env!.DIRECT_DATABASE_URL).toBe("${{ secrets.PREVIEW_DIRECT_DATABASE_URL }}");
    expect(migrate.run).toContain("prisma migrate deploy");
    expect(migrate.run).toContain("seed:preview");
  });
  test("the half with the key runs only what is on main, and sends on what was built as files", () => {
    expect(publish.on).toEqual({ workflow_run: { workflows: [preview.name], types: ["completed"] } } as never);
    const half = jobOf(publish, "publish");
    expect((half.environment as { name: string }).name).toBe("preview");
    expect(half.if).toContain("head_repository.full_name == github.repository");
    const [checkout, ...others] = half.steps.filter(s => s.uses?.startsWith("actions/checkout"));
    expect(checkout!.with).toEqual({ ref: "main", "persist-credentials": false });
    expect(others).toEqual([]);
    const upload = step(half, "upload").run!;
    expect(upload).toContain('"$RUNNER_TEMP/preview/worker/worker.js" --no-bundle');
    expect(upload).toContain("--config cloudflare/preview/app.wrangler.jsonc");
    // Nothing in a script is filled in by GitHub, so no name a pull request picks can become a command.
    for (const { run } of half.steps) expect(run ?? "").not.toContain("${{");
  });
  test("an older push never takes the place of a newer one's link", () => {
    const run = step(jobOf(publish, "publish"), "ready").run!;
    const ask = (env: Record<string, string>) => {
      const dir = scratch();
      return runStep(
        run,
        dir,
        {
          GITHUB_REPOSITORY: "o/r",
          NUMBER: "7",
          SHA: "aaa",
          BUILT: "success",
          CLOUDFLARE_API_TOKEN: "x",
          CLOUDFLARE_ACCOUNT_ID: "y",
          ...env,
        },
        fakeBin(dir, { gh: "echo aaa" }),
      ).outputs;
    };
    expect(ask({})).toMatchObject({ make: "true", why: "" });
    expect(ask({ SHA: "bbb" })).toEqual({ make: "false", stale: "true" });
    expect(ask({ BUILT: "failure" }).why).toContain("build failed");
    expect(ask({ CLOUDFLARE_API_TOKEN: "" }).why).toContain("CLOUDFLARE_PREVIEW_TOKEN");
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
    for (const part of [
      "workflow_run.event == 'push'",
      "conclusion == 'success'",
      "head_repository.full_name == github.repository",
    ]) {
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
    const names = jobOf(deploy, "deploy").steps.map(s => s.name);
    const order = ["Check the migrations", "Apply the migrations", "Deploy the Worker", "Check /health"].map(n =>
      names.indexOf(n),
    );
    expect(order.every(i => i >= 0)).toBe(true);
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
    test("while deploys are paused a merge deploys nothing, and a run by hand still does", () => {
      const merge = pick({ EVENT: "workflow_run", RUN_SHA: "aaa", TIP: "aaa", PAUSED: "true" });
      expect([merge.code, merge.outputs.deploy]).toEqual([0, "false"]);
      expect(merge.stdout).toContain("DEPLOYS_PAUSED");
      const hand = pick({ EVENT: "workflow_dispatch", TIP: "aaa", RUNS: "completed success", PAUSED: "true" });
      expect(hand.outputs.deploy).toBe("true");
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
  for (const [jobName, label] of [
    ["deploy", "deploy"],
    ["rollback", "rollback"],
  ] as const) {
    describe(`${label}: /health waits for the version to be live`, () => {
      const healthStep = step(jobOf(deploy, jobName), "Check /health");
      const endpoints = ["https://ruken.example.workers.dev/health", "https://ruken.io/health"];
      const check = (statusLine: string, failing = "") => {
        const dir = scratch();
        const bin = fakeBin(dir, {
          wrangler: `echo "${statusLine}"`,
          curl: `echo "\${!#}" >> calls
            if [[ "\${!#}" == "$FAILING" ]]; then echo '{"ok":true,"db":"failed"}'
            else echo '{"ok":true,"db":"ok"}'; fi`,
          sleep: "true",
        });
        const env = {
          URL: "https://ruken.example.workers.dev",
          VERSION: "0f2c6a1e-1111-4222-8333-944445555666",
          WAIT_SECONDS: "0",
          WRANGLER: "wrangler",
        };
        writeFileSync(join(dir, "calls"), "");
        const result = runStep(healthStep.run!, dir, { ...env, FAILING: failing }, bin);
        return { ...result, calls: readFileSync(join(dir, "calls"), "utf8").trim() };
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
        expect(r.calls).toBe("");
      });
      const live = "(100%) 0f2c6a1e-1111-4222-8333-944445555666";
      test("passes when both addresses are healthy", () => {
        const r = check(live);
        expect(r.code).toBe(0);
        expect(r.calls.split("\n").sort()).toEqual([...endpoints].sort());
      });
      for (const failing of endpoints) {
        test(`fails when only ${failing} is unhealthy`, () => {
          const r = check(live, failing);
          expect(r.code).toBe(1);
          expect(r.stdout).toContain(failing);
          expect(r.stdout).toContain('{"ok":true,"db":"failed"}');
        });
      }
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
      const r = runStep(
        script,
        dir,
        { DIRECT_DATABASE_URL: "postgres://x" },
        fakeBin(dir, { psql: "exit 2", pnpm: "true" }),
      );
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
    const gh = ['echo "gh $*" >> "$CALLS"', 'if [[ "$*" == *"state=open"* ]]; then echo "$OPEN"; fi'].join("\n");
    const curl = opts.up ? `echo '{"ok":true,"db":"ok"}'` : `echo '{"ok":false,"db":"failed"}'`;
    const env = {
      OWNER: healthStep.env!.OWNER ?? "",
      CALLS: join(dir, "calls"),
      OPEN: opts.open,
      HEALTH_URL: healthStep.env!.HEALTH_URL ?? "",
      GITHUB_REPOSITORY: "o/r",
      TRIES: "1",
      PAUSE: "0",
    };
    writeFileSync(env.CALLS, "");
    const r = runStep(
      health,
      dir,
      env,
      fakeBin(dir, { gh, curl: `echo "\${!#}" >> "$CALLS"\n${curl}`, sleep: "true" }),
    );
    expect(r.code).toBe(0);
    expect(readFileSync(env.CALLS, "utf8").split("\n")).toContain("https://ruken.io/health");
    return { ...r, calls: readFileSync(env.CALLS, "utf8") };
  };
  test("down with no open issue: opens one, assigned to the owner", () => {
    const r = run({ up: false, open: "" });
    expect(r.calls).toContain("The uptime check called https://ruken.io/health");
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
    expect(healthStep.if).toBe("steps.deployed.outputs.url != ''");
  });
  test("a successful deploy enables the public health check", () => {
    const dir = scratch();
    const r = runStep(
      first,
      dir,
      { GITHUB_REPOSITORY: "o/r" },
      fakeBin(dir, { gh: "echo 'https://ruken.example.workers.dev'" }),
    );
    expect(r.outputs.url).toBe("https://ruken.example.workers.dev");
  });
});

describe("backup.yml", () => {
  const backup = load("backup.yml"),
    job = jobOf(backup, "database"),
    secretsOf = (one: { env?: Record<string, string> }) =>
      Object.values(one.env ?? {}).flatMap(value => /secrets\.(\w+)/.exec(String(value))?.[1] ?? []);
  test("runs every night on this repository's main, reads only the code and keeps no artifact", () => {
    expect(backup.on.schedule).toHaveLength(4);
    expect(backup.permissions).toEqual({ contents: "read" });
    expect(job.if).toBe("github.repository == 'RukenApp/Ruken' && github.ref == 'refs/heads/main'");
    expect(readFileSync(join(WORKFLOWS, "backup.yml"), "utf8")).not.toContain("upload-artifact");
  });
  test("gives each secret only to the step that needs it", () => {
    expect((job.steps ?? []).flatMap(one => (secretsOf(one).length ? [[one.name, secretsOf(one)]] : []))).toEqual([
      ["Is there a copy of today already?", ["CLOUDFLARE_API_TOKEN"]],
      ["Take the copy and put it back into an empty database", ["DIRECT_DATABASE_URL"]],
      ["Lock the copy, and prove that the key opens it", ["BACKUP_KEY"]],
      ["Store it", ["CLOUDFLARE_API_TOKEN"]],
    ]);
  });
  test("makes one copy a day however often GitHub starts it, and one too many when Cloudflare can't say", () => {
    const [due, ...rest] = job.steps ?? [];
    expect(due!.if).toBe("github.event_name == 'schedule'");
    for (const one of rest) expect(one.if).toBe("steps.due.outputs.made != 'true'");
    const ago = (hours: number) => ({ last_modified: new Date(Date.now() - hours * 3_600_000).toISOString() });
    const made = (hours: number | null) => {
      const dir = scratch(),
        listed = JSON.stringify({ result: [ago(hours ?? 0)] });
      const curl = hours === null ? "exit 22" : `echo '${listed}'`;
      const r = runStep(
        due!.run!,
        dir,
        { CLOUDFLARE_API_TOKEN: "x", CLOUDFLARE_ACCOUNT_ID: "x" },
        fakeBin(dir, { curl }),
      );
      expect(r.code).toBe(0);
      return r.outputs.made;
    };
    expect([made(3), made(11), made(13), made(null)]).toEqual(["true", "true", undefined, undefined]);
  });
  test("counts a copy for the day only once it was read back the same", () => {
    const store = (readBack: string) => {
      const dir = scratch();
      writeFileSync(join(dir, "copy.dump.age"), "the copy");
      const pnpm = `echo "$5 $6" >> "${dir}/asked"\nif [ "$5" = get ]; then printf '${readBack}' > "${dir}/stored.age"; fi`;
      const { code } = runStep(
        step(job, "Store it").run!,
        dir,
        { RUNNER_TEMP: dir, CLOUDFLARE_API_TOKEN: "x", CLOUDFLARE_ACCOUNT_ID: "x" },
        fakeBin(dir, { pnpm }),
      );
      return { ok: code === 0, done: readFileSync(join(dir, "asked"), "utf8").includes("put ruken-backups/db-done") };
    };
    expect(store("the copy")).toEqual({ ok: true, done: true });
    expect(store("something else")).toEqual({ ok: false, done: false });
  });
  test("stops with no key, and stores nothing that wasn't tried first", () => {
    const names = (job.steps ?? []).map(({ name }) => name);
    expect(names.slice(-3)).toEqual([
      "Take the copy and put it back into an empty database",
      "Lock the copy, and prove that the key opens it",
      "Store it",
    ]);
    const dir = scratch(),
      r = runStep(
        step(job, names.at(-2)!).run!,
        dir,
        { BACKUP_KEY: "", RUNNER_TEMP: dir },
        fakeBin(dir, { age: "true" }),
      );
    expect(r.code).not.toBe(0);
  });
});

describe("windows-app.yml", () => {
  const app = load("windows-app.yml");
  test("runs only by hand, reads only the code, holds no secret and publishes nothing", () => {
    expect(Object.keys(app.on)).toEqual(["workflow_dispatch"]);
    expect(app.permissions).toEqual({ contents: "read" });
    const text = readFileSync(join(WORKFLOWS, "windows-app.yml"), "utf8");
    expect(text).not.toMatch(/secrets\.|github\.token|environment:|gh release/);
  });
  test("keeps an installer only after it was installed and driven", () => {
    const steps = jobOf(app, "windows").steps.map(s => s.run ?? s.name ?? "");
    expect(steps.indexOf("node tests/windows.ts")).toBeGreaterThan(steps.indexOf("pnpm build --bundles nsis"));
    expect(steps.indexOf("Keep the installer")).toBeGreaterThan(steps.indexOf("node tests/windows.ts"));
    expect(jobOf(app, "windows").steps.find(s => s.name === "Keep the installer")?.if).toBeUndefined();
  });
});

describe("every workflow", () => {
  const files = readdirSync(WORKFLOWS).filter(f => f.endsWith(".yml"));
  test("only deploy and uptime may name the public site", () => {
    const health = "https://ruken.io/health";
    for (const f of files) {
      const text = readFileSync(join(WORKFLOWS, f), "utf8");
      if (f === "deploy.yml" || f === "uptime.yml") {
        expect(text).toContain(health);
        // After a deploy each public page is opened once, too.
        const opened = "scripts/smoke.ts https://ruken.io --also";
        expect(text.replaceAll(health, "").replaceAll(opened, "")).not.toContain("ruken.io");
      } else expect(text).not.toContain("ruken.io");
    }
    for (const f of readdirSync(join(ROOT, "cloudflare/preview"))) {
      if (f.endsWith(".jsonc") || f.endsWith(".js"))
        expect(readFileSync(join(ROOT, "cloudflare/preview", f), "utf8")).not.toContain("ruken.io");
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
