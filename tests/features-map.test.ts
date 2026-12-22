// The feature map (docs/superpowers/features.md; spec slice 1, criterion 16): one line per journey, each naming its
// test as `path` › `test title`. This fails when a line names a test that does not exist, or a journey test is on no
// line, so the map and the journeys cannot drift apart.
import { describe, expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path/posix";
import { slashed } from "../scripts/paths.ts";

const MAP = "docs/superpowers/features.md";
const JOURNEYS = "tests/journeys";

/** Each journey line's test: the file and the test's title, written `path` › `title`. */
function mapped(): { path: string; title: string }[] {
  return [...readFileSync(MAP, "utf8").matchAll(/`(tests\/journeys\/[^`]+\.pw\.ts)` › `([^`]+)`/g)].map((m) => ({
    path: m[1] ?? "",
    title: m[2] ?? "",
  }));
}

/** Every test a journey file declares, by its title. */
function declared(): { path: string; title: string }[] {
  return readdirSync(JOURNEYS, { recursive: true, encoding: "utf8" })
    .map((name) => slashed(name))
    .filter((name) => name.endsWith(".pw.ts"))
    .flatMap((name) => {
      const path = join(JOURNEYS, name);
      return [...readFileSync(path, "utf8").matchAll(/\btest\(\s*"([^"]+)"/g)].map((m) => ({ path, title: m[1] ?? "" }));
    });
}

describe("the feature map", () => {
  it("every line names a test that exists", () => {
    const tests = new Set(declared().map(({ path, title }) => `${path} › ${title}`));
    const missing = mapped()
      .filter(({ path, title }) => !existsSync(path) || !tests.has(`${path} › ${title}`))
      .map(({ path, title }) => `${path} › ${title}`);
    expect(mapped().length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  it("every journey test is on a line", () => {
    const lines = new Set(mapped().map(({ path, title }) => `${path} › ${title}`));
    const unmapped = declared()
      .map(({ path, title }) => `${path} › ${title}`)
      .filter((one) => !lines.has(one));
    expect(unmapped).toEqual([]);
  });
});
