import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { unpackStills } from "../../../src/features/childsafety/childsafety.browser.ts";
import { SINCE } from "../../../src/features/creators/gates.ts";
import { clipIdOf, originalOf } from "../../../src/features/creators/creators.ts";
import { factsKeyOf, lookFolderOf } from "../../../src/features/games/games.ts";
import { lookAtClip, sweepLooks } from "../../../src/features/looks/looks.ts";
import { claim, closeOld, mayPayFor, read, type Row } from "../../../src/features/looks/repository.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { POST } from "../../../src/routes/jobs/look-clip/+server.ts";
import { empty } from "../../support/empty.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore, clock: TestClock;
let asked: Look[], held: string[], during: () => Promise<unknown>;
const now = () => new Date(clock.epochMs()),
  noWait = () => Promise.resolve();
const bytes = (text: string) => new TextEncoder().encode(text);
const root = () => {
  const fake = createFakeLooker();
  if (fake.name === "off") throw new Error("Expected a fake");
  const looker: Looker = {
    ...fake,
    async look(look) {
      asked.push(look);
      held.push((await db.aiHold.findFirstOrThrow()).lane);
      await during();
      return fake.look(look);
    },
    async hear(sound) {
      held.push((await db.aiHold.findFirstOrThrow()).lane);
      return fake.hear(sound);
    },
    async glance() {
      throw new Error("The free checker cannot see video");
    },
  };
  return { auth: { production: false }, files, looks: { saidKey: new Uint8Array(32), postLockSince: null }, looker };
};

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
const one = (id: string) => inside(() => lookAtClip(root(), id, clock, noWait));
const sweep = () => inside(() => sweepLooks(root(), clock, noWait));
const limit = (limitMicros: number) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "maker", now: now() }));
const post = (id: string) =>
  db.creatorPost.findUniqueOrThrow({ where: { id }, include: { clip: true, notices: true } });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock("2026-12-23T18:00:00Z");
  files = new MemoryFileStore();
  asked = [];
  held = [];
  during = noWait;
  await empty(
    db,
    "User",
    "Game",
    "StaffRecord",
    "ChildSafetyCase",
    "AiCall",
    "AiLook",
    "AiFlag",
    "AiHold",
    "AiBudget",
    "StaffSwitch",
    "RateLimit",
  );
  for (const id of ["maker", "creator"])
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        adultOn: new Date("2000-01-01"),
        countryCode: "US",
        regionCode: "IL",
      },
    });
  await db.game.create({
    data: {
      id: "game",
      publicId: "gamefilesa",
      slug: "moon-hop",
      name: "Moon Hop",
      makerUserId: "maker",
      oneLine: "Hop from crater to crater.",
      playsOn: "computer_only",
      repoFullName: "example/moon-hop",
      ageRating: "age_7",
      genres: ["racing"],
    },
  });
  await db.staffSwitch.create({ data: { name: "ai_looks", off: false, why: "test", byId: "maker", at: now() } });
  await limit(25_000_000);
});

async function waiting(says = "Look here", sound?: string, making = false) {
  const at = now(),
    facts = { width: 320, height: 240, durationMs: 15_000, sizes: [240] };
  const { id } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId: "creator",
      gameId: "game",
      createdAt: at,
      clip: {
        create: {
          ...(!making && { ...facts, encodedAt: at }),
          type: "video/webm",
          bytes: 1000,
          uploads: 1,
          round: 1,
          cameAt: at,
          says,
        },
      },
    },
  });
  await db.fanClipSent.create({ data: { postId: id, round: 1, at } });
  await db.creatorPost.update({ where: { id }, data: { state: "making", sentAt: at } });
  if (!making) await db.creatorPost.update({ where: { id }, data: { state: "waiting" } });
  const key = originalOf(id, 1, "video/webm"),
    thingId = clipIdOf(id, 1),
    folder = lookFolderOf(key);
  await files.put(key, bytes("original"));
  await files.put(factsKeyOf(key), bytes(JSON.stringify({ ...facts, hasAudio: sound !== undefined })));
  for (let i = 1; i <= 15; i++)
    await files.put(folder + String(i).padStart(3, "0") + ".jpg", bytes("still " + String(i)));
  if (sound !== undefined) await files.put(folder + "sound.m4a", bytes(sound));
  const row = { kind: "fan_clip", thingId, personId: "creator", at, dueAt: at, state: "waiting" } as const;
  if (!making) await db.aiLook.create({ data: row });
  return {
    id,
    key,
    folder,
    thingId,
    row: { ...row, round: 1, tries: 1, said: null, scores: null, aiCallId: null } satisfies Row,
  };
}

it("records and looks at the encoder's round alone, and ignores a repeated alarm", async () => {
  clock = new TestClock(systemClock.now());
  await limit(25_000_000);
  const other = await waiting("Good game", undefined, true),
    clip = await waiting("Good game", undefined, true);
  const send = () =>
    inside(async () => {
      const request = new Request("http://ruken.internal/jobs/look-clip", {
        method: "POST",
        headers: { authorization: "Bearer test", "content-type": "application/json" },
        body: JSON.stringify({ post: clip.id, round: 1 }),
      });
      return (await POST({ request, locals: { root: { ...root(), jobs: { secret: "test" } } } } as never)).json();
    });
  expect(await send()).toEqual({ taken: 1 });
  expect(await send()).toEqual({ taken: 0 });
  expect(asked).toHaveLength(1);
  expect((await post(clip.id)).state).toBe("shown");
  expect((await post(other.id)).state).toBe("making");
});

it("recovers an encoded round when the alarm never reached the app", async () => {
  const clip = await waiting("Good game", undefined, true);
  expect(await db.aiLook.count()).toBe(0);
  await sweep();
  expect((await post(clip.id)).state).toBe("shown");
  expect(await db.aiLook.count({ where: { thingId: clip.thingId, state: "done" } })).toBe(1);
  expect(await one(clip.thingId)).toBe(0);
});

it("takes only the named round, once, and reserves the picture budget for speech and stills separately", async () => {
  const other = await waiting(),
    clip = await waiting("Call 312-555-0101", "[gore 3]");
  expect(await Promise.all([one(clip.thingId), one(clip.thingId)]).then(xs => xs.sort())).toEqual([0, 1]);
  expect(held).toEqual(["pictures", "pictures"]);
  expect(await db.aiHold.count()).toBe(0);
  expect(asked).toHaveLength(1);
  expect(asked[0]).toMatchObject({
    stills: true,
    wrote: "Call •••\n[gore 3]",
    around: { game: "Moon Hop", kinds: "racing" },
  });
  expect(asked[0]!.questions.map(q => q.name)).toEqual([
    "child",
    "sexual",
    "gore",
    "attack",
    "scam",
    "private",
    "trick",
    "other_game",
  ]);
  expect(asked[0]!.pictures).toHaveLength(15);
  expect(await post(clip.id)).toMatchObject({ state: "shown", notices: [{ kind: "shown", gameId: "game" }] });
  expect(await files.list(clip.folder)).toEqual([]);
  expect(await files.head(clip.key)).toBeNull();
  expect((await post(other.id)).state).toBe("waiting");
  await sweep();
  expect((await post(other.id)).state).toBe("shown");
});

it.each([
  ["[gore 95]", "violence"],
  ["[gore 94]", "unsure"],
  ["[other_game 95]", "other_game"],
  ["[trick 90]", "unsure"],
  ["[checker unread]", "unsure"],
])("sends back %s with its reason and no staff card", async (says, why) => {
  const clip = await waiting(says);
  await inside(() =>
    lookAtClip({ ...root(), auth: { production: true } }, clip.thingId, clock, noWait, {
      ...SINCE,
      uploads: "2026-01-01",
    }),
  );
  expect(await post(clip.id)).toMatchObject({
    state: "sent_back",
    why,
    shownAt: null,
    notices: [{ kind: "sent_back", why, gameId: "game" }],
  });
  expect(await db.aiFlag.count()).toBe(0);
});

it("holds only doubts, even on a first upload, and never asks twice", async () => {
  const first = await waiting(),
    bad = await waiting("[gore 95]"),
    unsure = await waiting("[gore 94]");
  for (const clip of [first, bad, unsure]) await one(clip.thingId);
  expect((await post(first.id)).state).toBe("shown");
  expect(await post(bad.id)).toMatchObject({ state: "sent_back", why: "violence" });
  expect(await post(unsure.id)).toMatchObject({ state: "waiting", notices: [] });
  expect(await one(unsure.thingId)).toBe(0);
  expect(await db.aiFlag.findMany()).toMatchObject([
    { kind: "fan_clip", thingId: unsure.thingId, personId: "creator", decidedAt: null },
  ]);
  expect(await files.head(unsure.key)).toBeNull();
});

it("never clears a clip with unheard sound or missing stills", async () => {
  const unheard = await waiting("A goal", "[sound unread]"),
    missing = await waiting();
  await files.delete(missing.folder + "004.jpg");
  await files.put(missing.folder + "016.jpg", bytes("extra"));
  await sweep();
  expect(await post(unheard.id)).toMatchObject({ state: "waiting", why: null });
  expect(await db.aiFlag.findFirstOrThrow()).toMatchObject({ kind: "fan_clip", thingId: unheard.thingId });
  expect(await post(missing.id)).toMatchObject({ state: "failed", clip: { failed: "ours" } });
  expect(asked).toHaveLength(1);
});

it("asks only when young is open, and omits the name from a maker below the minimum age", async () => {
  const clip = await waiting();
  await db.user.update({ where: { id: "creator" }, data: { adultOn: new Date("2028-01-01") } });
  await db.user.update({ where: { id: "maker" }, data: { adultOn: null } });
  expect(await inside(() => read(clip.row, files, clock, false))).toBe("unclean");
  await one(clip.thingId);
  expect(asked[0]!.around.game).toBe("");
  expect((await post(clip.id)).state).toBe("shown");
});

it("fails the eleventh fan clip independently of a maker's thirty", async () => {
  const clip = await waiting();
  for (let n = 0; n < 10; n++) expect(await inside(() => mayPayFor(clip.row, clock))).toBe(true);
  await one(clip.thingId);
  expect(await post(clip.id)).toMatchObject({
    state: "failed",
    clip: { failed: "ours" },
    notices: [{ kind: "failed", why: "ours", gameId: "game" }],
  });
  expect(asked).toHaveLength(0);
  for (let n = 0; n < 31; n++) expect(await inside(() => mayPayFor({ ...clip.row, kind: "clip" }, clock))).toBe(n < 30);
});

it.each([true, false])("expires a day without money with the switch off = %s", async off => {
  const clip = await waiting();
  await limit(0);
  await one(clip.thingId);
  expect(asked).toHaveLength(0);
  expect(await db.aiCall.count()).toBe(0);
  expect((await post(clip.id)).state).toBe("waiting");
  await db.staffSwitch.update({ where: { name: "ai_looks" }, data: { off } });
  clock.advance({ hours: 25 });
  await sweep();
  expect(await post(clip.id)).toMatchObject({
    state: "failed",
    shownAt: null,
    clip: { failed: "ours" },
    notices: [{ why: "ours" }],
  });
});

it("retries a broken request on the hour and never substitutes the free checker after a refused key", async () => {
  const clip = await waiting();
  during = async () => {
    throw new Error("interrupted");
  };
  await one(clip.thingId);
  expect((await post(clip.id)).state).toBe("waiting");
  during = noWait;
  clock.advance({ hours: 1 });
  await sweep();
  expect((await post(clip.id)).state).toBe("shown");
  const refused = await waiting("[checker key]");
  await one(refused.thingId);
  expect((await post(refused.id)).state).toBe("waiting");
  clock.advance({ hours: 25 });
  await sweep();
  expect((await post(refused.id)).state).toBe("failed");
});

it("cannot publish after another worker takes the expired lease", async () => {
  const clip = await waiting();
  let second: Row | null = null;
  during = async () => {
    clock.advance({ minutes: 3 });
    second = await claim(now(), { clips: true, fans: true, only: clip.thingId });
  };
  await one(clip.thingId);
  expect(second).toMatchObject({ tries: 2 });
  expect((await post(clip.id)).state).toBe("waiting");
  during = noWait;
  clock.advance({ hours: 1 });
  await sweep();
  expect((await post(clip.id)).state).toBe("shown");
  expect(asked).toHaveLength(2);
});

it("resumes a saved answer after the switch comes back, for this round alone", async () => {
  const clip = await waiting();
  const switchTo = (off: boolean) => db.staffSwitch.update({ where: { name: "ai_looks" }, data: { off } });
  during = () => switchTo(true);
  await one(clip.thingId);
  expect((await post(clip.id)).state).toBe("waiting");
  during = noWait;
  await switchTo(false);
  clock.advance({ hours: 1 });
  await sweep();
  expect((await post(clip.id)).state).toBe("shown");
  expect(asked).toHaveLength(1);
  const copy = await waiting();
  await one(copy.thingId);
  expect(asked).toHaveLength(2);
});

it.each([true, false])("closes a deleted clip and drops the stills, deleted before claim = %s", async early => {
  const clip = await waiting();
  const remove = () => db.creatorPost.update({ where: { id: clip.id }, data: { state: "deleted" } });
  if (early) await remove();
  else during = remove;
  await one(clip.thingId);
  expect((await db.aiLook.findFirstOrThrow()).state).toBe(early ? "skipped" : "done");
  expect(await files.list(clip.folder)).toEqual([]);
});

it("keeps the stills for a late warning for one hour after timeout", async () => {
  const clip = await waiting();
  clock.advance({ hours: 25 });
  await sweep();
  expect(await files.list(clip.folder)).toHaveLength(15);
  clock.advance({ hours: 1 });
  await sweep();
  expect(await files.list(clip.folder)).toEqual([]);
});

it("keeps a late warning for the owner even after the round timed out", async () => {
  const clip = await waiting("[child 50]");
  during = async () => {
    clock.advance({ hours: 25 });
    await closeOld(now());
  };
  await one(clip.thingId);
  expect(await post(clip.id)).toMatchObject({ state: "locked", shownAt: null, clip: { encodedAt: null } });
  expect(await db.childSafetyCase.findFirstOrThrow()).toMatchObject({
    kind: "fan_clip",
    subjectId: clip.thingId,
    key: clip.key,
    uploaderId: "creator",
  });
});

it("keeps every still for the owner when the creator deletes the file during the look", async () => {
  const clip = await waiting("[child 50]");
  during = async () => {
    await db.creatorPost.update({ where: { id: clip.id }, data: { state: "deleted" } });
    await files.delete(clip.key);
  };
  await one(clip.thingId);
  expect((await post(clip.id)).state).toBe("deleted");
  const found = await db.childSafetyCase.findFirstOrThrow();
  expect(found.subjectId).toBe(clip.thingId);
  const packed = await files.get(found.lockedKey);
  expect(unpackStills(await new Response(packed!.body).arrayBuffer())).toHaveLength(15);
});

it("a fine after a timeout cannot publish the new round", async () => {
  const clip = await waiting();
  during = async () => {
    clock.advance({ hours: 25 });
    await closeOld(now());
    const postId = clip.id,
      at = now();
    await db.fanClip.update({
      where: { postId },
      data: {
        uploads: 2,
        round: 2,
        cameAt: at,
        says: "Changed",
        encodedAt: null,
        sizes: [],
        width: null,
        height: null,
        durationMs: null,
        failed: null,
      },
    });
    await db.fanClipSent.create({ data: { postId, round: 2, at } });
    await db.creatorPost.update({ where: { id: postId }, data: { state: "making", sentAt: at } });
    await db.creatorPost.update({ where: { id: postId }, data: { state: "waiting" } });
  };
  await one(clip.thingId);
  expect(await post(clip.id)).toMatchObject({ state: "waiting", shownAt: null, clip: { round: 2 } });
});

it("refuses the job without its secret or gate before it reads the body", async () => {
  for (const [production, token] of [
    [true, "test"],
    [false, "wrong"],
  ] as const) {
    const request = new Request("http://ruken.internal/jobs/look-clip", {
      method: "POST",
      headers: { authorization: "Bearer " + token },
      body: "bad",
    });
    const answer = await POST({
      request,
      locals: { root: { auth: { production }, jobs: { secret: "test" } } },
    } as never);
    expect(answer.status).toBe(404);
    expect(request.bodyUsed).toBe(false);
  }
});
