import { expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import { FOR_READERS } from "../../../src/features/languages/languages.ts";
import { strange } from "../../../src/features/languages/readers.ts";

it("writes for readers in every language Ruken is in", () => {
  const files = readdirSync("src/lib/words").flatMap(
    file => /^([a-z]{2}(?:-[A-Z][A-Za-z]+)?)\.ts$/.exec(file)?.[1] ?? [],
  );
  expect(["en", ...FOR_READERS].toSorted()).toEqual(files.toSorted());
});

const NEWS = "Read https://moss.example/news or write to dig@moss.example.";
it.each([
  ["https://moss.example/newsをご覧ください。dig@moss.exampleへ。", false],
  ["Lis https://moss.example/news.", false],
  ["(www.moss.example)", true],
  ["Lis https://moss.example/new", true],
  ["Lis https://moss.example/news/evil", true],
  ["Écris à me@moss.example", true],
  ["https://例え.example", true],
  ["Lis les nouvelles.", false],
])("knows an address that the English doesn't have: %s", (to, is) => expect(strange(to, NEWS)).toBe(is));
