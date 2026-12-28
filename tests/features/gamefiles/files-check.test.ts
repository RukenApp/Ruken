import { describe, expect, it } from "bun:test";
import {
  checkGameFiles,
  isMissingIndexHtml,
  MAX_FILE_BYTES,
  MAX_UNREAL_FILE_BYTES,
  MAX_GAME_BYTES,
  MAX_GAME_FILES,
  safePath,
  type PulledFile,
} from "../../../src/features/gamefiles/files-check.ts";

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
      problem:
        "We couldn't find an index.html at the top of that folder. Ruken starts a game from index.html.",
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
      problem:
        "a-link is a link to another file. Ruken copies real files only. Replace it with the file itself.",
    });
  });

  it.each(["../x.js", "a//b.js", "a\\b.js", "a%2fb.js", "x/./y.js", "a".repeat(301)])(
    "refuses the file name %j that Ruken cannot serve",
    (path) => {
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
    const build = (size: number, path = engine) => checkGameFiles([...tiny, file(path, size), file("Moss/Content/Paks/Moss-Wasm.ucas", 58_000_000)], INDEX);
    expect(MAX_UNREAL_FILE_BYTES).toBe(200_000_000);
    expect(build(140_000_000)).toMatchObject({ ok: true, totalBytes: 198_000_600 });
    expect(build(200_000_001)).toEqual({ ok: false, problem: `${engine} is 201 MB. The biggest single file Ruken takes is 200 MB.` });
    // A big file of any other game stays too big.
    expect(build(140_000_000, "game.wasm")).toEqual({ ok: false, problem: "game.wasm is 140 MB. The biggest single file Ruken takes is 50 MB." });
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
