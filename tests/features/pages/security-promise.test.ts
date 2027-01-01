import { expect, it } from "bun:test";
import { words } from "../../../src/lib/words/contact/en.ts";

it("promises security researchers the same on GitHub as on ruken.io", async () => {
  const [, rules = "", promise = ""] = words.kinds.security.lines;
  const file = await Bun.file(new URL("../../../SECURITY.md", import.meta.url)).text();
  expect(promise).toContain("we won't take legal action against you");
  expect(file).toContain(promise);
  for (const rule of rules.split(/(?<=\.) /).slice(0, 4)) expect(file).toContain(rule);
});
