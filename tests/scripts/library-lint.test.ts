// The two library lint rules, each with one bad and one good file (spec criteria 1 and 9).
import { describe, expect, it } from "bun:test";
import { checksWords, rawValues, typedWords } from "../../scripts/library-lint.ts";

describe("rawValues (criterion 1)", () => {
  it("finds every raw colour, size, radius and glass value outside the tokens file", () => {
    const bad = `.a { color: #fff; background: rgb(0 0 0 / .5); border: hsl(10 20% 30%); padding: 12px;
      border-radius: 8px; corner-shape: bevel; backdrop-filter: blur(4px); }`;
    expect(rawValues(bad).map((one) => one.what)).toEqual([
      "colour #fff",
      "colour rgb(",
      "colour hsl(",
      "size 12px",
      "radius 8px",
      "size 8px",
      "corner bevel",
      "backdrop-filter",
      "size 4px",
    ]);
  });

  it("lets tokens through", () => {
    const good = `.a { color: var(--chalk); padding: var(--space-3); border-radius: var(--radius-button);
      corner-shape: var(--corner); width: calc(100% - var(--edge)); line-height: 1.2; opacity: 0.5; }`;
    expect(rawValues(good)).toEqual([]);
  });
});

describe("typedWords (criterion 9)", () => {
  it("finds English typed into a block, as text or as a spoken name", () => {
    const bad = `<script lang="ts">let a = "fine in code";</script>
      <button aria-label="Close" title="Shut it">Try again</button><style>.x{}</style>`;
    expect(typedWords(bad)).toEqual(['aria-label="Close"', 'title="Shut it"', "Try again"]);
  });

  it("lets words from the words module through", () => {
    const good = `<script lang="ts">import { words } from "../words/en.ts";</script>
      <button aria-label={words.card.close} title={label}>{words.common.tryAgain}</button>
      {#if busy}<span>{words.button.sending}</span>{/if} <span> · </span> <b>{count}</b>`;
    expect(typedWords(good)).toEqual([]);
  });
});

describe("checksWords (slice 1 criterion 5: the words rule covers routes, features and the shell)", () => {
  it("checks the library's blocks, every route and every feature's Svelte files", () => {
    for (const file of ["src/lib/ui/Button.svelte", "src/routes/+layout.svelte", "src/routes/privacy/+page.svelte",
      "src/features/shell/NoConnection.svelte", "src/features/pages/LongRead.svelte"])
      expect(checksWords(file)).toBe(true);
  });

  it("leaves stories, code files and the words themselves alone", () => {
    for (const file of ["src/stories/Card.stories.svelte", "src/routes/health/+server.ts", "src/lib/words/en.ts",
      "src/features/shell/analytics.ts", "src/app.html"])
      expect(checksWords(file)).toBe(false);
  });
});

describe("bun lint over a whole tree (slice 1 criterion 5)", () => {
  it("fails on English typed into a route or a feature, and passes once it comes from the words", async () => {
    const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const lint = join(import.meta.dir, "../../scripts/library-lint.ts");
    const dir = mkdtempSync(join(tmpdir(), "lint-tree-"));
    try {
      mkdirSync(join(dir, "src/routes"), { recursive: true });
      mkdirSync(join(dir, "src/features/shell"), { recursive: true });
      writeFileSync(join(dir, "src/routes/+page.svelte"), "<h1>Hello there</h1>");
      writeFileSync(join(dir, "src/features/shell/Frame.svelte"), '<button aria-label="Close">{words.common.close}</button>');
      const bad = Bun.spawnSync(["node", lint], { cwd: dir });
      expect(bad.exitCode).toBe(1);
      expect(bad.stderr.toString()).toContain("src/routes/+page.svelte: Hello there is typed in");
      expect(bad.stderr.toString()).toContain('src/features/shell/Frame.svelte: aria-label="Close" is typed in');

      writeFileSync(join(dir, "src/routes/+page.svelte"), "<h1>{words.wordmark.name}</h1>");
      writeFileSync(join(dir, "src/features/shell/Frame.svelte"), "<button aria-label={words.common.close}>{words.common.close}</button>");
      expect(Bun.spawnSync(["node", lint], { cwd: dir }).exitCode).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
