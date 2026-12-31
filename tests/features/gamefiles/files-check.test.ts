import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { answering } from "../../../src/lib/server/answering.ts";
import { languages } from "../../../src/lib/words/index.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words } from "../../../src/lib/words/maker/en.ts";
import {
  checkGameFiles as check,
  isMissingIndexHtml,
  MAX_FILE_BYTES,
  MAX_UNREAL_FILE_BYTES,
  MAX_GAME_BYTES,
  MAX_GAME_FILES,
  refusalFor,
  safePath,
  type PulledFile,
} from "../../../src/features/gamefiles/files-check.ts";

/** What whoever asked is told. What the game keeps of it has tests of its own, at the end. */
function checkGameFiles(...of: Parameters<typeof check>) {
  const answer = check(...of);
  return answer.ok ? answer : { ok: answer.ok, problem: answer.problem };
}

const file = (path: string, size = 100): PulledFile => ({ path, size, kind: "file" });

const tiny: PulledFile[] = [file("index.html", 100), file("main.js", 200), file("img/a.png", 300)];
const INDEX = '<script src="main.js"></script>';

describe("the limits", () => {
  it("are the maker limits in decimal bytes", () => {
    expect(MAX_GAME_BYTES).toBe(500_000_000);
    expect(MAX_GAME_FILES).toBe(1_500);
    expect(MAX_FILE_BYTES).toBe(50_000_000);
  });
});

it("counts code points after NFC, including characters that expand when normalized", () => {
  const expanded = "b".repeat(299) + "\u0344";
  expect([...expanded.normalize("NFC")]).toHaveLength(301);
  expect(safePath(expanded)).toBeNull();
  expect(safePath("🎮".repeat(300))).toBe("🎮".repeat(300));
  expect(safePath("e\u0301".repeat(300))).toBe("é".repeat(300));
});

describe("checkGameFiles", () => {
  it("accepts a game and answers its count and its bytes", () => {
    expect(checkGameFiles(tiny, INDEX)).toEqual({ ok: true, fileCount: 3, totalBytes: 600 });
  });

  it("refuses a folder with no files", () => {
    expect(checkGameFiles([], null)).toEqual({
      ok: false,
      problem: "We couldn't find that folder on GitHub. Check the folder's name and try again.",
    });
  });

  it("refuses a game with no index.html at the top", () => {
    expect(checkGameFiles([file("main.js")], null)).toEqual({
      ok: false,
      problem: "We couldn't find an index.html at the top of that folder. Ruken starts a game from index.html.",
    });
  });

  it("refuses a link to another file, naming it", () => {
    const files: PulledFile[] = [...tiny, { path: "assets/shortcut", size: 10, kind: "link" }];
    expect(checkGameFiles(files, INDEX)).toEqual({
      ok: false,
      problem:
        "assets/shortcut is a link to another file. Ruken copies real files only. Replace it with the file itself.",
    });
  });

  // A repository that keeps its big files in Git LFS, or holds a link, is refused by name.
  it("refuses a file kept in Git LFS, naming it", () => {
    const files: PulledFile[] = [...tiny, { path: "sound/theme.ogg", size: 130, kind: "lfs" }];
    expect(checkGameFiles(files, INDEX)).toEqual({
      ok: false,
      problem:
        "sound/theme.ogg is stored with Git LFS, which Ruken can't copy yet. Upload the file itself to GitHub instead.",
    });
  });

  it("names the link before the LFS file: the first failing rule wins", () => {
    const files: PulledFile[] = [
      ...tiny,
      { path: "b-lfs", size: 130, kind: "lfs" },
      { path: "a-link", size: 10, kind: "link" },
    ];
    expect(checkGameFiles(files, INDEX)).toEqual({
      ok: false,
      problem: "a-link is a link to another file. Ruken copies real files only. Replace it with the file itself.",
    });
  });

  it.each(["../x.js", "a//b.js", "a\\b.js", "a%2fb.js", "x/./y.js", "a".repeat(301)])(
    "refuses the file name %j that Ruken cannot serve",
    path => {
      expect(checkGameFiles([...tiny, file(path)], INDEX)).toEqual({
        ok: false,
        problem: `One of your files has a name Ruken can't use: ${path}. Rename it and try again.`,
      });
    },
  );

  it("refuses more files than the limit", () => {
    const many = [
      file("index.html", 1),
      ...Array.from({ length: MAX_GAME_FILES }, (_, i) => file(`f/${String(i)}.js`, 1)),
    ];
    expect(checkGameFiles(many, INDEX)).toEqual({
      ok: false,
      problem: "Your game has 1,501 files. The most Ruken takes is 1,500.",
    });
  });

  it("refuses one file over its limit, in whole megabytes rounded up", () => {
    const files = [...tiny, file("assets/big.bin", MAX_FILE_BYTES + 1)];
    expect(checkGameFiles(files, INDEX)).toEqual({
      ok: false,
      problem: "assets/big.bin is 51 MB. The biggest single file Ruken takes is 50 MB.",
    });
  });

  it("takes Unreal's engine, which is one big file, and still refuses one over its own limit", () => {
    const engine = "Moss/Binaries/Wasm/Moss-Wasm-Shipping.wasm";
    const build = (size: number, path = engine) =>
      checkGameFiles([...tiny, file(path, size), file("Moss/Content/Paks/Moss-Wasm.ucas", 58_000_000)], INDEX);
    expect(MAX_UNREAL_FILE_BYTES).toBe(200_000_000);
    expect(build(140_000_000)).toMatchObject({ ok: true, totalBytes: 198_000_600 });
    expect(build(200_000_001)).toEqual({
      ok: false,
      problem: `${engine} is 201 MB. The biggest single file Ruken takes is 200 MB.`,
    });
    // A big file of any other game stays too big.
    expect(build(140_000_000, "game.wasm")).toEqual({
      ok: false,
      problem: "game.wasm is 140 MB. The biggest single file Ruken takes is 50 MB.",
    });
  });

  it("refuses a game that is too big in all", () => {
    // Twelve files of 45 MB are each under the file limit and 540 MB together (the index is empty, so the sum is exact).
    const files = [
      file("index.html", 0),
      ...Array.from({ length: 12 }, (_, i) => file(`d/${String(i)}.bin`, 45_000_000)),
    ];
    expect(checkGameFiles(files, INDEX)).toEqual({
      ok: false,
      problem: "Your game's files add up to 540 MB. The most Ruken takes is 500 MB.",
    });
  });

  it("accepts an address that starts with two slashes or a scheme", () => {
    const html = '<script src="//cdn.example/x.js"></script><link href="https://example/x.css">';
    expect(checkGameFiles(tiny, html)).toEqual({ ok: true, fileCount: 3, totalBytes: 600 });
  });

  // A game whose index.html loads /assets/main.js from the top of the site is refused at the
  // pull, with words that say how to fix it, and is never live and broken.
  it("names the first address that starts at the top of the site", () => {
    expect(checkGameFiles(tiny, '<script src="/assets/main.js"></script>')).toEqual({
      ok: false,
      problem:
        "index.html asks for /assets/main.js, with a slash at the start. Take that slash off so it reads assets/main.js. On Ruken your game sits in its own folder.",
    });
  });

  it("finds a top-of-site address in href and in single quotes, and takes the first", () => {
    const html = "<link href='/css/a.css'><script src=\"/js/b.js\"></script>";
    expect(checkGameFiles(tiny, html)).toEqual({
      ok: false,
      problem:
        "index.html asks for /css/a.css, with a slash at the start. Take that slash off so it reads css/a.css. On Ruken your game sits in its own folder.",
    });
  });
});

describe("isMissingIndexHtml", () => {
  it("is true for the refusal about no index.html, and for no other refusal", () => {
    const missing = checkGameFiles([file("main.js")], null);
    const empty = checkGameFiles([], null);
    expect(missing.ok).toBe(false);
    expect(empty.ok).toBe(false);
    expect(!missing.ok && isMissingIndexHtml(missing.problem)).toBe(true);
    expect(!empty.ok && isMissingIndexHtml(empty.problem)).toBe(false);
  });
});

describe("why a game's files were refused, read later by someone else", () => {
  const theirs = {
    ...words,
    questions: { ...words.questions, noPull: "zz none" },
    gameFiles: {
      ...words.gameFiles,
      noFolder: "zz no folder",
      noIndex: "zz no index",
      ...Object.fromEntries(
        (["link", "lfs", "name", "count", "size", "total", "slash", "program", "room"] as const).map(which => [
          which,
          (...said: string[]) => ["zz", which, ...said].join("|"),
        ]),
      ),
    },
  };
  beforeAll(() => addWords({ "./maker/de.ts": theirs }));
  afterAll(() => {
    languages.delete("de");
  });

  it.each([
    [[], null, "zz no folder"],
    [[file("main.js")], null, "zz no index"],
    [[...tiny, { ...file("a (1).js"), kind: "link" as const }], INDEX, "zz|link|a (1).js"],
    [[...tiny, { ...file("big.wasm"), kind: "lfs" as const }], INDEX, "zz|lfs|big.wasm"],
    [[...tiny, file("../up.js")], INDEX, "zz|name|../up.js"],
    [Array.from({ length: 1501 }, (_, n) => file(n + ".js")), INDEX, "zz|count|1.501|1.500"],
    [[...tiny, file("50 MB.bin", 1_234_000_000)], INDEX, "zz|size|50 MB.bin|1.234 MB|50 MB"],
    [Array.from({ length: 30 }, (_, n) => file(n + ".js", 40_000_000)), INDEX, "zz|total|1.200 MB|500 MB"],
    [tiny, '<script src="/js/main.js"></script>', "zz|slash|/js/main.js"],
    [[...tiny, file("get/Setup.EXE")], INDEX, "zz|program|get/Setup.EXE"],
  ])("is kept in English, and said in their language", (entries, index, said) => {
    const english = check(entries, index),
      german = answering({ language: "de" }, () => check(entries, index));
    if (english.ok || german.ok) throw new Error("It was taken");
    expect(german).toEqual({ ok: false, problem: said, kept: english.problem });
    expect(answering({ language: "de" }, () => refusalFor(english.problem))).toBe(said);
    expect(refusalFor(english.problem)).toBe(english.problem);
  });

  it("says a game has no files yet, and leaves a sentence it doesn't know", () => {
    expect(answering({ language: "de" }, () => [words.questions.noPull, "An older sentence."].map(refusalFor))).toEqual(
      ["zz none", "An older sentence."],
    );
  });
});

it("refuses programs for a computer or a phone, and lets in what games really bring", () => {
  for (const path of ["a.exe", "a.msi", "win/run.EXE", "a.apk", "a.dmg", "lib/a.jar", "a.scr"])
    expect(check([...tiny, file(path)], INDEX), path).toMatchObject({ ok: false });
  for (const path of [
    "_framework/System.dll",
    "build.sh",
    "gradlew.bat",
    "a.ps1",
    "game.pck",
    "a.wasm",
    "exe",
    "exe.js",
    "play.com/a.js",
  ])
    expect(check([...tiny, file(path)], INDEX), path).toMatchObject({ ok: true });
});
