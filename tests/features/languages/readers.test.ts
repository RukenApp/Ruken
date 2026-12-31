import { expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import { FOR_READERS } from "../../../src/features/languages/languages.ts";

it("writes for readers in every language Ruken is in", () => {
  const files = readdirSync("src/lib/words").flatMap(
    file => /^([a-z]{2}(?:-[A-Z][A-Za-z]+)?)\.ts$/.exec(file)?.[1] ?? [],
  );
  expect(["en", ...FOR_READERS].toSorted()).toEqual(files.toSorted());
});
