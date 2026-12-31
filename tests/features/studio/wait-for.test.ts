// How long a save in the studio waits for its answer (src/features/studio/answers.ts).
import { expect, it } from "bun:test";
import { globSync } from "node:fs";
import { waitFor } from "../../../src/features/studio/answers.ts";

it("waits long for what brings or copies a game's files, and not for the rest", () => {
  const at = "src/routes/api/make/[game]";
  const long = globSync("**/+server.ts", { cwd: at })
    .map(path => "/" + path.slice(0, -"/+server.ts".length))
    .filter(path => waitFor("/api/make/fox" + path.replace(/\[.*?\]/g, "one"), {}) === 300_000);
  expect(long.sort()).toEqual([
    "/editions/[edition]/files",
    "/editions/[edition]/send",
    "/ok",
    "/send",
    "/state",
    "/versions/new",
    "/zip/[upload]",
  ]);
  expect(waitFor("/api/make/fox/zip/u1?version=v2", {})).toBe(300_000);
  expect(waitFor("/api/make/fox/answers", { question: "files" })).toBe(300_000);
  expect(waitFor("/api/make/fox/answers", null)).toBe(30_000);
});
