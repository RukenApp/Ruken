import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { QUESTIONS, RESERVED_GAME_SLUGS } from "../../../src/features/games/games.ts";
import { match } from "../../../src/params/question.ts";
import { pickMakerWords } from "../../../src/lib/words/maker/index.ts";

it("reserves every fixed address beside a game", () => {
  for (const folder of readdirSync("src/routes/make", { withFileTypes: true })) {
    if (folder.isDirectory() && !folder.name.startsWith("["))
      expect(RESERVED_GAME_SLUGS.has(folder.name), folder.name).toBe(true);
  }
  for (const question of QUESTIONS) expect(match(question)).toBe(true);
  expect(match("agreement")).toBe(false);
});

it("shows the full version five deal unchanged", () => {
  const deal = readFileSync("src/features/games/library/maker-agreement-v5.txt", "utf8");
  expect(pickMakerWords().studio.points.join("\n")).toBe(deal.trim());
});
