// The test kit's wait rule (spec slice 1, criterion 12): browser tests wait on `data-state` within the one wait budget,
// so no journey or story sleeps on a clock or sets a timeout of its own. Only the wait helpers and the Playwright
// configs name the budget.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path/posix";
import { spawnSync } from "node:child_process";
import ts from "typescript";
import journeys from "./journeys/playwright.config.ts";

const OWN_TIMEOUT = /waitForTimeout|\bsetTimeout\s*\(|\btimeout\s*:/;
const ALLOWED = new Set(["tests/support/when-up.ts", "tests/support/clock.ts", "tests/support/wait.ts", "tests/journeys/playwright.config.ts"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "generated") return [];
    return statSync(path).isDirectory() ? files(path) : /\.ts$/.test(name) ? [path] : [];
  });
}

/** Every fixture that makes a phone number takes the page or the browser, then `info`, then the area, whatever it is called. */
function areaCollisions(sources: Record<string, string>) {
  const owners = new Map<string, string[]>();
  for (const [path, source] of Object.entries(sources)) {
    function collect(node: ts.Node) {
      if (ts.isStringLiteralLike(node) && /^\d{3}$/.test(node.text)) {
        owners.set(node.text, [...owners.get(node.text) ?? [], path]);
      }
      ts.forEachChild(node, collect);
    }
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node) && node.arguments[1]?.getText() === "info") {
        const area = node.arguments[2];
        if (area) collect(area);
      }
      ts.forEachChild(node, visit);
    }
    visit(ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true));
  }
  return [...owners].filter(([, paths]) => paths.length > 1).map(([area, paths]) => `${area}: ${paths.join(", ")}`);
}

describe("the test kit", () => {
  it("detects collisions in both branches of a call, whatever the fixture is called, and in one file", () => {
    expect(areaCollisions({
      "helper.ts": `member(page, info,
        teen ? "708" : "709");`,
      "example.pw.ts": 'studio(page, info, "708"); player(page, info, "709");',
      "one.pw.ts": 'team(page, info, "710"); team(page, info, "710");',
    })).toEqual(["708: helper.ts, example.pw.ts", "709: helper.ts, example.pw.ts", "710: one.pw.ts, one.pw.ts"]);
  });

  it("keeps phone area codes unique across journeys", () => {
    const sources = files("tests/journeys").map(path => [path, readFileSync(path, "utf8")]);
    expect(areaCollisions(Object.fromEntries(sources))).toEqual([]);
  });

  it("no journey, story or helper sleeps or sets its own timeout", () => {
    const wrong = [...files("tests/journeys"), ...files("tests/stories"), ...files("tests/support")]
      .filter((path) => !ALLOWED.has(path))
      .flatMap((path) =>
        readFileSync(path, "utf8")
          .split("\n")
          .map((line, at) => ({ line, at }))
          .filter(({ line }) => OWN_TIMEOUT.test(line))
          .map(({ line, at }) => `${path}:${at + 1}: ${line.trim()}`),
      );
    expect(wrong).toEqual([]);
  });

  it("the waits use the app's one budget", () => {
    expect(readFileSync("tests/support/wait.ts", "utf8")).toContain('from "../../src/lib/machines/budget.ts"');
  });
});

it("the journeys' game address reaches wrangler without quotes, through this system's own shell", () => {
  const commands = [journeys.webServer].flat().map((server) => server?.command ?? "").filter((command) => command.includes("wrangler dev"));
  expect(commands.length).toBe(3);
  for (const command of commands) {
    const args = command.slice(command.indexOf("wrangler dev"));
    const { stdout } = spawnSync(`node -p "JSON.stringify(process.argv.slice(1))" -- ${args}`, { shell: true, encoding: "utf8" });
    expect(JSON.parse(stdout)).toContain("GAME_ADDRESS_PATTERN:http://localhost:4178/{name}");
  }
});

it("rejects bare and qualified timers with variable delays", () => {
  for (const call of ["setTimeout(done, ms)", "window.setTimeout(run, delay)"]) expect(call).toMatch(OWN_TIMEOUT);
});
