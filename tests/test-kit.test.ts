// The test kit's one rule (spec slice 1, criterion 12): browser tests wait on `data-state` within the one wait budget,
// so no journey or story sleeps on a clock or sets a timeout of its own. Only the wait helpers and the Playwright
// configs name the budget.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const OWN_TIMEOUT = /waitForTimeout|\bsetTimeout\s*\(|\btimeout\s*:/;
const ALLOWED = new Set(["tests/support/when-up.ts", "tests/support/clock.ts", "tests/support/wait.ts", "tests/journeys/playwright.config.ts"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "generated") return [];
    return statSync(path).isDirectory() ? files(path) : /\.ts$/.test(name) ? [path] : [];
  });
}

describe("the test kit", () => {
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

it("rejects bare and qualified timers with variable delays", () => {
  for (const call of ["setTimeout(done, ms)", "window.setTimeout(run, delay)"]) expect(call).toMatch(OWN_TIMEOUT);
});
