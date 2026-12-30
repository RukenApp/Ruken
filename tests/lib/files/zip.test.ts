import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zipEntries, type ZipEntry } from "../../../src/lib/files/zip.ts";
import { ranged, zipOf, type Zipped } from "../../support/zip.ts";

const text = (entry: ZipEntry) => new Response(entry.stream()).text();
const reason = (work: Promise<unknown>) =>
  work.then(
    () => "fine",
    (error: { reason?: string }) => error.reason ?? String(error),
  );
const open = async (files: Zipped[], note?: string) => zipEntries(ranged(await zipOf(files, note)));

it("reads files that are stored or deflated, folders, links and a note at the end", async () => {
  const long = "Catch the stars. ".repeat(5000);
  const found = await open(
    [
      { path: "top/" },
      { path: "top\\index.html", content: "<p>Hi" },
      { path: "top/a é.js", content: long, deflate: true },
      { path: "top/empty.txt" },
      { path: "top/link", content: "/etc/passwd", mode: 0o120777 },
      { path: "top/run.sh", content: "x", mode: 0o100755 },
    ],
    "PK\x05\x06 made by hand",
  );
  expect(found.map(({ path, kind, size }) => [path, kind, size])).toEqual([
    ["top/", "directory", 0],
    ["top/index.html", "file", 5],
    ["top/a é.js", "file", long.length],
    ["top/empty.txt", "file", 0],
    ["top/link", "link", 11],
    ["top/run.sh", "file", 1],
  ]);
  // In any order, and more than once.
  expect(await text(found[2]!)).toBe(long);
  expect(await text(found[1]!)).toBe("<p>Hi");
  expect(await text(found[3]!)).toBe("");
  expect(await text(found[2]!)).toBe(long);
});

it("reads what a real zip program makes, also when it wrote without going back", async () => {
  const folder = mkdtempSync(join(tmpdir(), "ruken-zip-"));
  try {
    mkdirSync(join(folder, "game"));
    const page = "<h1>Hi</h1>".repeat(900);
    writeFileSync(join(folder, "game/index.html"), page);
    writeFileSync(join(folder, "game/a.bin"), new Uint8Array([1, 2, 3]));
    execFileSync("zip", ["-qr", "plain.zip", "game"], { cwd: folder });
    // Through a pipe the sizes come after each file, so its own header doesn't have them.
    writeFileSync(join(folder, "piped.zip"), execFileSync("zip", ["-qr", "-", "game"], { cwd: folder }));
    for (const name of ["plain.zip", "piped.zip"]) {
      const found = await zipEntries(ranged(new Uint8Array(readFileSync(join(folder, name))), 1000));
      expect(await text(found.find(({ path }) => path === "game/index.html")!), name).toBe(page);
      expect(await text(found.find(({ path }) => path === "game/a.bin")!), name).toBe("\x01\x02\x03");
    }
    execFileSync("zip", ["-qr", "-P", "synthetic", "locked.zip", "game"], { cwd: folder });
    expect(await reason(zipEntries(ranged(new Uint8Array(readFileSync(join(folder, "locked.zip"))))))).toBe("locked");
  } finally {
    rmSync(folder, { recursive: true });
  }
});

it("says that a file is broken, whatever is wrong with it", async () => {
  const good = await zipOf([{ path: "index.html", content: "ok" }]);
  const with32 = (at: number, value: number) => {
    const bytes = good.slice();
    new DataView(bytes.buffer).setUint32(at, value, true);
    return bytes;
  };
  const end = good.length - 22;
  for (const [why, bytes] of Object.entries({
    empty: new Uint8Array(0),
    "not a .zip": new TextEncoder().encode("<!doctype html>".repeat(9)),
    "cut off": good.slice(0, -1),
    "cut at the front": good.slice(4),
    "a list past the end": with32(end + 16, 0xfffffff0),
    "a list too long": with32(end + 12, 9_000_000),
    "a file past the list": with32(end - 14, good.length),
    "no list": with32(end - 56, 0),
  }))
    expect(await reason(zipEntries(ranged(bytes))), why).toBe("broken");
  for (const files of [
    [{ path: "a", content: "ok", method: 12 }],
    [{ path: "a", content: "ok", says: 1 }],
    [{ path: new Uint8Array([0xff, 0xfe]) }],
  ])
    expect(await reason(open(files))).toBe("broken");
  expect(await reason(open([{ path: "a", content: "ok", flags: 1 }]))).toBe("locked");
});

it("never gives more bytes than the .zip said, and fails when there are less", async () => {
  const bomb = "0".repeat(2_000_000);
  for (const says of [10, bomb.length + 1]) {
    const [entry] = await open([{ path: "a", content: bomb, deflate: true, says }]);
    let got = 0;
    const read = async () => {
      for await (const piece of entry!.stream()) got += piece.length;
    };
    expect(await reason(read())).not.toBe("fine");
    expect(got).toBeLessThanOrEqual(says);
  }
  const [torn] = await open([{ path: "a", content: "not deflated at all", method: 8 }]);
  expect(await reason(text(torn!))).toBe("broken");
  // One that can't be read right now isn't broken.
  const source = ranged(await zipOf([{ path: "a", content: bomb, deflate: true }]));
  let up = true;
  const [cut] = await zipEntries({
    size: source.size,
    read: (offset, length) =>
      up
        ? source.read(offset, length)
        : Promise.resolve(
            new ReadableStream({
              pull() {
                throw new Error("lost");
              },
            }),
          ),
  });
  up = false;
  expect(await reason(text(cut!))).toBe("Error: lost");
});

it("unpacks no more than what is read, so a small .zip of zeros can't fill the Worker's memory", async () => {
  // The Worker's `DecompressionStream` unpacks everything at once, and Bun's doesn't, so only its name can be looked for here.
  expect(await Bun.file("src/lib/files/zip.ts").text()).not.toMatch(/new DecompressionStream/);
  const zip = await zipOf([{ path: "zeros", content: new Uint8Array(20_000_000), deflate: true }]);
  const [entry] = await zipEntries(ranged(zip));
  const reader = entry!.stream().getReader();
  expect((await reader.read()).value!.length).toBeLessThan(100_000);
  await reader.cancel();
});
