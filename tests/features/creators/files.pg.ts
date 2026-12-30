import { afterAll, beforeAll, expect, it as test } from "bun:test";
import { readFileSync } from "node:fs";
import { CLIP_BYTES, takeClipFile, type FileAnswer } from "../../../src/features/creators/creators.ts";
import { dropClip } from "../../../src/features/creators/files.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { clipIn, creatorWorld, moveClip } from "../../support/fan-clips.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// A clip on its way in: section 3.3 of the Slice 10a spec. The files are a few made-up bytes that start as a video does.
const clock = new TestClock("2027-06-01T12:00:00Z"),
  now = new Date(clock.epochMs());
let database: TestDatabase, db: TestDatabase["prisma"];
const it = (title: string, body: () => Promise<void>) =>
  test(
    title,
    async () => {
      let failed: unknown;
      await databasePerRequest(
        () => db,
        () => {},
      )({
        event: {} as never,
        resolve: async () => {
          try {
            await body();
          } catch (cause) {
            failed = cause;
          }
          return new Response();
        },
      });
      if (failed) throw failed;
    },
    60_000,
  );
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const STARTS = {
  mp4: [0, 0, 0, 32, ...Buffer.from("ftypisom")],
  mov: [0, 0, 0, 20, ...Buffer.from("ftypqt  ")],
  webm: [0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0],
};
const video = (kind: keyof typeof STARTS = "mp4", bytes = 200) =>
  Uint8Array.from({ length: bytes }, (_, at) => STARTS[kind][at] ?? at % 251);
/** The body of a request, a piece at a time. `wait`: it says when the second half may come. `stops`: the browser goes away there. */
const body = (bytes: Uint8Array, { piece = 64, wait = null as Promise<void> | null, stops = Infinity } = {}) => {
  let at = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (at >= stops) return controller.error(new Error("The browser went away"));
      if (wait && at >= bytes.length / 2) await wait;
      if (at >= bytes.length) return controller.close();
      controller.enqueue(bytes.slice(at, (at += piece)));
    },
  });
};
const root = (files: MemoryFileStore, production = true) => ({
  files,
  auth: { production, baseURL: "https://ruken.io", secret: "a secret of these tests" },
});
type Sent = { bytes?: Uint8Array; said?: number; who?: string; production?: boolean; at?: TestClock } & Parameters<
  typeof body
>[1];
const send = (
  files: MemoryFileStore,
  post: string,
  { bytes = video(), said = bytes.length, who = "creator", production, at = clock, ...how }: Sent = {},
) => takeClipFile(root(files, production), who, post, body(bytes, how), said, at);
const clipOf = (postId: string) => db.fanClip.findUniqueOrThrow({ where: { postId } });
/** What a post had before, so a test can say that nothing of it changed but how many uploads began. */
const asItWas = async (postId: string) => {
  const both = async () => ({
      ...(await db.creatorPost.findUniqueOrThrow({ where: { id: postId } })),
      clip: { ...(await clipOf(postId)), uploads: 0 },
    }),
    was = await both();
  return async () => expect(await both()).toEqual(was);
};
/** Everything the first clip of a post has once it was made and looked at. `looked` is what our AI looks at. */
async function filled(post: string) {
  const files = new MemoryFileStore(),
    folder = `fan/${post}/1/`,
    looked = ["001.jpg", "sound.m4a"].map(name => `${folder}mp4/original/look/${name}`);
  for (const key of [
    ...["original.mp4", "mp4/original/240.mp4", "mp4/original/poster.jpg", "mp4/original/facts.json"].map(
      name => folder + name,
    ),
    ...looked,
  ])
    await files.put(key, video());
  return { files, looked };
}
/** Starts an upload and answers once it has its number. `end()` lets the rest of it come. */
async function begin(files: MemoryFileStore, post: string, bytes = video()) {
  const { uploads } = await clipOf(post),
    { promise, resolve } = Promise.withResolvers<void>(),
    answer = send(files, post, { bytes, wait: promise });
  while ((await clipOf(post)).uploads === uploads) await Bun.sleep(5);
  return {
    end: () => {
      resolve();
      return answer;
    },
  };
}

it("keeps a file under its own number, with the ending its first bytes say, in whatever pieces it comes", async () => {
  for (const [kind, type] of [
    ["mp4", "video/mp4"],
    ["mov", "video/quicktime"],
    ["webm", "video/webm"],
  ] as const)
    for (const piece of [1, 7, 500]) {
      const files = new MemoryFileStore(),
        post = await clipIn(db, "draft", { empty: true }),
        bytes = video(kind);
      expect(await send(files, post, { bytes, piece })).toBe("taken");
      const key = `fan/${post}/1/original.${kind}`;
      expect(files.keys()).toEqual([key]);
      expect(new Uint8Array(await new Response((await files.get(key))!.body).arrayBuffer())).toEqual(bytes);
      expect(await clipOf(post)).toMatchObject({
        uploads: 1,
        round: 1,
        type,
        bytes: 200,
        cameAt: now,
        says: "Level 4",
      });
    }
});

it("refuses what is too big, no video or not the size it said, and keeps nothing of it", async () => {
  const text = new TextEncoder().encode("ftyp isn't where it belongs, so this is no video");
  for (const [answer, sent] of [
    ["size", { said: CLIP_BYTES + 1 }],
    ["size", { said: 0 }],
    ["size", { said: 1.5 }],
    ["size", { said: NaN }],
    ["type", { bytes: text }],
    ["type", { bytes: video().slice(0, 11) }],
    ["size", { said: 199 }],
    ["size", { said: 201 }],
    ["size", { said: 128 }],
  ] satisfies [FileAnswer, Sent][]) {
    const files = new MemoryFileStore(),
      post = await clipIn(db, "draft", { empty: true }),
      unchanged = await asItWas(post);
    expect(await send(files, post, sent), JSON.stringify(sent.said)).toBe(answer);
    expect(files.keys()).toEqual([]);
    await unchanged();
  }
});

it("never holds more than a few pieces of 95 MB", async () => {
  const piece = 64 * 1024,
    first = video("mp4", piece),
    post = await clipIn(db, "draft", { empty: true });
  let came = 0,
    stored = 0,
    most = 0;
  const large = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (came === CLIP_BYTES) return controller.close();
      const next = first.subarray(0, CLIP_BYTES - came);
      came += next.length;
      controller.enqueue(next);
    },
  });
  /** Storage that is slower than the browser. */
  const slow = Object.assign(new MemoryFileStore(), {
    async putStream(_: string, all: ReadableStream<Uint8Array>) {
      for await (const next of all as unknown as AsyncIterable<Uint8Array>) {
        if (stored % (100 * piece) === 0) await Bun.sleep(1);
        most = Math.max(most, came - stored);
        stored += next.length;
      }
    },
  });
  expect(await takeClipFile(root(slow), "creator", post, large, CLIP_BYTES, clock)).toBe("taken");
  expect(stored).toBe(CLIP_BYTES);
  expect(most).toBeLessThanOrEqual(5 * piece);
});

it("takes only the three samples outside production, and stores nothing of anything else", async () => {
  for (const path of ["tests/support/maker-clip.mp4", "src/stories/clips/tall.mp4", "src/stories/clips/wide.mp4"]) {
    const files = new MemoryFileStore(),
      sample = new Uint8Array(readFileSync(path)),
      { length } = sample,
      other = sample.slice(),
      longer = new Uint8Array(length + 1);
    other.set([sample.at(-1)! ^ 1], length - 1);
    longer.set(sample);
    const post = await clipIn(db, "draft", { empty: true }),
      unchanged = await asItWas(post);
    for (const [answer, bytes, said, piece] of [
      ["sample", video(), 200, 64],
      ["sample", other, length, 9000],
      ["size", sample.slice(1), length, 9000],
      ["sample", sample, length + 1, 9000],
      // One byte more than it said, in the last piece and in one of its own.
      ["size", longer, length, 9000],
      ["size", longer, length, length],
    ] as const)
      expect(await send(files, post, { bytes, said, production: false, piece })).toBe(answer);
    expect(files.keys()).toEqual([]);
    expect((await clipOf(post)).uploads).toBe(0);
    await unchanged();
    expect(await send(files, post, { bytes: sample, production: false, piece: 9000 })).toBe("taken");
    expect(files.keys()).toHaveLength(1);
  }
});

it("refuses excess bytes already in hand before spending an upload or cancelling the one in progress", async () => {
  const files = new MemoryFileStore(),
    post = await clipIn(db, "draft", { empty: true }),
    first = await begin(files, post);
  const untouched = Object.assign(new MemoryFileStore(), {
    async putStream() {
      throw new Error("Unexpected write");
    },
  });
  const sample = new Uint8Array(readFileSync("src/stories/clips/tall.mp4")),
    longer = new Uint8Array(sample.length + 1);
  longer.set(sample);
  for (let i = 0; i < 5; i++) {
    expect(await send(untouched, post, { said: 12, piece: 64 })).toBe("size");
    expect(
      await send(untouched, post, { bytes: longer, said: sample.length, production: false, piece: sample.length }),
    ).toBe("size");
  }
  expect((await clipOf(post)).uploads).toBe(1);
  expect(await first.end()).toBe("taken");
  expect(await send(files, post)).toBe("taken");
});

it("cancels the incoming stream if storage fails before reading it", async () => {
  const post = await clipIn(db, "draft", { empty: true });
  const files = Object.assign(new MemoryFileStore(), {
    async putStream() {
      throw new Error("Storage failed");
    },
  });
  let cancelled = false;
  const incoming = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(video("mp4", 12));
    },
    cancel() {
      cancelled = true;
    },
  });
  await expect(takeClipFile(root(files), "creator", post, incoming, 200, clock)).rejects.toThrow("Storage failed");
  expect(cancelled).toBe(true);
});

it("gives two uploads for one post a number and a folder each, and the later one ends the one before it, whichever is whole first", async () => {
  for (const laterEndsFirst of [false, true]) {
    const files = new MemoryFileStore(),
      post = await clipIn(db, "draft", { empty: true });
    const one = await begin(files, post, video("mp4", 300)),
      two = await begin(files, post, video("webm", 400));
    if (laterEndsFirst) expect([await two.end(), await one.end()]).toEqual(["taken", "missing"]);
    else expect([await one.end(), await two.end()]).toEqual(["missing", "taken"]);
    expect(files.keys()).toEqual([`fan/${post}/2/original.webm`]);
    expect(await clipOf(post)).toMatchObject({ uploads: 2, round: 2, type: "video/webm", bytes: 400 });
  }
  // Also when the later one never comes whole.
  const post = await clipIn(db, "sent_back"),
    { files } = await filled(post),
    keys = files.keys(),
    unchanged = await asItWas(post),
    one = await begin(files, post);
  await expect(send(files, post, { stops: 128 })).rejects.toThrow();
  expect(await one.end()).toBe("missing");
  expect(files.keys()).toEqual(keys);
  await unchanged();
});

it("starts five uploads of one post in a day, and counts none that was refused before it began, nor another person's", async () => {
  const at = new TestClock("2027-06-01T12:00:00Z"),
    files = new MemoryFileStore(),
    [post, other] = [await clipIn(db, "sent_back"), await clipIn(db, "sent_back")];
  for (let i = 0; i < 6; i++)
    expect([
      await send(files, post, { at, who: "viewer" }),
      await send(files, post, { at, bytes: video().slice(0, 11) }),
    ]).toEqual(["missing", "type"]);
  await expect(send(files, post, { at, stops: 128 })).rejects.toThrow();
  for (let i = 0; i < 4; i++) expect(await send(files, post, { at })).toBe("taken");
  const keys = files.keys(),
    before = await clipOf(post);
  // A day is Chicago's, and ends five hours after midnight in June.
  for (const time of ["2027-06-01T12:00:01Z", "2027-06-02T04:59:59Z"]) {
    at.set(time);
    expect(await send(files, post, { at })).toBe("day");
  }
  expect(files.keys()).toEqual(keys);
  expect(await clipOf(post)).toEqual(before);
  expect(before).toMatchObject({ uploads: 6, round: 6 });
  expect(await send(files, other, { at })).toBe("taken");
  at.set("2027-06-02T05:00:00Z");
  expect(await send(files, post, { at })).toBe("taken");
});

it("takes twenty files for one post in all, and then none on any day", async () => {
  const at = new TestClock("2027-06-01T12:00:00Z"),
    files = new MemoryFileStore(),
    post = await clipIn(db, "sent_back");
  await db.fanClip.update({ where: { postId: post }, data: { uploads: 19 } });
  expect(await send(files, post, { at })).toBe("taken");
  const unchanged = await asItWas(post);
  for (const time of ["2027-06-01T12:00:01Z", "2027-06-02T12:00:00Z", "2027-07-01T12:00:00Z"]) {
    at.set(time);
    expect([await send(files, post, { at }), await send(files, post, { at, who: "viewer" })]).toEqual([
      "most",
      "missing",
    ]);
  }
  expect(files.keys()).toEqual([`fan/${post}/20/original.mp4`]);
  expect((await clipOf(post)).uploads).toBe(20);
  await unchanged();
});

it("keeps no file and changes nothing when the post was sent, locked or deleted before the upload was over", async () => {
  for (const [from, ...to] of [
    ["draft", "making"],
    ["draft", "deleted"],
    ["sent_back", "locked"],
    ["failed", "locked"],
    ["failed", "deleted"],
  ] as const) {
    const post = await clipIn(db, from),
      files = new MemoryFileStore(),
      upload = await begin(files, post);
    for (const next of to) await moveClip(db, post, next, new Date(Date.now() + 1000));
    const unchanged = await asItWas(post);
    expect(await upload.end(), `${from} ${to.join()}`).toBe("missing");
    expect(files.keys()).toEqual([]);
    await unchanged();
  }
});

it("takes a file for one's own post only, and only while that takes one", async () => {
  const mine = await clipIn(db, "sent_back"),
    none: [who: string, post: string][] = [
      ["viewer", mine],
      ["maker", mine],
      ["creator", "c".repeat(24)],
    ];
  for (const state of ["making", "waiting", "shown", "taken_down", "locked", "deleted"] as const)
    none.push(["creator", await clipIn(db, state)]);
  for (const [who, post] of none) {
    const files = new MemoryFileStore(),
      before = await db.fanClip.findUnique({ where: { postId: post } });
    expect(await send(files, post, { who })).toBe("missing");
    expect(files.keys()).toEqual([]);
    expect(await db.fanClip.findUnique({ where: { postId: post } })).toEqual(before);
  }
});

it("puts a new clip in the place of one that was sent back or failed, with its words, and leaves nothing of the old one but what our AI looked at", async () => {
  for (const state of ["sent_back", "failed"] as const) {
    const post = await clipIn(db, state),
      { files, looked } = await filled(post);
    expect(await send(files, post, { bytes: video("mov") })).toBe("taken");
    // Nobody has to look at it now: a lock of it that failed is tried again later.
    expect(files.keys()).toEqual([...looked, `fan/${post}/2/original.mov`]);
    expect(await clipOf(post)).toEqual({
      postId: post,
      uploads: 2,
      round: 2,
      cameAt: now,
      says: "Level 4",
      type: "video/quicktime",
      bytes: 200,
      failed: null,
      width: null,
      height: null,
      durationMs: null,
      sizes: [],
      encodedAt: null,
      tries: 0,
    });
    expect(await db.creatorPost.findUniqueOrThrow({ where: { id: post } })).toMatchObject({
      state,
      why: state === "sent_back" ? "other" : null,
    });
  }
});

it("leaves nothing of a clip that was never sent once another takes its place", async () => {
  const draft = await clipIn(db, "draft"),
    { files } = await filled(draft);
  expect(await send(files, draft)).toBe("taken");
  expect(files.keys()).toEqual([`fan/${draft}/2/original.mp4`]);
  // The first of this one was sent. The second wasn't.
  const back = await clipIn(db, "sent_back"),
    more = await filled(back);
  for (let i = 0; i < 2; i++) expect(await send(more.files, back)).toBe("taken");
  expect(more.files.keys()).toEqual([...more.looked, `fan/${back}/3/original.mp4`]);
});

it("leaves the post, its words and its old clip as they were when an upload stops, wherever that is", async () => {
  const down = () => Promise.reject(new Error("Storage is down"));
  for (const [stop, sent, broken] of [
    ["before its first byte", { stops: 0 }, {}],
    ["half way", { stops: 128 }, {}],
    ["with storage down", {}, { putStream: down }],
    // Even when what came of it can't be deleted.
    ["half way, with storage down", { stops: 128 }, { delete: down }],
  ] as const) {
    const post = await clipIn(db, "sent_back"),
      { files } = await filled(post),
      keys = files.keys(),
      unchanged = await asItWas(post);
    await expect(send(Object.assign(files, broken), post, sent), stop).rejects.toThrow();
    expect(files.keys(), stop).toEqual(keys);
    await unchanged();
  }
});

it("answers that a new clip is here also when the old one can't be deleted now", async () => {
  const down = () => Promise.reject(new Error("Storage is down"));
  for (const state of ["draft", "sent_back"] as const) {
    const post = await clipIn(db, state),
      { files } = await filled(post);
    expect(await send(Object.assign(files, { delete: down, deleteAll: down }), post)).toBe("taken");
    expect(await clipOf(post)).toMatchObject({ round: 2 });
  }
});

it("deletes one clip of a post and nothing beside it", async () => {
  for (const sent of [false, true]) {
    const post = "c".repeat(24),
      { files, looked } = await filled(post),
      others = [`fan/${post}/10/original.mp4`, `fan/${post}/2/original.mp4`, `fan/${"d".repeat(24)}/1/original.mp4`];
    for (const key of others) await files.put(key, video());
    await dropClip(files, post, 1, sent);
    expect(files.keys()).toEqual([...(sent ? looked : []), ...others]);
  }
});
