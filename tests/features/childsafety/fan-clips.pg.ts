import { afterAll, beforeAll, beforeEach, expect, it as test, setDefaultTimeout } from "bun:test";
import { readFileSync } from "node:fs";
import type { Decider } from "../../../src/features/actions/actions.ts";
import {
  fanDestination,
  lockFanClip,
  lockFanPost,
  lockReportedPost,
  lockTaken,
  mendReturns,
  reportFanPost,
  returnFanClip,
  safetyRows,
  settleCases,
} from "../../../src/features/childsafety/childsafety.ts";
import { clearCase } from "../../../src/features/childsafety/repository.ts";
import {
  clipIdOf,
  deletePost,
  fanClipsToEncode,
  fanHoldOf,
  fileAddress,
  originalOf,
  seenPosts,
  type ClipType,
} from "../../../src/features/creators/creators.ts";
import { releaseRebuilt, toMake } from "../../../src/features/creators/store/encoding.ts";
import { factsKeyOf, ladderFolderOf, lookFolderOf } from "../../../src/features/games/games.ts";
import { restOfFanLook } from "../../../src/features/looks/looks.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { pickCreatorsWords } from "../../../src/lib/words/creators/index.ts";
import { POST as pressLock } from "../../../src/routes/api/staff/child-safety/+server.ts";
import { POST as decide } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { load as open } from "../../../src/routes/staff/child-safety/[id=id]/+page.server.ts";
import { GET } from "../../../src/routes/media/fan/[post=id]/[round]/[file]/+server.ts";
import { empty } from "../../support/empty.ts";
import { clipIn, creatorWorld, moveClip } from "../../support/fan-clips.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore, root: AppRoot;
let tasks: (() => Promise<unknown>)[];
const bytes = (s: string) => new TextEncoder().encode(s);
const sample = readFileSync("src/stories/clips/tall.mp4");
const owner: Decider = {
  job: "owner",
  actorId: "owner",
  doneAlone: false,
  still: async () => true,
  alone: async () => false,
};
const checker: Decider = { ...owner, job: "checker", actorId: "checker" };
const post = (id: string) =>
  db.creatorPost.findUniqueOrThrow({ where: { id }, include: { clip: true, stream: true, stops: true } });
const subject = (id: string, round = 1) => clipIdOf(id, round);
const held = (subjectId: string) => db.childSafetyCase.findFirstOrThrow({ where: { subjectId } });
const lock = (id: string) => lockFanPost(id, 1, owner, root);
const remove = (id: string) => deletePost(root, "creator", id, lockReportedPost);
const read = async (key: string) => new Uint8Array(await new Response((await files.get(key))!.body).arrayBuffer());
const visible = async (id: string) => (await seenPosts(root, null, [id])).get(id);
const mine = async (id: string) =>
  (
    await seenPosts(
      root,
      { userId: "creator", ageBand: "adult", apart: { apart: new Set(), muted: new Set(), restrictedBy: new Set() } },
      [id],
    )
  ).get(id);
const issue = (postId: string) =>
  db.creatorReport.create({
    data: { postId, userId: "viewer", madeAt: new Date(), changedAt: new Date(), reason: "child" },
  });
async function release(id: string, gone = false) {
  expect(await safetyRows().show(id, owner)).toBe("done");
  return returnFanClip(id, gone, owner, root, restOfFanLook);
}
const drain = async () => {
  for (const task of tasks.splice(0)) await task();
};
const it = (name: string, run: () => Promise<void>) =>
  test(name, async () => {
    await databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        await run();
        return new Response();
      },
    });
  });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "User", "Game", "ChildSafetyCase", "StaffRecord", "AiLook", "RateLimit");
  await creatorWorld(db, "owner", "checker");
  tasks = [];
  files = new MemoryFileStore();
  root = {
    files,
    auth: { production: false, secret: "only-in-tests" },
    looks: { postLockSince: null },
    runInBackground: (task: () => Promise<unknown>) => {
      tasks.push(task);
    },
  } as unknown as AppRoot;
});

async function shown(type: ClipType = "video/mp4", original = false) {
  const at = new Date(Date.now() - 91 * 86400_000);
  const { id } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId: "creator",
      gameId: "game",
      createdAt: at,
      clip: { create: { type, bytes: sample.length, uploads: 1, round: 1, cameAt: at } },
    },
  });
  await moveClip(db, id, "making", at);
  await moveClip(db, id, "waiting", at);
  await moveClip(db, id, "shown", at);
  const key = originalOf(id, 1, type),
    folder = ladderFolderOf(key);
  if (original) await files.put(key, bytes("original"));
  await files.put(folder + "240.mp4", bytes("small"));
  await files.put(folder + "360.mp4", sample);
  await files.put(folder + "poster.jpg", bytes("poster"));
  await files.put(factsKeyOf(key), bytes("ready"));
  return { id, key, folder, at };
}

async function signed(id: string) {
  const seen = await visible(id);
  if (seen?.files !== "signed") throw new Error("Expected a shown clip");
  const url = new URL(fileAddress(root, seen, "240.mp4", null), "https://example.test");
  return async () =>
    (
      await GET({
        url,
        request: new Request(url),
        params: { post: id, round: "1", file: "240.mp4" },
        locals: { root, fanAddressUntil: Number(url.searchParams.get("until")) },
      } as never)
    ).status;
}

for (const type of ["video/mp4", "video/webm", "video/quicktime"] as const) {
  it("returns a 91-day-old " + type + " from the largest size with its poster and sound", async () => {
    const { id, key, folder, at } = await shown(type),
      visit = await signed(id);
    expect(await visit()).toBe(200);
    expect(await lock(id)).toBe("done");
    expect(await visit()).toBe(404);
    expect(await visible(id)).toBeUndefined();
    expect(await mine(id)).toMatchObject({ state: "checking", files: null, hidden: null, round: null });
    expect(pickCreatorsWords("en").state.checking).toBe("We're checking this clip");
    expect(await files.list(folder)).toEqual([]);
    const found = await held(subject(id));
    expect(found.key).toBe(key);
    expect(await read(found.lockedKey)).toEqual(new Uint8Array(sample));
    expect(await returnFanClip(found.id, false, owner, root, restOfFanLook)).toBe("unseen");
    expect(await release(found.id)).toBe("back");
    expect(await post(id)).toMatchObject({ shownAt: at, state: "shown", clip: { encodedAt: null } });
    expect(await visible(id)).toBeUndefined();
    expect((await mine(id))?.hidden).toBe("sizes");
    expect(await read(key)).toEqual(new Uint8Array(sample));
    expect(tasks).toHaveLength(1);
    await drain();
    expect(await visit()).toBe(404);
    expect(await visible(id)).toBeUndefined();
    expect(JSON.parse(new TextDecoder().decode(await read(factsKeyOf(key))))).toMatchObject({
      hasAudio: true,
      sizes: [240, 360],
    });
    await fanClipsToEncode(files);
    for (const name of ["240.mp4", "360.mp4"]) expect(await read(folder + name)).toEqual(new Uint8Array(sample));
    expect(await files.head(folder + "poster.jpg")).not.toBeNull();
    expect((await visible(id))?.state).toBe("shown");
    expect(await visit()).toBe(200);
    await mendReturns(files);
    expect(await files.head(key)).toBeNull();
    expect(await db.aiLook.count()).toBe(0);
  });
}

it("keeps a signed URL blocked when an old rebuild writes after a second lock", async () => {
  const { id, key, folder } = await shown(),
    visit = await signed(id);
  await lock(id);
  await release((await held(subject(id))).id);
  const [attempt] = await toMake({ post: id, round: 1 });
  expect(await lock(id)).toBe("done");
  await files.put(folder + "240.mp4", sample);
  await releaseRebuilt(attempt!, () => files.delete(fanHoldOf(key)));
  expect(await files.head(fanHoldOf(key))).not.toBeNull();
  expect(await visit()).toBe(404);
});

it("does not acknowledge a completed lock before the hold is stored", async () => {
  const { id, key } = await shown(),
    visit = await signed(id),
    put = files.put.bind(files);
  files.put = async (name, data) => {
    if (name === fanHoldOf(key)) throw new Error("unavailable");
    await put(name, data);
  };
  expect(await lock(id)).toBe("waits");
  expect((await held(subject(id))).settledAt).toBeNull();
  files.put = put;
  await settleCases(files);
  expect(await visit()).toBe(404);
});

it("reads the destination without waiting for an unrelated write lock on the post", async () => {
  const { id } = await shown();
  await lock(id);
  const found = await held(subject(id));
  await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "CreatorPost" WHERE id = ${id} FOR NO KEY UPDATE`;
    expect(await fanDestination(found.id, restOfFanLook)).toBe("shown");
  });
});

it("repairs a crash after recording sizes for a clip shown 91 days ago with no look left", async () => {
  const { id, key, at } = await shown();
  expect(+at).toBeLessThanOrEqual(Date.now() - 91 * 86400_000);
  await lock(id);
  await release((await held(subject(id))).id);
  await drain();
  const still = lookFolderOf(key) + "001.jpg";
  await files.put(still, bytes("private"));
  await db.fanClip.update({ where: { postId: id }, data: { encodedAt: new Date(), sizes: [240, 360] } });
  expect(await db.aiLook.count()).toBe(0);
  await mendReturns(files);
  expect(await files.head(still)).toBeNull();
  expect(await files.head(key)).toBeNull();
  expect(await files.head(fanHoldOf(key))).toBeNull();
  expect(await post(id)).toMatchObject({ shownAt: at, state: "shown" });
});

it("keeps the original first and finishes an interrupted move without serving it", async () => {
  const { id, key, folder } = await shown("video/webm", true),
    visit = await signed(id);
  const drop = files.delete.bind(files);
  files.delete = async name => {
    if (name === key) throw new Error("interrupted");
    await drop(name);
  };
  await lock(id);
  const found = await held(subject(id));
  expect(found.settledAt).toBeNull();
  expect(await visit()).toBe(404);
  expect(await read(found.lockedKey)).toEqual(bytes("original"));
  expect(await files.head(key)).not.toBeNull();
  files.delete = drop;
  await settleCases(files);
  expect(await files.head(key)).toBeNull();
  expect(await files.list(folder)).toEqual([]);
  expect((await held(subject(id))).settledAt).not.toBeNull();
});

for (const state of ["sent_back", "taken_down"] as const) {
  it("restores " + state + " without changing the reason", async () => {
    const id = await clipIn(db, state);
    await files.put(originalOf(id, 1, "video/mp4"), sample);
    await lock(id);
    expect(await release((await held(subject(id))).id)).toBe("back");
    expect(await post(id)).toMatchObject({ state, why: "other" });
    await drain();
    await fanClipsToEncode(files);
    expect((await post(id)).clip?.encodedAt).not.toBeNull();
    expect(await visible(id)).toBeUndefined();
  });
}

for (const first of ["staff", "delete"]) {
  it("keeps a child report when " + first + " gets the post first", async () => {
    const { id } = await shown();
    await issue(id);
    expect(await lockFanPost(id, 1, checker, root)).toBe("off");
    expect(await lockFanPost(id, 2, owner, root)).toBe("gone");
    const staff = () =>
      lockFanPost(id, 1, checker, { files, auth: root.auth, looks: { ...root.looks, postLockSince: "2026-01-01" } });
    if (first === "staff") expect(await staff()).toBe("done");
    expect(await remove(id)).toBe(true);
    if (first === "delete") {
      expect(await staff()).toBe("gone");
      expect(tasks).toHaveLength(1);
      await drain();
      expect((await held(subject(id))).settledAt).not.toBeNull();
    }
    expect(await mine(id)).toBeUndefined();
    await settleCases(files);
    expect(await db.childSafetyCase.count()).toBe(1);
    const found = await held(subject(id));
    expect(await release(found.id, true)).toBe("kept");
    expect((await post(id)).state).toBe("deleted");
    expect(tasks).toHaveLength(0);
  });
}

const fine = { child: 99, sexual: 0, gore: 0, attack: 0, scam: 0, private: 0, trick: 0, other_game: 0 };
for (const [state, answers, expected, why] of [
  ["waiting", fine, "shown", null],
  ["failed", fine, "shown", null],
  ["waiting", { ...fine, gore: 95 }, "sent_back", "violence"],
  ["waiting", { ...fine, attack: "refused" }, "sent_back", "unsure"],
  ["waiting", null, "sent_back", "unsure"],
] as const) {
  it(state + " uses only the rest of the answer " + JSON.stringify(answers), async () => {
    const id = await clipIn(db, "waiting"),
      thingId = subject(id);
    if (state === "failed") {
      await db.fanClip.update({ where: { postId: id }, data: { failed: "ours" } });
      await moveClip(db, id, state);
    }
    await files.put(originalOf(id, 1, "video/mp4"), sample);
    if (answers)
      await db.aiLook.create({
        data: {
          kind: "fan_clip",
          thingId,
          state: "done",
          personId: "creator",
          dueAt: new Date(),
          at: new Date(),
          doneAt: new Date(),
          scores: { got: "answers", answers },
        },
      });
    expect((await lockFanClip(thingId, "creator", { aiCallId: null }, new Date())).result).toBe("done");
    await settleCases(files);
    expect(await release((await held(thingId)).id)).toBe("back");
    expect(await post(id)).toMatchObject({ state: expected, why, clip: { failed: null } });
  });
}

it("repairs a lost return, then holds a late report apart from the replacement and its own case", async () => {
  const id = await clipIn(db, "sent_back"),
    key = originalOf(id, 1, "video/mp4");
  await files.put(key, sample);
  await lock(id);
  const first = await held(subject(id));
  expect(await release(first.id)).toBe("back");
  await files.delete(key);
  await mendReturns(files);
  expect(await read(key)).toEqual(new Uint8Array(sample));
  await files.delete(key);
  await db.fanClip.update({
    where: { postId: id },
    data: {
      uploads: 2,
      round: 2,
      cameAt: new Date(),
      type: "video/webm",
      sizes: [],
      width: null,
      height: null,
      durationMs: null,
      encodedAt: null,
      tries: 0,
    },
  });
  await moveClip(db, id, "making");
  await moveClip(db, id, "waiting");
  await mendReturns(files);
  expect(await files.head(key)).toBeNull();
  expect(await reportFanPost(first.id, "12345", owner, files)).toBe("done");
  expect((await post(id)).state).toBe("waiting");
  expect(await remove(id)).toBe(true);
  await drain();
  const other = {
    kind: "fan_clip" as const,
    subjectId: subject(id, 2),
    uploaderId: "creator",
    wasUp: false,
    sentAt: new Date(),
    key: originalOf(id, 2, "video/webm"),
  };
  expect(await lockTaken(other, { aiCallId: null }, [bytes("second")], files)).toBe("done");
  const second = await held(other.subjectId);
  expect(second.id).not.toBe(first.id);
  expect(second.lockedKey).not.toBe(first.lockedKey);
  expect(await read(first.lockedKey)).toEqual(new Uint8Array(sample));
  expect(await files.head(second.lockedKey)).not.toBeNull();
  expect(await release(second.id, true)).toBe("kept");
  expect((await post(id)).state).toBe("deleted");
});

// Move just the recorded dates, as the database's clock controls clearing.
const passes = (id: string, days: number) =>
  db.$transaction(async tx => {
    const { notHarmAt, clearsAt } = await tx.childSafetyCase.findUniqueOrThrow({ where: { id } });
    const ms = days * 86400_000;
    await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
    await tx.childSafetyCase.update({
      where: { id },
      data: { notHarmAt: new Date(notHarmAt!.getTime() - ms), clearsAt: new Date(clearsAt!.getTime() - ms) },
    });
    await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;
  });

it("clears a kept clip's hold with its case after seven days", async () => {
  const { id, key } = await shown();
  await lock(id);
  const found = await held(subject(id));
  await remove(id);
  expect(await release(found.id, true)).toBe("kept");
  expect(await files.head(fanHoldOf(key))).not.toBeNull();
  await passes(found.id, 7);
  await clearCase(found.id, files);
  expect(await files.head(fanHoldOf(key))).toBeNull();
  expect(await files.head(found.lockedKey)).toBeNull();
});

it("keeps the only copy after eight days of encoder trouble and clears it once the sizes are back", async () => {
  const { id, key } = await shown();
  await lock(id);
  const found = await held(subject(id));
  await release(found.id);
  await passes(found.id, 8);
  await files.delete(key);
  await clearCase(found.id, files);
  expect(await read(found.lockedKey)).toEqual(new Uint8Array(sample));
  expect((await held(subject(id))).facts).toEqual({});
  expect(await reportFanPost(found.id, "12345", owner, files)).toBe("gone");
  expect(await read(key)).toEqual(new Uint8Array(sample));
  await drain();
  await fanClipsToEncode(files);
  await clearCase(found.id, files);
  expect(await files.head(key)).toBeNull();
  expect(await files.head(found.lockedKey)).toBeNull();
  expect((await held(subject(id))).facts).toEqual({});
  expect((await visible(id))?.state).toBe("shown");
});

for (const down of [false, true]) {
  it("keeps only stream facts and one stop, already taken down = " + String(down), async () => {
    const at = new Date();
    const channel = await db.creatorChannel.create({
      data: { userId: "creator", place: "twitch", name: "example", placeUserId: "test123", linkedAt: at },
    });
    const { id } = await db.creatorPost.create({
      data: {
        kind: "stream",
        state: "live",
        creatorUserId: "creator",
        gameId: "game",
        createdAt: at,
        shownAt: at,
        stream: {
          create: { place: "twitch", channelId: channel.id, seenAt: at, startedAt: at, title: "Never keep this" },
        },
      },
    });
    if (down)
      await db.$transaction(async tx => {
        await tx.creatorPost.update({
          where: { id },
          data: { state: "taken_down", downById: "owner", downAt: at, why: "other" },
        });
        await tx.liveStream.update({ where: { postId: id }, data: { endedAt: at } });
        await tx.streamsStopped.create({ data: { postId: id, userId: "creator", at } });
      });
    expect(await lockFanPost(id, null, owner, root)).toBe("done");
    const found = await held(id),
      locked = await post(id);
    expect(found.kind).toBe("words");
    expect(locked.stream?.endedAt).not.toBeNull();
    expect(locked.stops).toHaveLength(1);
    const text = new TextDecoder().decode(await read(found.lockedKey));
    for (const value of ["example", "twitch", "test123", at.toISOString(), "Moss Runner"])
      expect(text).toContain(value);
    expect(JSON.stringify(found.facts) + text).not.toContain("Never keep this");
    expect(await release(found.id)).toBe("back");
    expect((await post(id)).state).toBe(down ? "taken_down" : "ended");
    if (!down) {
      expect(await lockFanPost(id, null, owner, root)).toBe("done");
      const next = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id, notHarmAt: null } });
      expect(await reportFanPost(found.id, "12345", owner, files)).toBe("done");
      expect(await release(next.id)).toBe("already");
      expect((await post(id)).state).toBe("locked");
      return;
    }
    await passes(found.id, 6);
    await clearCase(found.id, files);
    expect(await files.head(found.lockedKey)).not.toBeNull();
    await passes(found.id, 1);
    await clearCase(found.id, files);
    expect(await files.head(found.lockedKey)).toBeNull();
  });
}

it("lets only the owner open the case and plays an MP4 kept at a WebM key before returning it", async () => {
  const { id: post } = await shown("video/webm");
  async function session(userId: "owner" | "checker") {
    await db.staffAssignment.createMany({ data: rolesOf(userId).map(role => ({ userId, role })) });
    return {
      staff: await atWork(db, userId, userId),
      viewer: { userId, name: userId, ageBand: "adult", isStaff: true },
      root: { ...root, play: {}, ai: { decisions: createOffDecisions(), writer: createOffWriter() } },
    };
  }
  const admin = await session("owner"),
    staff = await session("checker"),
    url = new URL("https://example.test");
  const press = (locals: typeof admin, body: object, id = "") => {
    const request = new Request(url, {
      method: "POST",
      headers: { origin: url.origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return (id ? decide : pressLock)({ url, request, params: { id }, locals } as never);
  };
  await issue(post);
  expect((await press(staff, { post, round: 1 })).status).toBe(404);
  expect((await press(admin, { post, round: 1 })).status).toBe(204);
  const { id } = await held(subject(post));
  expect((await press(staff, { do: "show" }, id)).status).toBe(404);
  expect(await open({ params: { id }, locals: admin, url } as never)).toMatchObject({
    view: { kind: "fan_clip", destination: "shown", pageGone: false },
  });
  const response = await press(admin, { do: "show" }, id);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("video/mp4");
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array(sample));
  // The same owner answers in another tab while a second viewing is opening.
  const get = files.get.bind(files);
  let cancelled = false;
  files.get = async (name, range) => {
    files.get = get;
    const file = await get(name, range);
    if (!file) throw new Error("Missing case copy");
    await file.body.cancel();
    expect(await (await press(admin, { do: "not-harm", gone: false }, id)).json()).toEqual({ result: "back" });
    return {
      file: file.file,
      body: new ReadableStream<Uint8Array>({
        cancel() {
          cancelled = true;
        },
      }),
    };
  };
  expect((await press(admin, { do: "show" }, id)).status).toBe(409);
  expect(cancelled).toBe(true);
  expect(tasks).toHaveLength(1);
});
