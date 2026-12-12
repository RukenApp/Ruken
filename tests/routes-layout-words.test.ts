// The root layout picks the person's words once and sets them in context for every block below it (spec slice 1,
// criterion 5): no module-level words, because a Worker shares modules between people with different languages.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../src/routes/+layout.svelte", import.meta.url), "utf8");
const server = readFileSync(new URL("../src/routes/+layout.server.ts", import.meta.url), "utf8");

describe("the root layout's words", () => {
  it("sets the picked words in context", () => {
    expect(layout).toMatch(/setWords\(\s*pickWords\(\s*data\.languages\s*\)\s*\)/);
  });

  it("never imports a language file directly", () => {
    expect(layout).not.toMatch(/words\/en\.ts/);
  });

  it("reads the languages from the request", () => {
    expect(server).toMatch(/wantedLanguages\(\s*request\.headers\.get\(\s*"accept-language"\s*\)\s*\)/);
  });
});
