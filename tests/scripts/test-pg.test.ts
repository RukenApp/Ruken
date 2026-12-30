import { afterEach, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { slashed } from "../../scripts/paths.ts";

const temp: string[] = [];
afterEach(() => {
  for (const path of temp.splice(0)) rmSync(path, { recursive: true, force: true });
});

/** Runs the script in a folder of its own holding these files. */
function testPg(files: Record<string, string>, ...args: string[]) {
  const cwd = mkdtempSync(join(tmpdir(), "test-pg-"));
  temp.push(cwd);
  mkdirSync(join(cwd, "tests/deep/er"), { recursive: true });
  mkdirSync(join(cwd, "tests/features/money"), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(cwd, name), text);
  // These files need no database, and the folder has no migrations to make one from.
  const { exitCode, stderr } = Bun.spawnSync([process.execPath, resolve("scripts/test-pg.ts"), ...args], {
    cwd,
    env: { ...process.env, TEST_DATABASE_URL: "", PG_SYNC_COMMIT: "" },
  });
  return { exitCode, said: stderr.toString() };
}
const passing = 'import { it } from "bun:test"; it("passes", () => {});';
const failing = 'import { it } from "bun:test"; it("fails", () => { throw new Error("no"); });';

it("runs every *.pg.ts file under tests/, however deep, and nothing else", () => {
  const { exitCode, said } = testPg({
    "tests/one.pg.ts": passing,
    "tests/deep/er/two.pg.ts": passing,
    "tests/other.test.ts": failing,
    "outside.pg.ts": failing,
  });
  expect(said).toContain("Ran 2 tests across 2 files.");
  expect(exitCode).toBe(0);
});

it("fails when one fails, and when there are none to run", () => {
  expect(testPg({ "tests/one.pg.ts": passing, "tests/deep/er/two.pg.ts": failing }).exitCode).toBe(1);
  const none = testPg({ "tests/other.test.ts": passing });
  expect(none.said).toContain("no *.pg.ts files");
  expect(none.exitCode).toBe(1);
});

it("writes a path with / between folders, and leaves a \\ alone where it is part of a name", () => {
  expect(slashed("src\\lib\\ui", "\\")).toBe("src/lib/ui");
  expect(slashed("src/a\\b", "/")).toBe("src/a\\b");
  expect(slashed(join("src", "lib", "ui"))).toBe("src/lib/ui");
});

it("runs the creator benchmark after the batch with synchronous commits, and respects explicit files", () => {
  const files = {
    "tests/one.pg.ts": `import { it, expect } from "bun:test";
      it("finishes the batch", async () => {
        expect(process.env.PG_SYNC_COMMIT).toBe("");
        await Bun.write("finished", "yes");
      });`,
    "tests/features/money/creator-budget.pg.ts": `import { it, expect } from "bun:test";
      it("measures alone", async () => {
        expect(await Bun.file("finished").text()).toBe("yes");
        expect(process.env.PG_SYNC_COMMIT).toBe("1");
      });`,
  };
  const full = testPg(files);
  expect(full.exitCode).toBe(0);
  expect(full.said).toContain("measures alone");
  const targeted = testPg(files, "./tests/one.pg.ts");
  expect(targeted.exitCode).toBe(0);
  expect(targeted.said).toContain("finishes the batch");
  expect(targeted.said).not.toContain("measures alone");
});

it("uses synchronous commits when the creator benchmark is targeted directly", () => {
  const file = "./tests/features/money/creator-budget.pg.ts";
  const result = testPg(
    {
      [file]:
        'import { it, expect } from "bun:test"; it("commits", () => expect(process.env.PG_SYNC_COMMIT).toBe("1"));',
    },
    file,
  );
  expect(result.exitCode).toBe(0);
  expect(result.said).toContain("commits");
});

it("balances files by weight and runs the synchronous benchmark last on shard two", () => {
  const record = (name: string) => `import { it } from "bun:test";
    it("records a run", () => console.error("ran:${name}:" + process.env.PG_SYNC_COMMIT));`;
  const files = {
    "tests/features/money/creator-lines.pg.ts": record("lines"),
    "tests/features/money/looks.pg.ts": record("looks"),
    "tests/deep/er/a.pg.ts": record("a"),
    "tests/b.pg.ts": record("b"),
    "tests/features/money/creator-budget.pg.ts": record("budget"),
  };
  function runs(...args: string[]) {
    const result = testPg(files, ...args);
    expect(result.exitCode).toBe(0);
    return result.said.match(/ran:\w+:\d*/g) ?? [];
  }
  expect(runs("--shard=1/2")).toEqual(["ran:lines:"]);
  const second = runs("--shard=2/2");
  expect(second.pop()).toBe("ran:budget:1");
  expect(second.sort()).toEqual(["ran:a:", "ran:b:", "ran:looks:"]);
  expect(runs("--shard", "1/2")).toEqual(["ran:lines:"]);
});

it("rejects malformed, duplicate or targeted shards", () => {
  for (const args of [
    ["--shard=0/2"],
    ["--shard=3/2"],
    ["--shard=foo"],
    ["--shard"],
    ["--shard=1/0"],
    ["--shard=1/2", "--shard", "2/2"],
    ["--shard=1/2", "./tests/one.pg.ts"],
  ]) {
    const result = testPg({ "tests/one.pg.ts": passing }, ...args);
    expect(result.exitCode).toBe(1);
    expect(result.said).toContain("test:pg: ");
    expect(result.said).toContain("--shard");
  }
});
