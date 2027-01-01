import { expect, it } from "bun:test";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { POST_LOCK_SINCE } from "../../src/lib/server/post-lock.ts";
import { GET, HEAD } from "../../src/routes/media/[...key]/+server.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";

const folder = "clips/testorbit2/mp4/upright-5eed00000000a001/";
const video = folder + "240.mp4";
const photo = "photos/0123456789abcdef";
const picture = "pictures/testorbit2/0123456789abcdef";
const preview = "pictures/testorbit2/abcdef0123456789.jpg";
const bytes = new TextEncoder().encode("0123456789");

/** The database, which writes down each read that is made of it. */
const noting = <Tables extends Record<string, object>>(reads: string[], tables: Tables) =>
  Object.fromEntries(
    Object.entries(tables).map(([table, calls]) => [
      table,
      Object.fromEntries(
        Object.entries(calls).map(([name, call]) => [
          name,
          (...asked: unknown[]) => {
            reads.push(table + "." + name);
            return (call as (...asked: unknown[]) => unknown)(...asked);
          },
        ]),
      ),
    ]),
  );

function serve(
  files: MemoryFileStore,
  key: string,
  headers: Record<string, string> = {},
  method = "GET",
  viewer: { userId: string; isStaff: boolean } | null = null,
  {
    postLockSince = POST_LOCK_SINCE,
    locked = [],
    reads = [],
    staff,
  }: {
    postLockSince?: string | null;
    locked?: string[];
    reads?: string[];
    staff?: { job: string; ticks: readonly string[] };
  } = {},
) {
  const request = new Request("https://example.test/media/" + key, { method, headers });
  const handle = databasePerRequest(
    () =>
      noting(reads, {
        game: {
          async findFirst({ where }: { where: { state?: string; makerUserId?: { in: string[] } } }) {
            if (key !== preview) return { id: "live" };
            return where.state || (where.makerUserId && !where.makerUserId.in.includes("maker"))
              ? null
              : { id: "preview" };
          },
        },
        mediaCheck: { findUnique: async () => null },
        pageTakedown: { findFirst: async () => null },
        childSafetyCase: {
          findMany: async ({ where }: { where: { key: string | { in: string[] } } }) =>
            locked.filter(one => typeof where.key === "object" && where.key.in.includes(one)).map(id => ({ id })),
        },
        gameExtra: { count: async () => 0 },
        extraDraft: { count: async () => 0 },
      }) as never,
    () => {},
  );
  return handle({
    event: {} as never,
    resolve: async () =>
      (method === "HEAD" ? HEAD : GET)({
        request,
        params: { key },
        locals: { viewer, staff, root: { files, looks: { postLockSince } } },
      } as never),
  });
}

const YEAR = "public, max-age=31536000, immutable",
  HOUR = "public, max-age=3600, stale-while-revalidate=86400",
  OPEN = "2027-01-31";
it("serves only public media with key-derived types, for a browser to keep a year, and for an hour only once staff can lock a game's files", async () => {
  for (const [postLockSince, kept] of [
    [undefined, POST_LOCK_SINCE ? HOUR : YEAR],
    [null, YEAR],
    [OPEN, HOUR],
  ] as const)
    for (const [key, type] of [
      [picture + ".jpg", "image/jpeg"],
      [picture + ".png", "image/png"],
      [picture + ".webp", "image/webp"],
      [video, "video/mp4"],
      [folder + "poster.jpg", "image/jpeg"],
      [photo + ".jpg", "image/jpeg"],
      [photo + ".png", "image/png"],
      [photo + ".webp", "image/webp"],
    ] as const) {
      const files = new MemoryFileStore();
      await files.put(key, bytes);
      const answer = await serve(files, key, {}, "GET", null, { postLockSince });
      expect(answer.status).toBe(200);
      expect(Object.fromEntries(answer.headers)).toEqual({
        "cache-control": kept,
        "content-type": type,
        "content-length": "10",
        "accept-ranges": "bytes",
        "x-content-type-options": "nosniff",
        etag: '"10-1"',
      });
      expect(await answer.text()).toBe("0123456789");
    }
});

it("has no file of a fan clip, whoever asks: each has an address of its own", async () => {
  const files = new MemoryFileStore(),
    fan = "fan/" + "c".repeat(24) + "/1/";
  for (const name of ["original.mp4", "240.mp4", "poster.jpg", "original/240.mp4", "original/poster.jpg"]) {
    await files.put(fan + name, bytes);
    for (const viewer of [null, { userId: "maker", isStaff: false }, { userId: "staff", isStaff: true }])
      expect((await serve(files, fan + name, {}, "GET", viewer)).status, name).toBe(404);
  }
  expect(files.reads).toEqual([]);
});

it("asks the database nothing for a clip's size until staff can lock one, then one thing, and no more than it did for any picture", async () => {
  const lock = "childSafetyCase.findMany",
    person = ["mediaCheck.findUnique", "pageTakedown.findFirst", lock];
  for (const [key, shut, open] of [
    [video, [], [lock]],
    [folder + "poster.jpg", [], [lock]],
    [picture + ".jpg", ["game.findFirst"], ["game.findFirst"]],
    [photo + ".jpg", person, person],
    ["pages/banners/0123456789abcdef.webp", person, person],
  ] as const)
    for (const [postLockSince, asks] of [
      [undefined, POST_LOCK_SINCE ? open : shut],
      [null, shut],
      [OPEN, open],
    ] as const)
      for (const method of ["GET", "HEAD"]) {
        const files = new MemoryFileStore(),
          reads: string[] = [];
        await files.put(key, bytes);
        expect((await serve(files, key, {}, method, null, { postLockSince, reads })).status).toBe(200);
        expect(reads, key).toEqual([...asks]);
      }
});

it("serves no size of a clip that is locked, once staff can lock one, whatever type of file it was, and any other clip as before", async () => {
  const files = new MemoryFileStore(),
    at = (type: string) => [`clips/testorbit2/upright-5eed00000000a001.${type}`];
  for (const key of [video, folder + "poster.jpg"]) {
    await files.put(key, bytes);
    for (const type of ["mp4", "webm", "mov"])
      for (const method of ["GET", "HEAD"]) {
        const answer = await serve(
          files,
          key,
          {},
          method,
          { userId: "staff", isStaff: true },
          { postLockSince: OPEN, locked: at(type) },
        );
        expect([answer.status, answer.headers.get("cache-control")]).toEqual([404, "no-store"]);
      }
    expect(files.reads).toEqual([]);
    expect(
      (
        await serve(files, key, {}, "GET", null, {
          postLockSince: OPEN,
          locked: ["clips/testorbit2/upright-5eed00000000a002.mp4"],
        })
      ).status,
    ).toBe(200);
    files.reads.length = 0;
  }
});

it("serves no size of a clip of a game that staff took down, and serves it again once it is back", async () => {
  const files = new MemoryFileStore();
  for (const key of [video, folder + "poster.jpg"]) {
    await files.put(key, bytes);
    await files.put("off/testorbit2", bytes);
    for (const method of ["GET", "HEAD"]) {
      const answer = await serve(files, key, {}, method);
      expect([answer.status, answer.headers.get("cache-control")]).toEqual([404, "no-store"]);
    }
    await files.delete("off/testorbit2");
    expect((await serve(files, key)).status).toBe(200);
  }
  await files.put("off/testorbit2", bytes);
  expect((await serve(files, "off/testorbit2")).status).toBe(404);
});

it("still shows whoever decides about reports the clip of a game that was taken down, and keeps it nowhere", async () => {
  const files = new MemoryFileStore();
  await files.put(video, bytes);
  await files.put("off/testorbit2", bytes);
  const seen = (job: string) => serve(files, video, {}, "GET", null, { staff: { job, ticks: [] } });
  const answer = await seen("owner");
  expect([answer.status, answer.headers.get("cache-control"), answer.headers.get("vary")]).toEqual([
    200,
    "private, no-store",
    "Cookie",
  ]);
  expect((await seen("money")).status).toBe(404);
  // A member's own sign-in opens nothing, whoever they are.
  expect((await serve(files, video, {}, "GET", { userId: "staff", isStaff: true })).status).toBe(404);
});

it("keeps preview pictures private for every range, conditional request and HEAD", async () => {
  const files = new MemoryFileStore();
  const key = preview;
  await files.put(key, bytes);
  // Who is on staff sees no more than anyone until they are signed in as staff, in a job that looks at games.
  for (const [viewer, staff] of [
    [null],
    [{ userId: "other", isStaff: false }],
    [{ userId: "staff", isStaff: true }],
    [
      { userId: "staff", isStaff: true },
      { job: "money", ticks: [] },
    ],
  ] as const) {
    const answer = await serve(files, key, {}, "GET", viewer, { staff });
    expect(answer.status).toBe(404);
    expect(answer.headers.get("cache-control")).toBe("no-store");
  }
  expect(files.reads).toEqual([]);
  for (const [viewer, staff] of [
    [{ userId: "maker", isStaff: false }],
    [
      { userId: "staff", isStaff: true },
      { job: "checker", ticks: [] },
    ],
  ] as const) {
    for (const [headers, status] of [
      [{}, 200],
      [{ range: "bytes=1-3" }, 206],
      [{ "if-none-match": '"10-1"' }, 304],
      [{ range: "bytes=10-" }, 416],
    ] as const)
      for (const method of ["GET", "HEAD"]) {
        const answer = await serve(files, key, headers, method, viewer, { staff });
        expect(answer.status).toBe(status);
        expect(answer.headers.get("cache-control")).toBe("private, no-store");
        expect(answer.headers.get("vary")).toBe("Cookie");
        if (method === "HEAD") expect(answer.body).toBeNull();
      }
  }
});

it("answers WebKit probes, middle, suffix and open ranges, ignores multiple ranges and mirrors GET on HEAD", async () => {
  for (const [range, status, contentRange, body] of [
    ["0-1", 206, "bytes 0-1/10", "01"],
    ["3-6", 206, "bytes 3-6/10", "3456"],
    ["-3", 206, "bytes 7-9/10", "789"],
    ["8-", 206, "bytes 8-9/10", "89"],
    ["2-3,6-8", 200, null, "0123456789"],
    ["10-", 416, "bytes */10", ""],
  ] as const) {
    const files = new MemoryFileStore();
    await files.put(video, bytes);
    const headers = { range: "bytes=" + range };
    const head = await serve(files, video, headers, "HEAD");
    expect(head.status).toBe(status);
    expect(head.body).toBeNull();
    expect(files.reads).toEqual(["off/testorbit2", video]);
    const answer = await serve(files, video, headers);
    expect(answer.status).toBe(status);
    expect(Object.fromEntries(answer.headers)).toEqual(Object.fromEntries(head.headers));
    expect(answer.headers.get("content-range")).toBe(contentRange);
    expect(answer.headers.get("content-length")).toBe(body ? String(body.length) : null);
    expect(await answer.text()).toBe(body);
  }
});

it("checks the bucket etag before the range and skips the body read", async () => {
  const files = new MemoryFileStore();
  await files.put(video, bytes);
  const answer = await serve(files, video, { "if-none-match": '"old", W/"10-1"', range: "bytes=50-" });
  expect(answer.status).toBe(304);
  expect(answer.headers.get("etag")).toBe('"10-1"');
  expect(answer.body).toBeNull();
  expect(files.reads).toEqual(["off/testorbit2", video]);
});

it("refuses originals, marks, traversal and unknown keys before reading, and never caches misses", async () => {
  const files = new MemoryFileStore();
  for (const key of [
    "clips/testorbit2/upright-5eed00000000a001.mp4",
    folder + "failed",
    folder + "facts.json",
    folder + "120.mp4",
    folder + "../240.mp4",
    "../" + video,
    "/" + video,
    video + "/",
    folder + "%2e%2e/240.mp4",
    video.replace("/mp4/", "/hls/"),
    picture + ".svg",
    picture + ".jpeg",
    picture + "0.jpg",
    picture.slice(0, -1) + "g.png",
    picture.replace("testorbit2", "..") + ".jpg",
    picture.replace("2/", "0/") + ".webp",
    picture.replace("2/", "2/../") + ".jpg",
    picture + ".jpg/../",
    "stills/testorbit2/poster.jpg",
    photo + ".svg",
    "other",
    "",
  ]) {
    await files.put(key, bytes);
    const answer = await serve(files, key);
    expect(answer.status).toBe(404);
    expect(answer.headers.get("cache-control")).toBe("no-store");
  }
  expect(files.reads).toEqual([]);
  const missing = await serve(files, video);
  expect(missing.status).toBe(404);
  expect(missing.headers.get("cache-control")).toBe("no-store");
});

it("serves only an exact banner key, even when near misses exist in the bucket", async () => {
  const files = new MemoryFileStore();
  for (const [suffix, status] of [
    ["0123456789abcdef.webp", 200],
    ["0123456789abcde.webp", 404],
    ["0123456789abcdef.svg", 404],
  ] as const) {
    const key = "pages/banners/" + suffix;
    await files.put(key, bytes);
    const response = await serve(files, key);
    expect(response.status).toBe(status);
    if (status === 200) expect(response.headers.get("cache-control")).toContain("public");
  }
});
