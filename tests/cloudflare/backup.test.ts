// The second copy of the games' files (cloudflare/backup/copy.ts), over two buckets in memory.
import { beforeEach, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { copyFiles, newestCopies, type Bucket, type Stored } from "../../cloudflare/backup/copy.ts";

type Kept = Stored & { body: string };
function bucket() {
  const kept = new Map<string, Kept>();
  const it: Bucket & { kept: typeof kept; keys(): string[] } = {
    kept,
    keys: () => [...kept.keys()].sort(),
    // Two to a page, so every list needs more than one.
    async list({ prefix = "", cursor }) {
      const objects = [...kept.values()].filter(({ key }) => key.startsWith(prefix)),
        at = Number(cursor ?? 0);
      return { objects: objects.slice(at, at + 2), truncated: at + 2 < objects.length, cursor: String(at + 2) };
    },
    get: async key => kept.get(key) ?? null,
    async put(key, body, options = {}) {
      const etag = createHash("md5").update(String(body)).digest("hex");
      kept.set(key, { key, size: String(body).length, etag, uploaded: clock, body: String(body), ...options });
    },
    async delete(keys) {
      for (const key of [keys].flat()) kept.delete(key);
    },
  };
  return it;
}
let clock: Date, from: ReturnType<typeof bucket>, to: ReturnType<typeof bucket>;
const copy = (most?: number) => copyFiles(from, to, clock, most);
beforeEach(() => {
  clock = new Date("2027-01-01T00:23:00Z");
  from = bucket();
  to = bucket();
});

it("copies every file once, with what it says of itself, and does nothing the next time", async () => {
  for (const key of ["files/a", "clips/b", "pictures/c"])
    await from.put(key, key, { httpMetadata: { contentType: "video/mp4" }, customMetadata: { made: "here" } });
  expect(await copy()).toEqual({ copied: 3, moved: 0, removed: 0, left: 0 });
  expect(to.keys()).toEqual(["files-done", "files/clips/b", "files/files/a", "files/pictures/c"]);
  expect(to.kept.get("files/clips/b")).toMatchObject({
    body: "clips/b",
    httpMetadata: { contentType: "video/mp4" },
    customMetadata: { made: "here" },
  });
  expect(await copy()).toEqual({ copied: 0, moved: 0, removed: 0, left: 0 });
});

it("knows a file that was sent in parts, whose copy gets another etag", async () => {
  await from.put("files/big", "big");
  from.kept.get("files/big")!.etag = "abc-2";
  await copy();
  expect(await copy()).toMatchObject({ copied: 0, moved: 0 });
});

it("sets aside what was deleted or replaced, under the day it noticed", async () => {
  await from.put("files/gone", "gone");
  await from.put("files/changed", "old");
  await copy();
  await from.delete("files/gone");
  await from.put("files/changed", "new");
  expect(await copy()).toEqual({ copied: 1, moved: 2, removed: 0, left: 0 });
  expect(to.keys()).toEqual([
    "files-done",
    "files/files/changed",
    "was/2027-01-01/files/changed",
    "was/2027-01-01/files/gone",
  ]);
  expect(to.kept.get("was/2027-01-01/files/changed")!.body).toBe("old");
  expect(to.kept.get("files/files/changed")!.body).toBe("new");
});

it("never copies what is locked, and deletes every copy made before, even when there is too much to do", async () => {
  await from.put("pictures/one", "harm");
  await from.put("pictures/two", "harm too");
  // Sent in parts, so its etag isn't the locked one's.
  from.kept.get("pictures/one")!.etag = "abc-2";
  await copy();
  await from.delete("pictures/one");
  await copy();
  expect(to.keys()).toContain("was/2027-01-01/pictures/one");
  // Both are locked now. One is still where it was: the move hasn't finished.
  await from.put("locked/x.jpg", "harm");
  await from.put("locked/y.jpg", "harm too");
  expect(await copy(0)).toEqual({ copied: 0, moved: 0, removed: 2, left: 0 });
  expect(to.keys()).toEqual(["files-done"]);
  expect(await copy()).toMatchObject({ copied: 0 });
});

it("deletes what was made from a clip that was locked, and leaves the clip beside it", async () => {
  const [bad, good] = ["clips/aaaa/wide-1", "clips/aaaa/wide-2"];
  for (const clip of [bad, good]) {
    const name = clip.split("/").at(-1)!;
    await from.put(clip + ".mp4", clip);
    for (const made of ["240.mp4", "poster.jpg", "look/001.jpg"])
      await from.put(`clips/aaaa/mp4/${name}/${made}`, clip + made);
  }
  await copy();
  const kept = ["files-done", "files/clips/aaaa/mp4/wide-2/240.mp4", "files/clips/aaaa/mp4/wide-2/poster.jpg"];
  // The stills for our AI aren't copied at all.
  expect(to.keys().filter(key => key.includes("look"))).toEqual([]);
  // Locking moves the clip, and takes its sizes away.
  await from.put("locked/x.mp4", bad);
  for (const key of from.keys()) if (key.includes("wide-1")) await from.delete(key);
  expect(await copy()).toEqual({ copied: 0, moved: 0, removed: 3, left: 0 });
  expect(to.keys()).toEqual([...kept, `files/${good}.mp4`]);
});

it("deletes a clip that went before it could be locked, when only its stills were", async () => {
  await from.put("clips/aaaa/wide-1.mp4", "clip");
  await from.put("clips/aaaa/mp4/wide-1/240.mp4", "small");
  await copy();
  for (const key of from.keys()) await from.delete(key);
  await copy();
  expect(to.keys()).toHaveLength(3);
  await from.put("locked/taken/clip/7.stills", "stills", { customMetadata: { of: "clips/aaaa/wide-1.mp4" } });
  expect(await copy()).toMatchObject({ removed: 2 });
  expect(to.keys()).toEqual(["files-done"]);
});

it("deletes a fan's clip of which only a size was left to lock, one that was never copied", async () => {
  await from.put("fan/p1/1/original.mov", "clip");
  await from.put("fan/p2/1/original.mov", "another");
  await copy();
  // The site made its sizes and deleted the original. The biggest size is locked before the next run.
  await from.delete("fan/p1/1/original.mov");
  await from.put("locked/x.mp4", "size", { customMetadata: { of: "fan/p1/1/mp4/original/720.mp4" } });
  expect(await copy()).toEqual({ copied: 0, moved: 0, removed: 1, left: 0 });
  expect(to.keys()).toEqual(["files-done", "files/fan/p2/1/original.mov"]);
});

it("goes by the very same key in a game's own files", async () => {
  for (const key of ["files/g/cover.png", "files/g/cover.js", "files/g/mp4/a/look/tree.png"]) await from.put(key, key);
  await from.put("locked/x.png", "files/g/cover.png");
  await copy();
  expect(to.keys()).toEqual(["files-done", "files/files/g/cover.js", "files/files/g/mp4/a/look/tree.png"]);
});

it("sets nothing aside when every file seems gone", async () => {
  for (let n = 0; n < 150; n++) await from.put(`files/${n}/a`, String(n));
  await copy();
  from.kept.clear();
  await expect(copy()).rejects.toThrow("Every file is gone");
  expect(to.keys()).toHaveLength(151);
});

it("goes past a file that can't be copied, and doesn't say it is done", async () => {
  for (const key of ["a", "b"]) await from.put(key, key);
  const get = from.get;
  from.get = key => (key === "a" ? Promise.reject(new Error("broken")) : get(key));
  expect(await copy()).toEqual({ copied: 1, moved: 0, removed: 0, left: 1 });
  expect(to.keys()).toEqual(["files/b"]);
});

it("goes on with the next run when there is too much for one, and only then says it is done", async () => {
  for (const key of ["a", "b", "c"]) await from.put(key, key);
  expect(await copy(2)).toEqual({ copied: 2, moved: 0, removed: 0, left: 1 });
  expect((await newestCopies(to)).files).toBeNull();
  expect(await copy(2)).toMatchObject({ copied: 1, left: 0 });
  await to.put("db/2027-01-01.dump.age", "locked");
  expect(await newestCopies(to)).toEqual({ database: clock.getTime(), files: clock.getTime() });
});

it("copies several files at once, never more than five, and each one once", async () => {
  for (let n = 0; n < 23; n++) await from.put(`files/${n}`, String(n));
  const { put } = to;
  let now = 0,
    most = 0;
  to.put = async (...file) => {
    most = Math.max(most, ++now);
    await Bun.sleep(1);
    now--;
    return put(...file);
  };
  expect(await copy()).toEqual({ copied: 23, moved: 0, removed: 0, left: 0 });
  expect(most).toBe(5);
  expect(to.keys()).toHaveLength(24);
});

it("stops when its time is up, doesn't say it is done, and goes on the next time", async () => {
  for (let n = 0; n < 20; n++) await from.put(`files/${n}`, String(n));
  let asked = 0;
  expect(await copyFiles(from, to, clock, undefined, () => ++asked <= 8)).toMatchObject({ copied: 8, left: 12 });
  expect(to.keys()).not.toContain("files-done");
  expect(await copy()).toMatchObject({ copied: 12, left: 0 });
  expect(to.keys()).toContain("files-done");
});
