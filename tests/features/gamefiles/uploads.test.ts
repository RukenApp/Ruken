import { expect, it } from "bun:test";
import { dropOldUploads, uploadsOf } from "../../../src/features/gamefiles/gamefiles.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";

const game = { publicId: "testorbit2" };
const setUp = () => {
  const files = new MemoryFileStore(),
    clock = new TestClock("2026-12-20T10:00:00Z");
  return { files, clock, uploads: uploadsOf(files, game, clock) };
};
const request = (body: Uint8Array<ArrayBuffer>, length = body.length) =>
  new Request("https://example.test", { method: "PUT", body, headers: { "content-length": String(length) } });
const status = (work: Promise<unknown>) =>
  work.then(
    () => 200,
    (error: { status?: number }) => error.status,
  );

it("puts the parts of a .zip back together and reads any range of it", async () => {
  const { files, uploads } = setUp(),
    size = 25_000_003,
    all = new Uint8Array(size).map((_, i) => (i * 7) % 251);
  const { id, part } = await uploads.start({ name: "C:\\games\\moss.zip", size });
  expect(await status(uploads.whole(id))).toBe(409);
  // In any order, and the same one again after a lost connection.
  for (const n of [2, 0, 1, 1]) await uploads.part(id, n, request(all.slice(n * part, (n + 1) * part)));
  const whole = await uploads.whole(id);
  expect(whole.size).toBe(size);
  for (const [from, length] of [
    [0, 3],
    [part - 2, 4],
    [part, 1],
    [size - 5, 5],
    [part - 1, part + 2],
  ] as const)
    expect(new Uint8Array(await new Response(await whole.read(from, length)).arrayBuffer()), String(from)).toEqual(
      all.slice(from, from + length),
    );
  await uploads.drop(id);
  expect(files.keys()).toEqual([]);
}, 30_000);

it("takes only a .zip up to 500 MB, and only parts of the size it was told", async () => {
  const { uploads } = setUp();
  for (const [input, code] of [
    [{ name: "moss.rar", size: 5 }, 400],
    [{ name: ".zip", size: 5 }, 400],
    [{ name: "a.zip" }, 400],
    [{ name: "a.zip", size: 0 }, 400],
    [{ name: "a.zip", size: 1.5 }, 400],
    [{ name: "a.zip", size: "5" }, 400],
    [{ name: "a.zip", size: 500_000_001 }, 413],
  ] as const)
    expect(await status(uploads.start(input)), JSON.stringify(input)).toBe(code);
  const { id } = await uploads.start({ name: "a.ZIP", size: 5 });
  for (const [n, bytes, length] of [
    [0, 4, 4],
    [0, 6, 6],
    [1, 5, 5],
    [0, 5, 20_000_000],
  ] as const)
    expect(await status(uploads.part(id, n, request(new Uint8Array(bytes), length)))).not.toBe(200);
  for (const wrong of ["", "..", "../" + id, id.replace(/.$/, "z"), id + "/info", "1798000000000-0123456789abcdef"])
    expect(await status(uploads.part(wrong, 0, request(new Uint8Array(5)))), wrong).toBe(409);
  expect(await status(uploads.part(id, 0, request(new Uint8Array(5))))).toBe(200);
});

it("keeps one .zip for a game, never another game's, and deletes what nobody finished after a day", async () => {
  const { files, clock, uploads } = setUp(),
    other = uploadsOf(files, { publicId: "testother2" }, clock);
  const first = await uploads.start({ name: "a.zip", size: 1 }),
    theirs = await other.start({ name: "b.zip", size: 1 });
  clock.advance(1);
  const second = await uploads.start({ name: "a.zip", size: 1 });
  expect(await status(uploads.part(first.id, 0, request(new Uint8Array(1))))).toBe(409);
  expect(await status(uploads.part(theirs.id, 0, request(new Uint8Array(1))))).toBe(409);
  await uploads.part(second.id, 0, request(new Uint8Array(1)));
  clock.advance(24 * 60 * 60 * 1000 - 1);
  await other.start({ name: "b.zip", size: 1 });
  await dropOldUploads(files, clock);
  expect(files.keys().filter(key => key.includes(second.id))).toHaveLength(2);
  clock.advance(2);
  expect(await status(uploads.whole(second.id))).toBe(409);
  await dropOldUploads(files, clock);
  expect(files.keys().map(key => key.split("/")[1])).toEqual(["testother2"]);
});

it("keeps only that a .zip landed, for whoever asks again", async () => {
  const { files, clock, uploads } = setUp(),
    { id } = await uploads.start({ name: "a.zip", size: 1 });
  await uploads.part(id, 0, request(new Uint8Array(1)));
  expect(await uploads.landed(id)).toBeNull();
  await uploads.settle(id, { name: "a.zip", bytes: 9 });
  expect(files.keys()).toHaveLength(1);
  expect(await uploads.landed(id)).toEqual({ name: "a.zip", bytes: 9 });
  expect(await status(uploads.whole(id))).toBe(409);
  clock.advance(24 * 60 * 60 * 1000 + 1);
  await dropOldUploads(files, clock);
  expect(files.keys()).toEqual([]);
});
