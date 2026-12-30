// One words file per language (spec 2026-12-12 slice 1, criterion 5): en.ts is the shape, a file that misses a key
// fails the type check, and a new language is one new file the app picks with no other change.
import { describe, expect, it } from "bun:test";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Component } from "svelte";
import { build, createServer, type Rolldown } from "vite";
import { words as en } from "../../../src/lib/words/en.ts";
import { pickWords, type WordsShape } from "../../../src/lib/words/index.ts";
import { languageFor, languageOf } from "../../../src/lib/words/languages.ts";
import { pickHelpWords } from "../../../src/lib/words/help/index.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { pickSiteWords } from "../../../src/lib/words/site/index.ts";
import { pickMakerWords } from "../../../src/lib/words/maker/index.ts";

const FOLDER = join(import.meta.dir, "../../../src/lib/words");

/** en.ts made into another language's file: its own code, one changed word, and the shape check. */
function fixtureLanguage(code: string, back: string): string {
  return readFileSync(join(FOLDER, "en.ts"), "utf8")
    .replace('locale: "en"', `locale: "${code}"`)
    .replace('back: "Back"', `back: "${back}"`)
    .replace('feed: "Feed"', `feed: "${code} Feed"`)
    .replace(/\} as const;/, "} as const satisfies WordsShape;")
    .replace(/^/, 'import type { WordsShape } from "./shape.ts";\n');
}

/** Type errors in a words folder copy holding one extra file. */
function typeErrors(file: string, text: string): string[] {
  const dir = mkdtempSync(join(tmpdir(), "words-types-"));
  try {
    copyEnglish(dir);
    writeFileSync(join(dir, file), text);
    const program = ts.createProgram([join(dir, file)], {
      strict: true,
      noEmit: true,
      allowImportingTsExtensions: true,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      types: [],
    });
    return ts
      .getPreEmitDiagnostics(program)
      .filter(d => d.file?.fileName.endsWith(file))
      .map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Every key path in a words object, lists and words that take a value counted as leaves. */
function keyPaths(value: unknown, at = ""): string[] {
  if (typeof value !== "object" || value === null) return [at];
  return Object.entries(value).flatMap(([key, inner]) => keyPaths(inner, at ? `${at}.${key}` : key));
}

describe("the shape check", () => {
  it("passes a language file with every key", () => {
    expect(typeErrors("zz.ts", fixtureLanguage("zz", "Zback"))).toEqual([]);
  });

  it("fails a language file that misses a key en.ts has", () => {
    const missing = fixtureLanguage("zz", "Zback").replace(/\n\s*undo: "Undo",/, "");
    expect(missing).not.toContain('undo: "Undo"');
    expect(typeErrors("zz.ts", missing).join("\n")).toContain("undo");
  });

  it("fails a language file whose list is shorter than en.ts's", () => {
    const short = fixtureLanguage("zz", "Zback").replace(/"November",\s*"December"/, '"November"');
    expect(short).not.toContain('"December"');
    expect(typeErrors("zz.ts", short)).not.toEqual([]);
  });

  it("is used by every language file in the folder, and each has en.ts's keys and its own code", async () => {
    const files = readdirSync(FOLDER).filter(name => name.endsWith(".ts") && languageOf(name));
    expect(files).toContain("en.ts");
    for (const name of files) {
      const words = ((await import(join(FOLDER, name))) as { words: WordsShape }).words;
      expect(keyPaths(words)).toEqual(keyPaths(en));
      expect(words.locale).toBe(name.replace(/\.ts$/, ""));
      if (name !== "en.ts") expect(readFileSync(join(FOLDER, name), "utf8")).toContain("satisfies WordsShape");
    }
  });

  it("goes by the same name inside every file, since the words of one page are picked by it", async () => {
    for (const name of readdirSync(FOLDER, { recursive: true, encoding: "utf8" }).filter(
      path => path.endsWith(".ts") && languageOf(path.replaceAll("\\", "/")),
    )) {
      const { words } = (await import(join(FOLDER, name))) as { words: { locale?: string } };
      if (words.locale !== undefined) expect(words.locale, name).toBe(languageOf(name.replaceAll("\\", "/"))!.language);
    }
  });
});

describe("pickWords", () => {
  it("gives English when nothing is asked for or nothing matches", () => {
    expect(pickWords()).toBe(en);
    expect(pickWords(["xx-YY", "qq"])).toBe(en);
  });

  it("names only files that are named for a language", () => {
    expect(
      ["./en.ts", "./pt-BR.ts", "./maker/zh-Hans.ts", "./format.ts", "./shape.ts", "./maker/index.ts"].map(languageOf),
    ).toEqual([
      { language: "en", folder: "" },
      { language: "pt-BR", folder: "" },
      { language: "zh-Hans", folder: "maker" },
      null,
      null,
      null,
    ]);
  });
});

describe("languageFor", () => {
  const have = ["en", "es", "pt-BR", "zh-Hans"];
  it.each([
    [["pt-PT", "en"], "pt-BR"],
    [["pt"], "pt-BR"],
    [["pt-br"], "pt-BR"],
    [["es-419"], "es"],
    [["zh"], "zh-Hans"],
    [["zh-CN"], "zh-Hans"],
    [["zh-SG"], "zh-Hans"],
    // Traditional Chinese is written in other letters, so the person's next language comes first.
    [["zh-TW", "es"], "es"],
    [["zh-Hant-HK"], "en"],
    [["", "xx-YY", "not a tag!", "es"], "es"],
    [["en-GB", "es"], "en"],
    [[], "en"],
  ])("gives %p the words in %p", (wanted, language) => expect(languageFor(wanted, have)).toBe(language));
});

it("loads reading words separately and falls back to English", () => {
  for (const key of ["privacy", "cookiePage", "longRead"]) expect(en).not.toHaveProperty(key);
  expect(pickLegalWords("zz").privacy.title).toBe("Privacy");
  expect(pickLegalWords().cookiePage.title).toBe("Cookies");
  expect(pickSiteWords("zz").longRead.shortVersion).toBe("The short version");
  expect(pickHelpWords("zz").locale).toBe("en");
});

it("picks English maker words by default and keeps them out of the shared words", () => {
  expect(pickMakerWords().questions.when).toBe("When can people play it?");
  expect(pickMakerWords(["xx-YY", "qq"]).content.topics.scary).toBe("Scary bits");
  expect(pickWords()).not.toHaveProperty("questions");
  expect(pickWords()).not.toHaveProperty("content");
});

/** The words folder with English alone, so a made-up language is the only other one. */
const copyEnglish = (dir: string) =>
  cpSync(FOLDER, dir, { recursive: true, filter: from => !/\/(?!en\.)[a-z]{2}(?:-\w+)?\.ts$/.test(from) });

describe("a second language is one new file", () => {
  it("is picked by the app's own index with no other change", async () => {
    // A copy of the real folder, so the real index.ts runs under Vite (as the app does) and finds the new file.
    const dir = mkdtempSync(join(tmpdir(), "words-folder-"));
    copyEnglish(dir);
    writeFileSync(join(dir, "zz.ts"), fixtureLanguage("zz", "Zback"));
    writeFileSync(join(dir, "pt-BR.ts"), fixtureLanguage("pt-BR", "Voltar"));
    writeFileSync(
      join(dir, "maker/zz.ts"),
      readFileSync(join(FOLDER, "maker/en.ts"), "utf8")
        .replace('locale: "en"', 'locale: "zz"')
        .replace('now: "Right away"', 'now: "Znow"'),
    );
    const vite = await createServer({
      root: dir,
      configFile: false,
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false },
      appType: "custom",
    });
    try {
      const { speak, spoken } = (await vite.ssrLoadModule(
        "/every.ts",
      )) as typeof import("../../../src/lib/words/every.ts");
      const index = (await vite.ssrLoadModule("/index.ts")) as typeof import("../../../src/lib/words/index.ts");
      // All are known at once, and each is read when someone first asks for it.
      expect(spoken.toSorted()).toEqual(["en", "pt-BR", "zz"]);
      expect([...index.languages.keys()]).toEqual(["en"]);
      await speak("zz");
      await speak("zz");
      expect([...index.languages.keys()]).toEqual(["en", "zz"]);
      await speak("pt-BR");
      const { languageFor } = (await vite.ssrLoadModule(
        "/languages.ts",
      )) as typeof import("../../../src/lib/words/languages.ts");
      expect([...index.languages.keys()].sort()).toEqual(["en", "pt-BR", "zz"]);
      expect(index.pickWords(["zz"]).common.back).toBe("Zback");
      expect(index.pickWords(languageFor(["pt-PT", "en"])).common.back).toBe("Voltar");
      expect(index.pickWords(languageFor(["zz-QQ"])).locale).toBe("zz");
      expect(index.pickWords("fr").locale).toBe("en");
      const maker = (await vite.ssrLoadModule(
        "/maker/index.ts",
      )) as typeof import("../../../src/lib/words/maker/index.ts");
      expect(maker.pickMakerWords(["fr", "zz"]).questions.now).toBe("Znow");
      expect(maker.pickMakerWords("pt-BR").locale).toBe("en");
    } finally {
      await vite.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("a browser", () => {
  it("brings English with the page, and another language only when the page is in it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "words-folder-"));
    copyEnglish(dir);
    writeFileSync(join(dir, "zz.ts"), fixtureLanguage("zz", "Zback"));
    writeFileSync(join(dir, "yy.ts"), fixtureLanguage("yy", "Yback"));
    writeFileSync(
      join(dir, "page.ts"),
      `import { pickWords } from "./index.ts";
      export const page = async (language) => {
        if (language !== "en") await import("./loading.ts").then(({ loadWords }) => loadWords(language));
        return pickWords(language).common.back;
      };`,
    );
    try {
      const { output } = (await build({
        root: dir,
        configFile: false,
        logLevel: "silent",
        build: {
          write: true,
          outDir: "out",
          modulePreload: false,
          minify: false,
          rolldownOptions: {
            input: join(dir, "page.ts"),
            preserveEntrySignatures: "strict",
            output: { entryFileNames: "page.js" },
          },
        },
      })) as Rolldown.RolldownOutput;
      const holding = (word: string) => output.filter(file => file.type === "chunk" && file.code.includes(word));
      expect(holding("Zback")).toHaveLength(1);
      expect(holding("Yback")).toHaveLength(1);
      expect(holding("Zback")[0]!.fileName).not.toBe(holding("Yback")[0]!.fileName);
      const entry = output.find(file => file.fileName === "page.js") as Rolldown.OutputChunk;
      expect(entry.code).not.toMatch(/Zback|Yback/);
      const { page } = (await import(join(dir, "out/page.js"))) as { page: (language: string) => Promise<string> };
      expect(await page("en")).toBe("Back");
      expect(await page("zz")).toBe("Zback");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("the blocks speak the picked language", () => {
  it("renders a library block with the fixture language's word, and English with none set", async () => {
    const dir = mkdtempSync(join(tmpdir(), "words-folder-"));
    copyEnglish(dir);
    writeFileSync(join(dir, "zz.ts"), fixtureLanguage("zz", "Zback"));
    const words = await createServer({
      root: dir,
      configFile: false,
      logLevel: "silent",
      server: { middlewareMode: true, hmr: false },
      appType: "custom",
    });
    const repo = join(import.meta.dir, "../../..");
    // The repo's tsconfig extends SvelteKit's generated one, which only `svelte-kit sync` writes (bun check runs it;
    // the unit job does not), and Vite reads it to compile the block.
    expect(Bun.spawnSync([join(repo, "node_modules/.bin/svelte-kit"), "sync"], { cwd: repo }).exitCode).toBe(0);
    const app = await createServer({
      root: repo,
      configFile: false,
      logLevel: "silent",
      plugins: [svelte()],
      server: { middlewareMode: true, hmr: false },
      appType: "custom",
    });
    try {
      await ((await words.ssrLoadModule("/every.ts")) as typeof import("../../../src/lib/words/every.ts")).speak("zz");
      const index = (await words.ssrLoadModule("/index.ts")) as typeof import("../../../src/lib/words/index.ts");
      const zz = index.pickWords("zz");
      const { WORDS } = (await app.ssrLoadModule(
        "/src/lib/ui/words.ts",
      )) as typeof import("../../../src/lib/ui/words.ts");
      const { render } = (await app.ssrLoadModule("svelte/server")) as typeof import("svelte/server");
      const MenuBar = ((await app.ssrLoadModule("/src/lib/ui/MenuBar.svelte")) as { default: Component }).default;
      expect(render(MenuBar, { props: { current: "feed" }, context: new Map([[WORDS, zz]]) }).body).toContain(
        "zz Feed",
      );
      const english = render(MenuBar, { props: { current: "feed" } }).body;
      expect(english).toContain('"Feed"');
      expect(english).not.toContain("zz Feed");
    } finally {
      await Promise.all([words.close(), app.close()]);
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
