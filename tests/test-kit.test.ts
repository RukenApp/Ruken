// The test kit's wait rule (spec slice 1, criterion 12): browser tests wait on `data-state` within the one wait budget,
// so no journey or story sleeps on a clock or sets a timeout of its own. Only the wait helpers and the Playwright
// configs name the budget.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path/posix";
import { spawnSync } from "node:child_process";
import { isMadeUpNumber } from "../src/lib/server/text.ts";
import journeys from "./journeys/playwright.config.ts";
import { phoneOf } from "./support/accounts.ts";

const OWN_TIMEOUT = /waitForTimeout|\bsetTimeout\s*\(|\btimeout\s*:/;
const ALLOWED = new Set([
  "tests/support/when-up.ts",
  "tests/support/clock.ts",
  "tests/support/wait.ts",
  "tests/journeys/playwright.config.ts",
]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (name === "generated") return [];
    return statSync(path).isDirectory() ? files(path) : /\.ts$/.test(name) ? [path] : [];
  });
}

describe("the test kit", () => {
  it("gives two journeys that run at once different numbers, even with the same area code", () => {
    const { projects } = journeys,
      numbers = [0, 1, 2, 3].flatMap(parallelIndex =>
        projects!.map(({ name }) => phoneOf({ parallelIndex, config: journeys, project: { name } } as never, "868")),
      );
    expect(new Set(numbers).size).toBe(4 * projects!.length);
    expect(numbers.filter(number => !isMadeUpNumber(number))).toEqual([]);
    expect(() =>
      phoneOf({ parallelIndex: 99, config: journeys, project: { name: "webkit phone" } } as never, "868"),
    ).toThrow("workers at most");
  });

  it("no journey, story or helper sleeps or sets its own timeout", () => {
    const wrong = [...files("tests/journeys"), ...files("tests/stories"), ...files("tests/support")]
      .filter(path => !ALLOWED.has(path))
      .flatMap(path =>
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
  const commands = [journeys.webServer]
    .flat()
    .map(server => server?.command ?? "")
    .filter(command => command.includes("wrangler dev"));
  expect(commands.length).toBe(4);
  for (const command of commands) {
    const args = command.slice(command.indexOf("wrangler dev"));
    const { stdout } = spawnSync(`node -p "JSON.stringify(process.argv.slice(1))" -- ${args}`, {
      shell: true,
      encoding: "utf8",
    });
    expect(JSON.parse(stdout)).toContain("GAME_ADDRESS_PATTERN:http://localhost:4178/{name}");
  }
});

it("rejects bare and qualified timers with variable delays", () => {
  for (const call of ["setTimeout(done, ms)", "window.setTimeout(run, delay)"]) expect(call).toMatch(OWN_TIMEOUT);
});
