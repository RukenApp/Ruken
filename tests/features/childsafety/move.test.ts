import { expect, it } from "bun:test";
import { bringBack, keepLocked, keepWords, quarantine } from "../../../src/features/childsafety/move.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { cameraNotes, join, jpegFile, segment } from "../../support/picture-files.ts";

// The move of a locked file, on its own. That a case is held while it runs is proved in tests/features/staff/child-safety.pg.ts.
const place = { key: "photos/one.jpg", lockedKey: "locked/one.jpg" }, plain = new Uint8Array([255, 216, 255]), other = new Uint8Array([1, 2]);
const held = () => Promise.resolve(), lost = () => Promise.reject(new Error("No longer held"));
async function store(key: Uint8Array | null, locked: Uint8Array | null) {
  const files = new MemoryFileStore();
  if (key) await files.put(place.key, key);
  if (locked) await files.put(place.lockedKey, locked);
  return files;
}
async function both(files: MemoryFileStore) {
  const bytes = async (key: string) => { const found = await files.get(key); return found && [...new Uint8Array(await new Response(found.body).arrayBuffer())]; };
  return [await bytes(place.key), await bytes(place.lockedKey)];
}

it("deletes the old file only while the case is still held", async () => {
  const files = await store(plain, null);
  await expect(quarantine(files, place, lost)).rejects.toThrow("No longer held");
  expect(await both(files)).toEqual([[...plain], [...plain]]);
  await quarantine(files, place, held);
  expect(await both(files)).toEqual([null, [...plain]]);
  // Doing it again changes nothing.
  await quarantine(files, place, lost);
  expect(await both(files)).toEqual([null, [...plain]]);
});

it("moves a locked file and brings it back exactly as it was stored, extra data and all", async () => {
  const stored = join(jpegFile({ before: [segment(0xe1, join("Exif\0\0", cameraNotes(6)))] }), "behind the picture");
  const files = await store(stored, null);
  await quarantine(files, place, held);
  expect(await both(files)).toEqual([null, [...stored]]);
  await bringBack(files, place, held);
  expect(await both(files)).toEqual([[...stored], [...stored]]);
});

it("moves a clip in pieces, and never holds more than one of each copy", async () => {
  const clip = crypto.getRandomValues(new Uint8Array(65_536)), large = new Uint8Array(11_000_000).map((_, at) => clip[at % clip.length]!), files = await store(large, null);
  const get = files.get.bind(files), put = files.put.bind(files), asked: (number | undefined)[] = [];
  files.get = (key, range) => { asked.push(range?.length); return get(key, range); };
  await quarantine(files, place, held);
  // The whole of it goes across as a stream. What is compared is read piece by piece, from both.
  expect(asked).toEqual([undefined, ...[5_000_000, 5_000_000, 1_000_000].flatMap(length => [length, length])]);
  expect(files.keys()).toEqual([place.lockedKey]);
  // One that differs in its last piece alone isn't the same, and neither copy goes.
  files.get = get;
  await put(place.key, large.with(large.length - 1, large.at(-1)! ^ 1));
  await expect(quarantine(files, place, held)).rejects.toThrow("aren't the same");
  expect(files.keys().sort()).toEqual([place.lockedKey, place.key].sort());
});

it("makes the locked copy when it is missing, and leaves the file where it is", async () => {
  for (const [key, locked, isThere] of [[plain, null, true], [plain, plain, true], [null, plain, false]] as const) {
    const files = await store(key, locked);
    expect(await keepLocked(files, place, held)).toBe(isThere);
    expect(await both(files)).toEqual([key && [...key], [...plain]]);
  }
});

it("never writes over a file that is already there, and deletes neither when they differ", async () => {
  for (const move of [quarantine, keepLocked, bringBack]) {
    const files = await store(other, plain);
    await expect(move(files, place, held)).rejects.toThrow("aren't the same");
    expect(await both(files)).toEqual([[...other], [...plain]]);
    await expect(move(await store(null, null), place, held)).rejects.toThrow("isn't there");
  }
});

it("keeps what somebody wrote as it was, and says so when the copy isn't the same", async () => {
  const files = await store(null, null), words = "Olá, \u{1F319}\nsecond line", put = files.put.bind(files);
  files.put = (to, bytes) => put(to, bytes.slice(1));
  await expect(keepWords(files, place.lockedKey, words)).rejects.toThrow("isn't the same");
  // Doing it again mends the bad copy, and leaves a whole one alone.
  files.put = put;
  await keepWords(files, place.lockedKey, words);
  files.put = () => Promise.reject(new Error("Written twice"));
  await keepWords(files, place.lockedKey, words);
  expect(await both(files)).toEqual([null, [...new TextEncoder().encode(words)]]);
});

it("leaves a bad copy alone once the case is no longer held", async () => {
  for (const [move, key, locked] of [[quarantine, plain, null], [keepLocked, plain, null], [bringBack, null, plain]] as const) {
    const files = await store(key, locked), put = files.put.bind(files), bad = [...plain.slice(1)];
    files.put = (to, bytes) => put(to, bytes.slice(1));
    await expect(move(files, place, lost)).rejects.toThrow("No longer held");
    expect(await both(files)).toEqual([key ? [...key] : bad, locked ? [...locked] : bad]);
  }
});

it("takes a bad copy away, and keeps the file it was made from", async () => {
  for (const [move, key, locked] of [[quarantine, plain, null], [keepLocked, plain, null], [bringBack, null, plain]] as const) {
    const files = await store(key, locked), put = files.put.bind(files);
    files.put = (to, bytes) => put(to, bytes.slice(1));
    await expect(move(files, place, held)).rejects.toThrow("isn't the same as its file");
    expect(await both(files)).toEqual([key && [...key], locked && [...locked]]);
  }
});
