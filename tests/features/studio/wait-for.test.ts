// How long a save in the studio waits for its answer (src/features/studio/answers.ts).
import { expect, it } from "bun:test";
import { waitFor } from "../../../src/features/studio/answers.ts";

it("waits long for what brings or copies a game's files, and not for the rest", () => {
  const long = [
      "/zip/u1",
      "/zip/u1?version=v2",
      "/versions/new",
      "/versions/v2/files",
      "/versions/v2/send",
      "/state",
      "/send",
      "/ok",
    ],
    short = ["/zip", "/updates", "/versions", "/versions/v2", "/versions/new-one", "/extras/12", "/answers"];
  for (const end of long) expect(waitFor("/api/make/fox" + end, {})).toBe(300_000);
  for (const end of short) expect(waitFor("/api/make/fox" + end, {})).toBe(30_000);
  expect(waitFor("/api/make/fox/answers", { question: "files" })).toBe(300_000);
  expect(waitFor("/api/make/fox/answers", null)).toBe(30_000);
});
