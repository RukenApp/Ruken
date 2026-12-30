// The library lint rules, each with bad and good files (spec criteria 1 and 9, and giving the focus).
import { describe, expect, it } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { bareFocus, checksWords, rawValues, readsEnglishDirectly, typedWords } from "../../scripts/library-lint.ts";

describe("rawValues (criterion 1)", () => {
  it("finds every raw colour, size, radius and glass value outside the tokens file", () => {
    const bad = `.a { color: #fff; background: rgb(0 0 0 / .5); border: hsl(10 20% 30%); padding: 12px;
      border-radius: 8px; corner-shape: bevel; backdrop-filter: blur(4px); }`;
    expect(rawValues(bad).map(one => one.what)).toEqual([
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
    for (const file of [
      "src/lib/ui/Button.svelte",
      "src/routes/+layout.svelte",
      "src/routes/(public)/privacy/+page.svelte",
      "src/features/shell/NoConnection.svelte",
      "src/features/pages/LongRead.svelte",
    ])
      expect(checksWords(file)).toBe(true);
  });

  it("leaves stories, code files and the words themselves alone", () => {
    for (const file of [
      "src/stories/Card.stories.svelte",
      "src/routes/health/+server.ts",
      "src/lib/words/en.ts",
      "src/features/shell/analytics.ts",
      "src/app.html",
    ])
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
      writeFileSync(
        join(dir, "src/features/shell/Frame.svelte"),
        '<button aria-label="Close">{words.common.close}</button>',
      );
      const bad = Bun.spawnSync(["node", lint], { cwd: dir });
      expect(bad.exitCode).toBe(1);
      expect(bad.stderr.toString()).toContain("src/routes/+page.svelte: Hello there is typed in");
      expect(bad.stderr.toString()).toContain('src/features/shell/Frame.svelte: aria-label="Close" is typed in');

      writeFileSync(join(dir, "src/routes/+page.svelte"), "<h1>{words.wordmark.name}</h1>");
      writeFileSync(
        join(dir, "src/features/shell/Frame.svelte"),
        "<button aria-label={words.common.close}>{words.common.close}</button>",
      );
      expect(Bun.spawnSync(["node", lint], { cwd: dir }).exitCode).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("typedWords reads props and strings in expressions (review of PR 83, finding 1)", () => {
  it("finds English handed to a block as a prop, in single quotes, or as a string in an expression", () => {
    const bad = `<Button label="Save game" /><MessagePage heading="Page not found" /><Field label="Phone number" />
      <img alt='A frog' /><p aria-description="Opens the game">{"Hello there"}</p>
      <span>{open ? "Close it" : "Open it"}</span><Tile name={\`Leaf Jump\`} />`;
    expect(typedWords(bad)).toEqual([
      'label="Save game"',
      'heading="Page not found"',
      'label="Phone number"',
      'alt="A frog"',
      'aria-description="Opens the game"',
      "Hello there",
      "Close it",
      "Open it",
      "Leaf Jump",
    ]);
  });

  it("lets names, states, addresses, styling, key names and code through", () => {
    const good = `<Button variant="main" state="rest" data-state="ready" href="/privacy" name="nowifi" type="button"
      class="Big wide" style="color: var(--chalk)" id="Top" />
      <svg viewBox="0 0 24 24"><path d="M3 11L12 4" /></svg>
      <svelte:window onkeydown={(event) => { if (event.key === "Escape") close(); }} />
      <div data-state={open ? "open" : "closed"} hidden={look !== "Done"}>{words.common.close}</div>
      <p>{label}</p> <b>{count}</b>
      {#if look === "done"}{@render children()}{/if}
      <span style:--up={typing ? \`\${up / 16}rem\` : undefined}>{words.common.back}</span>
      {open /* the card's own state */ ? words.common.close : words.common.more}`;
    expect(typedWords(good)).toEqual([]);
  });
});

describe("readsEnglishDirectly (review of PR 83, finding 2)", () => {
  it("refuses a block, route or feature importing en.ts, and lets the words code and stories read it", () => {
    const english = 'import { words } from "../words/en.ts";';
    expect(readsEnglishDirectly("src/lib/ui/Button.svelte", english)).toBe(true);
    expect(readsEnglishDirectly("src/routes/+page.svelte", 'import { words } from "$lib/words/en";')).toBe(true);
    expect(readsEnglishDirectly("src/features/shell/Frame.svelte", english)).toBe(true);
    expect(readsEnglishDirectly("src/lib/ui/words.ts", 'import { words as en } from "../words/en.ts";')).toBe(false);
    expect(readsEnglishDirectly("src/stories/Gamepad.stories.svelte", english)).toBe(false);
    expect(readsEnglishDirectly("src/lib/ui/Button.svelte", 'import { getWords } from "./words.ts";')).toBe(false);
  });
});

it("catches dynamic English imports and template text on either side of a value", () => {
  expect(readsEnglishDirectly("src/routes/+page.svelte", 'import("../lib/words/en.ts")')).toBe(true);
  expect(typedWords("<p>{`Hello ${name} Try again`}</p>")).toEqual(["Hello", "Try again"]);
  expect(typedWords("<p>{`${words.greeting}`}</p>")).toEqual([]);
});

it("skips generated source while still scanning its siblings", () => {
  const cwd = mkdtempSync(join(tmpdir(), "library-lint-"));
  const lint = () => Bun.spawnSync([process.execPath, resolve("scripts/library-lint.ts")], { cwd }).exitCode;
  try {
    mkdirSync(join(cwd, "src/generated"), { recursive: true });
    writeFileSync(join(cwd, "src/generated/schema.ts"), 'const sample = "10px";');
    expect(lint()).toBe(0);
    writeFileSync(join(cwd, "src/style.css"), "p { padding: 10px; }");
    expect(lint()).toBe(1);
  } finally {
    rmSync(cwd, { recursive: true });
  }
});

it("refuses direct imports of a feature's English words", () => {
  const route = "src/routes/make/page/+page.svelte";
  expect(readsEnglishDirectly(route, 'import { words } from "$lib/words/profiles/en.ts"')).toBe(true);
  expect(readsEnglishDirectly(route, "import('../words/maker/en')")).toBe(true);
  expect(readsEnglishDirectly(route, 'import { pickProfileWords } from "$lib/words/profiles/index.ts"')).toBe(false);
});

it("names a bare focus only after a wait for the page to be drawn, in the same function", () => {
  const component = (body: string) => `<script lang="ts">\n${body}\n</script>`;
  expect(bareFocus(component("  async function close() {\n    await tick();\n    opener?.focus();\n  }"))).toEqual([
    "opener?.focus();",
  ]);
  expect(bareFocus(component("  const back = () => void tick().then(() => tile.focus());"))).toEqual([
    "tick().then(() => tile.focus());",
  ]);
  expect(bareFocus(component("  async function close() {\n    await tick();\n    giveFocus(opener);\n  }"))).toEqual(
    [],
  );
  expect(
    bareFocus(
      component("  async function draw() {\n    await tick();\n  }\n  function press() {\n    next.focus();\n  }"),
    ),
  ).toEqual([]);
});
