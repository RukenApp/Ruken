import { OFF } from "../../src/lib/files/off.ts";
import { gzipSync } from "node:zlib";
import { afterEach, expect, it } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ffmpegArgs } from "../../cloudflare/encoder/ladder.ts";
import { checkStarts, dockerEncoder, folderStore, r2Store, run } from "../../scripts/reencode-clips.ts";
import { CLIPS } from "../../scripts/seed-preview.ts";
import {
  factsKeyOf,
  ladderFolderOf,
  type Encoder,
  type LadderRepository,
  recordLadder,
} from "../../src/features/games/ladders.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { GET } from "../../src/routes/media/[...key]/+server.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";

const local = { DATABASE_URL: "postgres://localhost/test" };
const live = {
  DATABASE_URL: "postgres://ep-live.example.neon.tech/db",
  R2_BUCKET: "ruken-games",
  CLOUDFLARE_ACCOUNT_ID: "a".repeat(32),
  CLOUDFLARE_API_TOKEN: "fake",
};
const approved = "--owner-approved=2026-12-16T13:00:00Z";
const first = CLIPS[0]!;
const held = CLIPS[1]!;
const temp: string[] = [];
afterEach(() => {
  for (const path of temp.splice(0)) rmSync(path, { recursive: true, force: true });
});

function setup() {
  const dir = mkdtempSync(join(tmpdir(), "reencode-"));
  temp.push(dir);
  const folder = join(dir, "bucket");
  mkdirSync(folder);
  const plan = join(dir, "plan.json");
  const files = folderStore(folder);
  const rows = [
    { table: "GameClip" as const, key: first.key },
    { table: "GameHeldClip" as const, key: held.key },
  ];
  const updates: string[] = [];
  const db = {
    async clips() {
      return rows;
    },
    async realAccounts() {
      return 0;
    },
    async updateGameClip(key: string, data: Parameters<LadderRepository["updateGameClip"]>[1]) {
      updates.push(key);
      const row = rows.find(r => r.key === key && r.table === "GameClip");
      if (!row) throw new Error("Unexpected clip update");
      Object.assign(row, data, { encodedAt: new Date() });
    },
    async close() {},
  };
  const args = ["--folder=" + folder, "--plan-file=" + plan];
  return { dir, files, rows, db, updates, args, plan, connect: async () => db };
}

it("rejects unsafe targets, approvals, CI and missing mutation flags before connecting", async () => {
  let calls = 0;
  const connect = async () => {
    calls++;
    throw new Error();
  };
  for (const [env, args] of [
    [
      { ...live, DIRECT_DATABASE_URL: live.DATABASE_URL, PREVIEW_DATABASE_HOST: " EP-LIVE.example.neon.tech " },
      ["encode", "--write", "--production", "--bucket=ruken-games", approved],
    ],
    [{ ...local, R2_BUCKET: "ruken-games" }, ["plan", "--folder=.", "--bucket="]],
    [local, ["plan", "--folder=.", "--bucket="]],
    [live, ["plan"]],
    [live, ["plan", "--production"]],
    [live, ["encode", "--write", "--production", "--owner-approved=2026-02-30T13:00:00Z"]],
    [live, ["plan", "--production", "--owner-approved=2026-12-16T13:00:00+00:00"]],
    [{ ...live, GITHUB_ACTIONS: "true" }, ["clean-hls", "--delete", "--production", approved]],
    [{ ...live, R2_BUCKET: "ruken-preview-games" }, ["plan", "--preview"]],
    [{ ...local, R2_BUCKET: "ruken-games" }, ["plan", "--folder=."]],
    [{ DATABASE_URL: "postgres://localhost/test?host=live" }, ["plan", "--folder=."]],
    [local, ["encode", "--folder=."]],
    [local, ["clean-hls", "--folder=."]],
  ] as const) {
    await expect(run([...args], env, { connect })).rejects.toThrow();
  }
  expect(calls).toBe(0);
});

it("refuses a plan file in or under the bucket folder before connecting, and takes one beside it", async () => {
  const { dir, connect } = setup();
  const bucket = join(dir, "bucket");
  const outside = join(dir, "bucket-plans");
  // A name that starts with two dots is still a folder inside the bucket.
  for (const path of [join(bucket, "clips/deep"), join(bucket, "..plans"), outside])
    mkdirSync(path, { recursive: true });
  // A folder link outside the bucket that leads back in ("junction" is the kind Windows lets anyone make).
  symlinkSync(join(bucket, "clips"), join(dir, "link"), "junction");
  let calls = 0;
  const plan = (folder: string) =>
    run(["plan", "--folder=" + bucket, "--plan-file=" + join(folder, "plan.json")], local, {
      connect: async () => {
        calls++;
        return connect();
      },
    });
  for (const inside of [
    bucket,
    join(bucket, "clips"),
    join(bucket, "clips/deep"),
    join(bucket, "..plans"),
    join(dir, "link"),
    join(dir, "link/deep"),
  ])
    await expect(plan(inside), inside).rejects.toThrow("Refused");
  expect(calls).toBe(0);
  for (const beside of [dir, outside]) expect((await plan(beside)).clips).toBe(2);
  expect(calls).toBe(2);
});

it("lists a folder's files by the storage keys they were put under, at every depth", async () => {
  const { files } = setup();
  const keys = ["clips/a/one.mp4", "clips/a/hls/wide/240/1.m4s", "clips/a/hls/wide/ready", "clips/b/two.mp4"];
  for (const key of keys) await files.put(key, marker);
  expect((await files.list("clips/")).sort()).toEqual([...keys].sort());
  expect((await files.list("clips/a/hls/wide/")).sort()).toEqual(keys.slice(1, 3));
  expect(await files.deleteAll("clips/a/hls/")).toBe(2);
  expect((await files.list("clips/")).sort()).toEqual([keys[0]!, keys[3]!]);
});

it("checks for real accounts on preview before accessing storage", async () => {
  const { db, plan, connect } = setup();
  const files = new MemoryFileStore();
  db.realAccounts = async () => 1;
  const env = {
    ...live,
    R2_BUCKET: "ruken-preview-games",
    PREVIEW_DATABASE_HOST: "ep-preview.example.neon.tech",
    DATABASE_URL: "postgres://ep-preview.example.neon.tech/db",
  };
  const args = ["plan", "--preview", "--plan-file=" + plan];
  await expect(run(args, env, { files, connect })).rejects.toThrow();
  expect(files.reads).toEqual([]);
  db.realAccounts = async () => 0;
  expect((await run(args, env, { files, connect })).clips).toBe(2);
});

const legacy = (key: string) => ladderFolderOf(key).replace("/mp4/", "/hls/");
const marker = new Uint8Array([1, 2]);
const hasLocalFfmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;

it("plans, encodes both shapes once, probes and serves the ladder, then deletes only verified HLS", async () => {
  const { dir, files, args, plan, updates, connect } = setup();
  const hls: string[] = [];
  for (const clip of [first, held]) {
    await files.put(clip.key, readFileSync(clip.file));
    for (const name of ["ready", "failed", "master.m3u8", "240/1.m4s"]) {
      hls.push(legacy(clip.key) + name);
      await files.put(legacy(clip.key) + name, marker);
    }
  }
  const still = "clips/testorbit2/stills/first.jpg";
  const other = "clips/testorbit2/hls/wide-0000000000000000/ready";
  await files.put(still, marker);
  await files.put(other, marker);
  let calls = 0;
  let docker: ReturnType<typeof dockerEncoder> | undefined;
  const encode: Encoder = async body => {
    if (!hasLocalFfmpeg) {
      calls++;
      docker ??= dockerEncoder();
      return (await docker.start())(body);
    }
    const clip = [first, held][calls++]!;
    const outDir = join(dir, String(calls));
    mkdirSync(outDir);
    const input = join(dir, "original");
    writeFileSync(input, new Uint8Array(await new Response(body).arrayBuffer()));
    const facts = readFileSync(join(clip.folder, "facts.json"));
    execFileSync("ffmpeg", ffmpegArgs({ input, outDir, ...JSON.parse(facts.toString()) }));
    writeFileSync(join(outDir, "facts.json"), facts);
    return new Response(gzipSync(execFileSync("tar", ["-cf", "-", "-C", outDir, "."]))).body!;
  };
  const ranges: string[] = [];
  // No game here was ever taken down, and the clip store takes no key but a clip's.
  const served = { ...files, head: async (key: string) => (key.startsWith(OFF) ? null : files.head(key)) };
  const http = (async (url: URL, init: RequestInit) => {
    const request = new Request(url, init);
    const key = url.pathname.slice("/media/".length);
    if (request.headers.get("range") === "bytes=0-1") ranges.push(key);
    // No clip here was ever locked.
    return databasePerRequest(
      () => ({ childSafetyCase: { findMany: async () => [] } }) as never,
      () => {},
    )({
      event: {} as never,
      resolve: async () =>
        GET({ request, params: { key }, locals: { root: { files: served, looks: { postLockSince: null } } } } as never),
    });
  }) as unknown as typeof fetch;
  const job = (...steps: string[]) => run([...steps, ...args], local, { connect, encode, http });
  try {
    const before = (await files.list("clips/")).sort();
    const dry = await job("plan");
    expect(dry).toMatchObject({ clips: 2, held: 1, hls: 8, existing: 0 });
    const saved = JSON.parse(readFileSync(plan, "utf8"));
    expect(saved.clips).toMatchObject([
      { key: first.key, table: "GameClip", original: true, made: false },
      { key: held.key, table: "GameHeldClip", original: true, made: false },
    ]);
    expect([...saved.clips[0].hls, ...saved.clips[1].hls].sort()).toEqual(hls.sort());
    expect(await files.list("clips/").then(keys => keys.sort())).toEqual(before);
    expect(updates).toEqual([]);
    expect((await job("clean-hls", "--delete")).failed).toBe(2);
    const encoded = await job("encode", "--write");
    expect(encoded.encoded).toBe(2);
    const again = await job("encode", "--write");
    expect(again.encoded).toBe(0);
    expect(calls).toBe(2);
    expect(updates).toEqual([first.key]);
    const verified = await job("verify", "--media-base=http://localhost");
    expect(verified.verified).toBe(2);
    expect(ranges.length).toBe(6);
    const poster = ladderFolderOf(held.key) + "poster.jpg";
    await files.delete(poster);
    expect(await job("clean-hls", "--delete")).toMatchObject({ verified: 1, failed: 1, deleted: 0 });
    for (const key of hls) expect(await files.head(key)).not.toBeNull();
    await files.put(poster, readFileSync(join(held.folder, "poster.jpg")));
    const keep = (await files.list("clips/")).filter(key => !hls.includes(key)).sort();
    const clean = await job("clean-hls", "--delete");
    expect(clean.deleted).toBe(8);
    expect((await files.list("clips/")).sort()).toEqual(keep);
    expect(keep).toContain(still);
    expect(keep).toContain(other);
    expect(keep).toContain(first.key);
    expect(keep).toContain(factsKeyOf(held.key));
    console.log(JSON.stringify([dry, encoded, again, verified, clean]));
  } finally {
    docker?.close();
  }
}, 60000);

it("counts missing and corrupt originals and continues to the next clip", async () => {
  const { rows, args, connect, updates } = setup();
  const files = new MemoryFileStore();
  rows.unshift({ table: "GameClip", key: CLIPS[2]!.key });
  await files.put(first.key, marker);
  await files.put(held.key, readFileSync(held.file));
  let calls = 0;
  const encode: Encoder = async () => {
    if (!calls++) throw new Error("private encoder details");
    return new Response(gzipSync(execFileSync("tar", ["-cf", "-", "-C", held.folder, "."]))).body!;
  };
  const summary = await run(["encode", "--write", ...args], local, { files, connect, encode });
  expect(summary).toMatchObject({ missing: 1, failed: 1, encoded: 1 });
  expect(JSON.stringify(summary)).not.toContain("private");
  expect(updates).toEqual([]);
  expect(await files.head(factsKeyOf(held.key))).not.toBeNull();
});

it("verifies a large fast-start MP4 and removes temporary probe files", async () => {
  const { rows, args, connect, db, files } = setup();
  rows.pop();
  const prefix = ladderFolderOf(first.key);
  const free = Buffer.alloc(8 + 262_144);
  free.writeUInt32BE(free.length);
  free.write("free", 4);
  const large = Buffer.concat([readFileSync(join(first.folder, "240.mp4")), free]);
  expect(large.length).toBeGreaterThan(262_144);
  await files.put(prefix + "240.mp4", large);
  for (const name of ["360.mp4", "poster.jpg", "facts.json"]) {
    await files.put(prefix + name, readFileSync(join(first.folder, name)));
  }
  await recordLadder(db, files, first.key);

  const probeDirs = () => readdirSync(tmpdir()).filter(name => name.startsWith("ruken-probe-"));
  const before = new Set(probeDirs());
  const summary = await run(["verify", ...args], local, { files, connect });
  expect(summary).toMatchObject({ verified: 1, failed: 0 });
  expect(probeDirs().filter(name => !before.has(name))).toEqual([]);
}, 60000);

it("keeps HLS on invalid facts, a wrong length, a non-faststart file or an incorrect range", async () => {
  const { rows, args, connect, db } = setup();
  rows.pop();
  const files = new MemoryFileStore();
  const prefix = ladderFolderOf(first.key);
  const ready = legacy(first.key) + "ready";
  await files.put(ready, marker);
  const clean = () => run(["clean-hls", "--delete", ...args], local, { files, connect });
  for (const name of ["240.mp4", "360.mp4", "poster.jpg"]) {
    await files.put(prefix + name, readFileSync(join(first.folder, name)));
  }
  await files.put(factsKeyOf(first.key), new TextEncoder().encode('{"sizes":[240]}'));
  expect((await clean()).failed).toBe(1);
  await files.put(factsKeyOf(first.key), readFileSync(join(first.folder, "facts.json")));
  await recordLadder(db, files, first.key);
  expect((await run(["verify", ...args], local, { files, connect })).verified).toBe(1);
  const video = readFileSync(join(first.folder, "240.mp4"));
  const bad = Buffer.from(video);
  bad.write("mdat", bad.indexOf("moov"));
  await files.put(prefix + "240.mp4", bad);
  expect((await clean()).failed).toBe(1);
  await files.put(prefix + "240.mp4", video);
  const get = files.get.bind(files);
  files.get = async key => {
    const item = await get(key);
    if (item && key.endsWith("360.mp4")) item.file.size++;
    return item;
  };
  expect((await clean()).failed).toBe(1);
  files.get = get;
  const http = (async () => new Response(video)) as unknown as typeof fetch;
  expect(
    (await run(["clean-hls", "--delete", "--media-base=http://localhost", ...args], local, { files, connect, http }))
      .failed,
  ).toBe(1);
  expect(await files.head(ready)).not.toBeNull();
}, 60000);

it("repairs a missing recording once and refuses cleanup for any database mismatch", async () => {
  const { db, rows, updates, args, connect, files } = setup();
  const ready = legacy(first.key) + "ready";
  await files.put(ready, marker);
  await files.put(first.key, readFileSync(first.file));
  for (const name of ["240.mp4", "360.mp4", "poster.jpg", "facts.json"]) {
    await files.put(ladderFolderOf(held.key) + name, readFileSync(join(held.folder, name)));
  }
  let encodes = 0;
  const encode: Encoder = async () => {
    encodes++;
    return new Response(gzipSync(execFileSync("tar", ["-cf", "-", "-C", first.folder, "."]))).body!;
  };
  const job = (...steps: string[]) => run([...steps, ...args], local, { connect, encode });
  const blocked = async () => {
    expect(await job("verify")).toMatchObject({ verified: 1, failed: 1 });
    expect(await job("clean-hls", "--delete")).toMatchObject({ failed: 1, deleted: 0 });
    expect(await files.head(ready)).not.toBeNull();
  };
  const update = db.updateGameClip;
  db.updateGameClip = async () => {
    throw new Error("interrupted");
  };
  await expect(job("encode", "--write")).rejects.toThrow("interrupted");
  expect(await files.head(factsKeyOf(first.key))).not.toBeNull();
  await blocked();
  db.updateGameClip = update;
  expect(await job("encode", "--write")).toMatchObject({ encoded: 0, healed: 1, failed: 0 });
  expect(updates).toEqual([first.key]);
  expect(await job("verify")).toMatchObject({ verified: 2, failed: 0 });
  expect(await job("encode", "--write")).toMatchObject({ encoded: 0, healed: 0, failed: 0 });
  expect(encodes).toBe(1);
  expect(updates).toEqual([first.key]);
  const recorded = { ...rows[0]! };
  for (const mismatch of [{ ladder: [240] }, { width: 1 }, { height: 1 }, { durationMs: 1 }]) {
    Object.assign(rows[0]!, recorded, mismatch);
    await blocked();
  }
}, 60000);

it("allows one AAC frame of priming and rejects invalid stream or container starts", () => {
  const video = { codec_type: "video", start_pts: 0, start_time: "0" };
  const audio = { codec_type: "audio", start_pts: -1024, start_time: "-0.03125", sample_rate: "32768" };
  const format = { start_time: "0" };
  checkStarts({ format, streams: [video] });
  checkStarts({ format, streams: [video, audio] });
  for (const start_time of ["", "NaN", "0.1"]) {
    expect(() => checkStarts({ format: { start_time }, streams: [video] })).toThrow();
    expect(() => checkStarts({ format, streams: [{ ...video, start_time }] })).toThrow();
    expect(() => checkStarts({ format, streams: [video, audio, { ...audio, start_time }] })).toThrow();
  }
  for (const sample_rate of ["0", "-1", "Infinity", "bad"]) {
    expect(() => checkStarts({ format, streams: [video, { ...audio, sample_rate }] })).toThrow();
  }
  expect(() => checkStarts({ format, streams: [audio] })).toThrow();
  expect(() => checkStarts({ format, streams: [{ ...video, start_pts: 1 }] })).toThrow();
});

function fakeHttp(reply: (request: Request) => Response | Promise<Response>) {
  return (async (input: RequestInfo | URL, init?: RequestInit) =>
    reply(new Request(input, init))) as unknown as typeof fetch;
}

const object = { key: first.key, size: 3, etag: "tag" };

it("lists R2 objects beyond a full page and preserves the opaque cursor", async () => {
  const result = Array.from({ length: 1000 }, (_, i) => ({ ...object, key: "clips/" + i }));
  const cursor = "a+/=";
  let calls = 0;
  const store = r2Store(
    "bucket",
    live,
    fakeHttp(request => {
      const query = new URL(request.url).searchParams;
      expect(query.get("prefix")).toBe("clips/");
      expect(query.get("per_page")).toBe("1000");
      expect(query.get("cursor")).toBe(calls ? cursor : null);
      return Response.json(
        calls++
          ? { success: true, result: [object], result_info: { is_truncated: false } }
          : { success: true, result, result_info: { is_truncated: true, cursor } },
      );
    }),
  );
  expect(await store.list("clips/")).toEqual([...result.map(o => o.key), first.key]);
  expect(calls).toBe(2);
});

it("rejects malformed R2 responses and missing, invalid or repeated cursors", async () => {
  const page = { success: true, result: [object] };
  for (const value of [
    null,
    {},
    { result: [] },
    { ...page, success: false },
    { ...page, result: {} },
    { ...page, result_info: { is_truncated: "false" } },
    ...[undefined, "", 3, "repeat"].map(cursor => ({ ...page, result_info: { is_truncated: true, cursor } })),
    ...[
      null,
      { ...object, key: 1 },
      { ...object, etag: null },
      { ...object, size: -1 },
      { ...object, size: 1.2 },
      { ...object, size: "3" },
    ].map(entry => ({ ...page, result: [entry] })),
  ]) {
    let calls = 0;
    const store = r2Store(
      "bucket",
      live,
      fakeHttp(() => Response.json(++calls <= 2 ? value : page)),
    );
    await expect(store.list("clips/")).rejects.toThrow("Refused");
  }
});

it("reads R2 metadata and ranges, handles missing keys, uploads and deletes", async () => {
  const methods: string[] = [];
  const store = r2Store(
    "bucket",
    live,
    fakeHttp(async request => {
      expect(request.headers.get("authorization")).toBe("Bearer fake");
      expect(request.redirect).toBe("error");
      const url = new URL(request.url);
      if (url.search) return Response.json({ success: true, result: [object] });
      expect(url.pathname.endsWith("/bucket/objects/" + first.key)).toBe(true);
      methods.push(request.method);
      if (request.method === "GET") {
        expect(request.headers.get("range")).toBe("bytes=1-2");
        return new Response(marker, { status: 206 });
      }
      if (request.method === "PUT") expect(new Uint8Array(await request.arrayBuffer())).toEqual(marker);
      return new Response(null, { status: methods.length === 4 ? 404 : 204 });
    }),
  );
  expect(await store.head(first.key)).toMatchObject({ size: 3, etag: "tag" });
  expect(await store.head(held.key)).toBeNull();
  expect(await store.get(held.key)).toBeNull();
  const item = await store.get(first.key, { offset: 1, length: 2 });
  expect(new Uint8Array(await new Response(item!.body).arrayBuffer())).toEqual(marker);
  await store.put(first.key, marker);
  await store.delete(first.key);
  await store.delete(first.key);
  expect(methods).toEqual(["GET", "PUT", "DELETE", "DELETE"]);
});

it("rejects R2 HTTP errors, including through the job's injected transport", async () => {
  const { plan, connect } = setup();
  const http = fakeHttp(() => new Response(null, { status: 503 }));
  const store = r2Store("bucket", live, http);
  await expect(store.put(first.key, marker)).rejects.toThrow("Refused");
  await expect(store.delete(first.key)).rejects.toThrow("Refused");
  await expect(run(["plan", "--production", approved, "--plan-file=" + plan], live, { connect, http })).rejects.toThrow(
    "Refused",
  );
});
