import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { GAMES, MAKERS, seed } from "../../../scripts/seed-preview.ts";
import { purgeDueAccounts } from "../../../src/features/accounts/deletion.ts";
import { beginDeletion, cancelDeletion, finishDeletion } from "../../../src/features/accounts/repository.ts";
import { lookSoon, sweepLooks } from "../../../src/features/looks/looks.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { appendRecord, looksOn, setAiLimit, wantLook } from "../../../src/features/record/record.ts";
import { deletePost, editTalk, startTalk, talkRepository } from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, createOffLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { POST as postTalk } from "../../../src/routes/api/games/[slug]/talks/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { oldFiles } from "../../support/old-files.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

// What people post is looked at after they have their answer (AI moderation spec, sections 2, 5, 7, 8 and 13).
setDefaultTimeout(60_000);
const { id: gameId, slug } = GAMES[0],
  maker = MAKERS[0].id,
  writer = "look-writer",
  TALK = "looktalk",
  minute = 60_000,
  hour = 60 * minute;
const KINDS = ["review", "answer", "talk", "reply"] as const;
type Kind = (typeof KINDS)[number];
function faked(shut?: "money" | "key") {
  const made = createFakeLooker(shut);
  if (made.name === "off") throw new Error("The fake one looks");
  return made;
}
const fake = faked();
let database: TestDatabase, db: TestDatabase["prisma"], clock: TestClock, files: MemoryFileStore;
let asked: Look[],
  glanced: Look[],
  waits: number[],
  tasks: (() => Promise<void>)[],
  people = 0;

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
const now = () => new Date(clock.epochMs());
/** The fake, which keeps what it was sent. `meanwhile` happens while it looks. */
const watched = (meanwhile: () => Promise<unknown> = () => Promise.resolve(), from = fake): Looker => ({
  ...from,
  look: async look => {
    asked.push(look);
    await meanwhile();
    return from.look(look);
  },
  glance: look => {
    glanced.push(look);
    return from.glance(look);
  },
});
const rootWith = (looker: Looker, store = files) => ({
  looker,
  files: store,
  looks: { saidKey: new Uint8Array(32), postLockSince: null },
  runInBackground: (task: () => Promise<void>) => {
    tasks.push(task);
  },
});
const wait = (ms: number) => {
  waits.push(ms);
  return Promise.resolve();
};
const sweep = (looker = watched(), store = files) => inside(() => sweepLooks(rootWith(looker, store), clock, wait));
const turn = (name: string, off: boolean) => {
  const row = { off, why: "A test", byId: "owner", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
const limit = (limitMicros: number) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "owner", now: now() }));
const born = (adultOn: string | null, countryCode: string | null = "US", regionCode: string | null = "IL") => ({
  adultOn: adultOn && new Date(adultOn),
  countryCode,
  regionCode,
});
async function person(data = born("2000-01-01"), id = "look-person-" + ++people) {
  await db.user.create({ data: { id, name: "Somebody", email: id + "@example.test", ...data } });
  return id;
}
/** Posts by anyone, with its look written down as saving it does. Answers its id. A review and an answer each get a review of their own. */
async function post(
  words: string,
  {
    kind = "reply",
    by = writer,
    talkId = TALK,
    parentId = null,
  }: { kind?: Kind; by?: string; talkId?: string; parentId?: string | null } = {},
) {
  const dates = { madeAt: now(), changedAt: now() },
    review = async (userId: string, said: string | null) =>
      (await db.playerReview.create({ data: { gameId, userId, stars: 3, words: said, playedSeconds: 900, ...dates } }))
        .id;
  const id =
    kind === "review"
      ? await review(by, words)
      : kind === "answer"
        ? await review(await person(), null)
        : kind === "talk"
          ? (await db.talk.create({ data: { gameId, userId: by, title: words, ...dates } })).id
          : (await db.talkReply.create({ data: { talkId, parentId, userId: by, words, ...dates } })).id;
  if (kind === "answer") await db.reviewAnswer.create({ data: { reviewId: id, userId: by, words, ...dates } });
  await db.$transaction(tx => wantLook(tx, fake, { kind, thingId: id, personId: by, at: now() }));
  return id;
}
/** Writes down a look at a reply again, as saving it with the same words does. */
const wantAgain = async (thingId: string) =>
  db.$transaction(tx => wantLook(tx, fake, { kind: "reply", thingId, personId: writer, at: now() }));
const row = (thingId: string) => db.aiLook.findFirstOrThrow({ where: { thingId } });
const flags = () => db.aiFlag.findMany({ orderBy: { at: "asc" } });
const calls = async () =>
  (await db.aiCall.findMany({ orderBy: [{ at: "asc" }, { id: "asc" }] })).map(({ purpose, answer }) => [
    purpose,
    answer,
  ]);
const cases = (subjectId: string) => db.childSafetyCase.findMany({ where: { subjectId } });
/** What the Owner's "not harm" does to a case, and then to a reply. */
async function saidFine(id: string) {
  await db.childSafetyCase.updateMany({ where: { subjectId: id }, data: { notHarmAt: now(), notHarmById: "owner" } });
  await db.talkReply.update({ where: { id }, data: { hiddenAt: null, hiddenReason: null } });
}
const nameGame = (name: string) => db.game.update({ where: { id: gameId }, data: { name } });
const textAt = async ({ lockedKey }: { lockedKey: string }) => new Response((await files.get(lockedKey))!.body).text();
const hiddenOf = (kind: Kind, id: string) => {
  const select = { hiddenAt: true, hiddenById: true };
  return kind === "review"
    ? db.playerReview.findUnique({ where: { id }, select })
    : kind === "answer"
      ? db.reviewAnswer.findUnique({ where: { reviewId: id }, select })
      : kind === "talk"
        ? db.talk.findUnique({ where: { id }, select })
        : db.talkReply.findUnique({ where: { id }, select });
};
const leaveUp = (kind: Kind, subjectId: string, action = "report.post.leave_up") =>
  db.$transaction(tx =>
    appendRecord(tx, {
      actor: "person",
      actorId: "rae",
      job: "checker",
      doneAlone: false,
      at: now(),
      action,
      room: "reports",
      subjectKind: kind,
      subjectId,
    }),
  );
const BAD = "[scam 99] Win free coins today";
/** What our AI hid by itself and nobody has decided, and how many people it told. */
const hid = async () => [
  (await db.heldPost.findMany({ where: { decidedAt: null } })).map(({ postId }) => postId),
  await db.moderationNotice.count(),
];

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await oldFiles(db);
  await person(undefined, writer);
  const at = new Date("2026-12-20T12:00:00Z");
  await db.talk.create({
    data: {
      id: TALK,
      gameId,
      userId: maker,
      title: "Tips for the last jump",
      body: "What works for you?",
      madeAt: at,
      changedAt: at,
    },
  });
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock("2026-12-23T18:00:00Z");
  files = new MemoryFileStore();
  [asked, glanced, waits, tasks] = [[], [], [], []];
  for (const table of [
    db.aiLook,
    db.aiFlag,
    db.aiHold,
    db.aiBudget,
    db.rateLimit,
    db.staffSwitch,
    db.moderationNotice,
    db.heldPost,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  for (const name of ["StaffRecord", "AiCall"])
    await db.$executeRawUnsafe(`ALTER TABLE "${name}" DISABLE TRIGGER USER`);
  await db.$executeRaw`TRUNCATE "StaffRecord", "AiCall" CASCADE`;
  for (const name of ["StaffRecord", "AiCall"]) await db.$executeRawUnsafe(`ALTER TABLE "${name}" ENABLE TRIGGER USER`);
  await turn("ai_looks", false);
  await limit(25_000_000);
});

describe("the switches", () => {
  it("start off, and the others need the first", async () => {
    await db.staffSwitch.deleteMany();
    const off = { looks: false, messages: false, hide: false, care: false, rests: false };
    expect(await inside(() => looksOn(fake))).toEqual(off);
    for (const name of ["ai_look_messages", "ai_look_hide", "ai_look_care"]) await turn(name, false);
    expect(await inside(() => looksOn(fake))).toEqual(off);
    await turn("ai_looks", false);
    expect(await inside(() => looksOn(fake))).toEqual({
      looks: true,
      messages: true,
      hide: true,
      care: true,
      rests: false,
    });
  });

  const start = (looker: Looker) =>
    inside(() =>
      startTalk(talkRepository(clock, undefined, looker), { userId: maker, ageBand: "adult" }, key(), slug, {
        title: "Hi",
        body: null,
      }),
    );
  it("count as off with a real checker while they wait for something, whatever their rows say", async () => {
    const real = { ...watched(), name: "vendor" } as Looker;
    for (const name of ["ai_looks", "ai_look_messages", "ai_look_hide", "ai_look_care"]) await turn(name, false);
    expect(await inside(() => looksOn(real))).toEqual({
      looks: false,
      messages: false,
      hide: false,
      care: false,
      rests: false,
    });
    expect([await start(real), await db.aiLook.count()]).toMatchObject([{ result: {} }, 0]);
    const left = await post("Hello");
    expect([await sweep(real), (await row(left)).state, asked, glanced]).toEqual([0, "waiting", [], []]);
  });

  it("write no row and ask nothing while the looks were never on, are off, or have no checker", async () => {
    await db.staffSwitch.deleteMany();
    expect(await start(fake)).toHaveProperty("result");
    await turn("ai_looks", true);
    expect(await start(fake)).toHaveProperty("result");
    await turn("ai_looks", false);
    expect(await start(createOffLooker())).toHaveProperty("result");
    lookSoon(rootWith(createOffLooker()), maker, clock, wait);
    await inside(tasks.pop()!);
    expect([
      await db.aiLook.count(),
      await sweep(),
      await sweep(createOffLooker()),
      asked.length + glanced.length,
      await db.aiCall.count(),
    ]).toEqual([0, 0, 0, 0, 0]);
  });
});

it("answers the person first, with one more row saved, and then looks", async () => {
  const url = new URL("https://example.test"),
    headers = { origin: url.origin, "Idempotency-Key": key(), "content-type": "application/json" };
  const request = new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ title: "A new route", body: "Go left at the moon" }),
  });
  const locals = { viewer: { userId: maker, ageBand: "adult" }, root: rootWith(watched()) };
  const response = await inside(async () => postTalk({ request, url, locals, params: { slug } } as never));
  const { id } = (await response.json()) as { id: string };
  expect([await db.aiLook.count(), asked.length, tasks.length]).toEqual([1, 0, 1]);
  expect(await row(id)).toMatchObject({ kind: "talk", personId: maker, state: "waiting", round: 1 });
  await inside(tasks[0]!);
  expect(asked).toMatchObject([{ wrote: "A new route\nGo left at the moon", around: { game: GAMES[0].name } }]);
  expect(JSON.stringify(asked)).not.toContain(maker);
  expect(await row(id)).toMatchObject({ state: "done", leaseUntil: null, scores: { got: "answers" } });
  expect([await calls(), await flags()]).toEqual([[["look", "fine"]], []]);
});

describe("a Worker that stops", () => {
  it("before the look leaves it to anyone's next post, or to the hourly job", async () => {
    const left = await post("Nobody saw this one"),
      other = await person();
    clock.advance(4 * minute);
    const next = async () => {
      lookSoon(rootWith(watched()), other, clock, wait);
      await inside(tasks.pop()!);
      return (await row(left)).state;
    };
    expect(await next()).toBe("waiting");
    clock.advance(2 * minute);
    expect(await next()).toBe("done");
    const later = await post("Nor this one");
    expect([await sweep(), (await row(later)).state]).toEqual([1, "done"]);
  });

  it("during the call leaves the row and the money set aside, and says nothing of the words", async () => {
    const seen = spyOn(sentry, "captureException").mockImplementation(() => ""),
      id = await post("A secret marker");
    try {
      await sweep(watched(() => Promise.reject(new Error("A secret marker"))));
      expect([(await row(id)).state, await db.aiHold.count(), await db.aiCall.count()]).toEqual(["waiting", 1, 0]);
      expect(seen.mock.calls.map(([problem]) => String(problem))).toEqual(["Error: A look at a reply isn't finished"]);
      // Another run can't have it before its two minutes are over.
      expect(await sweep()).toBe(0);
      clock.advance(2 * minute);
      expect([await sweep(), (await row(id)).state]).toEqual([1, "done"]);
    } finally {
      seen.mockRestore();
    }
  });

  it.each<[string, (put: MemoryFileStore["put"]) => MemoryFileStore["put"]]>([
    ["is down", () => () => Promise.reject(new Error("The store is down"))],
    ["keeps a bad copy", put => (to, bytes) => put(to, bytes.slice(1))],
  ])(
    "after the answer asks nothing twice, hides the post also when the store %s, and never loses what was written",
    async (_, breaks) => {
      const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
        put = files.put.bind(files),
        found = now();
      const id = await post("[child 80] Meet me"),
        gone = await post("[child 80] Meet me too");
      files.put = breaks(put);
      try {
        await sweep();
        expect([(await row(id)).state, (await hiddenOf("reply", id))?.hiddenAt, await cases(id)]).toEqual([
          "waiting",
          found,
          [],
        ]);
        files.put = put;
        await db.talkReply.delete({ where: { id: gone } });
        clock.advance(3 * minute);
        await sweep();
        expect([
          asked.length,
          (await row(id)).state,
          (await row(gone)).state,
          (await hiddenOf("reply", id))?.hiddenAt,
        ]).toEqual([2, "done", "done", found]);
        // The second try used the same place, and the post that went away meanwhile has its case and its copy too.
        const [locked, ...more] = await cases(id),
          [deleted, ...others] = await cases(gone);
        expect([more, others, files.keys().sort()]).toEqual([[], [], [locked!.lockedKey, deleted!.lockedKey].sort()]);
        expect([await textAt(locked!), locked!.wasUp, await textAt(deleted!), deleted!.wasUp]).toEqual([
          "[child 80] Meet me",
          true,
          "[child 80] Meet me too",
          true,
        ]);
        // "Not harm" knows its own hide by that time.
        expect([locked!.lockedAt, deleted!.lockedAt]).toEqual([found, found]);
      } finally {
        quiet.mockRestore();
      }
    },
  );

  it("each time is left alone for longer", async () => {
    const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
      broken = watched(() => Promise.reject(new Error("Down"))),
      tried: number[] = [];
    await post("Hello");
    try {
      for (let n = 0; n <= 30; n++, clock.advance(minute)) if (await sweep(broken)) tried.push(n);
    } finally {
      quiet.mockRestore();
    }
    expect(tried).toEqual([0, 2, 6, 14, 30]);
  });
});

describe("while the AI looks", () => {
  const pixel = { userId: maker, ageBand: "adult" as const },
    repo = () => talkRepository(clock, undefined, fake);
  it("an edit wins: the old answer is counted and thrown away, and the new words get their own look", async () => {
    const id = await post("[scam 97] Win free coins today", { kind: "talk", by: maker });
    await sweep(
      watched(async () => {
        if (asked.length === 1)
          await editTalk(repo(), pixel, key(), id, { title: "[attack 70] Something else", body: null });
      }),
    );
    expect(asked.map(({ wrote }) => wrote)).toEqual(["[scam 97] Win free coins today", "[attack 70] Something else"]);
    expect(await flags()).toMatchObject([
      { thingId: id, reason: "hateful", wouldHide: false, hid: false, decidedAt: null },
    ]);
    expect(await row(id)).toMatchObject({ state: "done", round: 2 });
    expect(await calls()).toHaveLength(2);
    // A card about words that are gone closes with the next edit.
    await inside(() => editTalk(repo(), pixel, key(), id, { title: "All good now", body: null }));
    expect(await flags()).toMatchObject([{ decision: "changed", decidedById: null }]);
  });

  it("a deletion wins, and possible harm to a child still goes to the Owner", async () => {
    const card = await post("[scam 97] Win free coins today", { kind: "talk", by: maker }),
      id = await post("[child 90] Meet me", { kind: "talk", by: maker });
    await sweep(
      watched(() => deletePost(repo(), pixel, key(), { talkId: asked.at(-1)!.wrote.startsWith("[scam") ? card : id })),
    );
    expect([await row(card), await row(id), await flags(), await db.moderationNotice.count()]).toMatchObject([
      { state: "done" },
      { state: "done" },
      [],
      0,
    ]);
    const [locked, ...more] = await cases(id);
    expect([await cases(card), more, locked, files.keys()]).toMatchObject([
      [],
      [],
      { wasUp: false, lockedById: "ai", facts: { post: { address: `/g/${slug}/talks/${id}` } } },
      [locked!.lockedKey],
    ]);
    expect(await textAt(locked!)).toBe("[child 90] Meet me");
  });

  it("a slow store leaves nothing up and holds nobody up: the post is hidden first, and an edit meanwhile has its answer at once", async () => {
    const id = await post("[child 90] Meet me", { kind: "talk", by: maker }),
      put = files.put.bind(files),
      found = now(),
      meanwhile: unknown[] = [];
    files.put = async (to, bytes) => {
      clock.advance(1_000);
      meanwhile.push(
        (await hiddenOf("talk", id))?.hiddenAt,
        await editTalk(repo(), pixel, key(), id, { title: "All good now", body: null }),
      );
      await put(to, bytes);
    };
    await sweep();
    const [locked, ...more] = await cases(id);
    expect([
      meanwhile,
      asked.length,
      (await hiddenOf("talk", id))?.hiddenAt,
      more,
      files.keys(),
      (await row(id)).state,
    ]).toEqual([[found, 404], 1, found, [], [locked!.lockedKey], "done"]);
    expect([locked!.wasUp, locked!.lockedAt, await textAt(locked!), await db.moderationNotice.count()]).toEqual([
      true,
      found,
      "[child 90] Meet me",
      1,
    ]);
  });

  it("a person who leaves a post up wins", async () => {
    const id = await post("[scam 97] Win free coins today");
    await sweep(watched(() => leaveUp("reply", id)));
    clock.advance(3 * minute);
    await sweep();
    expect([asked.length, await flags(), (await hiddenOf("reply", id))?.hiddenAt, (await row(id)).state]).toEqual([
      1,
      [],
      null,
      "done",
    ]);
  });

  it("the switch going off holds back a card, however long, and never possible harm to a child", async () => {
    const harm = await post("[child 90] Meet me", { by: await person() }),
      off = watched(() => turn("ai_looks", true));
    await sweep(off);
    expect([(await hiddenOf("reply", harm))?.hiddenAt, (await row(harm)).state]).toEqual([now(), "done"]);
    expect(files.keys()).toEqual((await cases(harm)).map(({ lockedKey }) => lockedKey));
    await turn("ai_looks", false);
    const listed = await post("[scam 97] Win free coins today");
    await sweep(off);
    for (const wait of [0, 30 * hour]) {
      clock.advance(wait);
      expect([await sweep(), await flags(), (await row(listed)).state]).toEqual([0, [], "waiting"]);
    }
    await turn("ai_looks", false);
    await sweep();
    expect([asked.length, (await flags()).map(({ thingId }) => thingId)]).toEqual([2, [listed]]);
  });

  /**
   * Runs `then` after a look found possible harm to a child in this post, while the store was down and the switch went off. The post is
   * hidden by then. Or it is a talk that is still `up`, because the run stopped even before that. `raised` is what we were told of it all.
   */
  async function withHarmHeld(
    id: string,
    then: (mend: () => Promise<void>, raised: () => string[]) => Promise<void>,
    up = false,
  ) {
    const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
      put = files.put.bind(files),
      found = now();
    const canHide = () => db.$executeRaw`ALTER TABLE "Talk" DROP CONSTRAINT IF EXISTS "nothing_hides"`;
    files.put = () => Promise.reject(new Error("The store is down"));
    if (up)
      await db.$executeRaw`ALTER TABLE "Talk" ADD CONSTRAINT "nothing_hides" CHECK ("hiddenAt" IS NULL) NOT VALID`;
    try {
      await sweep(watched(() => turn("ai_looks", true)));
      const { kind, state } = await row(id);
      expect([state, await cases(id), (await hiddenOf(kind as Kind, id))?.hiddenAt]).toEqual([
        "waiting",
        [],
        up ? null : found,
      ]);
      await then(
        async () => {
          files.put = put;
          await canHide();
        },
        () => quiet.mock.calls.map(([problem]) => String(problem)),
      );
    } finally {
      await canHide();
      quiet.mockRestore();
    }
  }

  it("possible harm to a child that we know of is tried each hour and never lost, whatever changes around the words", async () => {
    const id = await post("[child 90] Meet me"),
      found = now(),
      { name } = await db.game.findUniqueOrThrow({ where: { id: gameId } }),
      tried: number[] = [];
    try {
      await withHarmHeld(id, async mend => {
        await nameGame("Another name");
        for (let n = 1; n <= 8; n++) {
          clock.advance(hour);
          if (await sweep()) tried.push(n);
        }
        clock.advance(31 * 24 * hour);
        await mend();
        // Even with the key taken away.
        expect(await sweep(createOffLooker())).toBe(1);
      });
    } finally {
      await nameGame(name);
    }
    expect([tried, asked.length, glanced.length]).toEqual([[1, 2, 3, 4, 5, 6, 7, 8], 1, 0]);
    // It was hidden the first time, once, and its case says so.
    expect([
      (await hiddenOf("reply", id))?.hiddenAt,
      (await cases(id)).map(({ lockedAt }) => lockedAt),
      await db.moderationNotice.count(),
      await flags(),
    ]).toEqual([found, [found], 1, []]);
    expect(await row(id)).toMatchObject({ state: "done", scores: { got: "answers" } });
    expect((await row(id)).scores).not.toHaveProperty("harm");
  });

  it("possible harm to a child still goes to the Owner when somebody else on staff leaves the post up, while it looks or while it waits", async () => {
    const id = await post("[child 90] Meet me");
    await sweep(watched(() => leaveUp("reply", id)));
    expect([(await hiddenOf("reply", id))?.hiddenAt, (await cases(id)).length]).toEqual([now(), 1]);
    const held = await post("[child 90] Meet me on Sunday", { by: await person() }),
      found = now();
    await withHarmHeld(held, async mend => {
      await leaveUp("reply", held);
      await mend();
      clock.advance(hour);
      await sweep();
    });
    expect([(await hiddenOf("reply", held))?.hiddenAt, (await cases(held)).length, await flags()]).toEqual([
      found,
      1,
      [],
    ]);
  });

  it.each([
    ["on", false],
    ["off", true],
  ] as const)(
    "possible harm to a child isn't let go when its writer saves the same words again, with the looks %s",
    async (_, off) => {
      const same = { title: "[child 90] Meet me", body: null },
        id = await post(same.title, { kind: "talk", by: maker }),
        again = () => editTalk(repo(), pixel, key(), id, same);
      await withHarmHeld(
        id,
        async mend => {
          await turn("ai_looks", off);
          clock.advance(hour);
          expect(await inside(again)).toEqual({ result: { changed: true } });
          await mend();
          for (let n = 0; n < 2; n++, clock.advance(hour)) await sweep();
        },
        true,
      );
      const [locked, ...more] = await cases(id);
      expect([asked.length, (await hiddenOf("talk", id))?.hiddenAt, more, files.keys()]).toEqual([
        1,
        locked!.lockedAt,
        [],
        [locked!.lockedKey],
      ]);
      expect(await row(id)).toMatchObject({ state: "done" });
    },
  );

  it("possible harm to a child in words that were changed while the looks are off still goes to the Owner, and hides nothing", async () => {
    const id = await post("[child 90] Meet me", { kind: "talk", by: maker });
    await withHarmHeld(
      id,
      async mend => {
        await mend();
        clock.advance(hour);
        await inside(() => editTalk(repo(), pixel, key(), id, { title: "All good now", body: null }));
        expect([await sweep(), await sweep(), (await hiddenOf("talk", id))?.hiddenAt]).toEqual([1, 0, null]);
        const [locked, ...more] = await cases(id);
        expect([more, files.keys(), locked!.wasUp, await textAt(locked!)]).toEqual([
          [],
          [locked!.lockedKey],
          false,
          "[child 90] Meet me",
        ]);
        expect(await row(id)).toMatchObject({ state: "waiting", said: null, scores: null });
      },
      true,
    );
    // The new words get their own look once the looks are on again.
    await turn("ai_looks", false);
    await sweep();
    expect([asked.at(-1)?.wrote, (await row(id)).state]).toEqual(["All good now", "done"]);
  });

  type Changes = (id: string) => Promise<unknown>;
  const reports: Changes = subjectId =>
    db.childSafetyCase.updateMany({
      where: { subjectId },
      data: { reportedAt: now(), reportedById: "owner", reportNumber: "123456789" },
    });
  /** Runs what goes on after that person saved something. */
  const soon = async (looker = watched()) => {
    lookSoon(rootWith(looker), maker, clock, wait);
    await inside(tasks.pop()!);
  };
  it.each<[string, Changes, () => Promise<unknown>]>([
    ["by the hourly job", async () => {}, () => sweep()],
    ["after the save", async () => {}, () => soon()],
    ["while the looks are off", () => turn("ai_looks", true), () => soon()],
    ["with no checker", async () => {}, () => soon(createOffLooker())],
    ["with the free checker alone", () => limit(0), () => soon()],
    ["after the case was reported", reports, () => soon()],
  ])(
    "words that the Owner has a case about are hidden when they come back after an edit, with nobody asked, %s",
    async (_, change, run) => {
      const words = "[child 90] Meet me",
        id = await post(words, { kind: "talk", by: maker }),
        title = (said: string) => editTalk(repo(), pixel, key(), id, { title: said, body: null });
      await sweep(
        watched(async () => {
          if (asked.length === 1) {
            clock.advance(1_000);
            await title("All good now");
          }
        }),
      );
      expect([
        asked.length,
        (await hiddenOf("talk", id))?.hiddenAt,
        (await cases(id)).map(({ wasUp }) => wasUp),
      ]).toEqual([2, null, [false]]);
      await change(id);
      // What it says now is nothing the Owner has.
      await run();
      expect([(await hiddenOf("talk", id))?.hiddenAt, (await cases(id)).length]).toEqual([null, 1]);
      clock.advance(minute);
      await inside(() => title(words));
      await run();
      const [first, second, ...more] = (await cases(id)).sort((a, b) => +a.lockedAt - +b.lockedAt);
      expect([(await hiddenOf("talk", id))?.hiddenAt, more, asked.length, glanced.length]).toEqual([now(), [], 2, 0]);
      // Each version has its own case, and the newer one holds the post.
      expect([second!.wasUp, second!.lockedAt, second!.aiCallId, await textAt(second!), files.keys().sort()]).toEqual([
        true,
        now(),
        null,
        words,
        [first!.lockedKey, second!.lockedKey].sort(),
      ]);
    },
  );

  it("a purge waits until the Owner has what could be harm to a child, and then goes on", async () => {
    const by = await person(),
      id = await post("[child 90] Meet me", { by }),
      found = now();
    await withHarmHeld(id, async mend => {
      await beginDeletion(db, by, null, clock.epochMs() - 1, now());
      const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: by } }),
        purge = () => finishDeletion(db, request.id, by, now(), "test", [], leavers(false, clock, db).closeMoney);
      expect([
        await purge(),
        await hiddenOf("reply", id),
        (await db.user.findUniqueOrThrow({ where: { id: by } })).status,
      ]).toEqual(["waits", { hiddenAt: found, hiddenById: null }, "pending_deletion"]);
      await mend();
      clock.advance(hour);
      await sweep();
      expect([await purge(), await hiddenOf("reply", id), await db.aiLook.count({ where: { personId: by } })]).toEqual([
        true,
        null,
        0,
      ]);
    });
    const [locked, ...more] = await cases(id);
    expect([more, locked, await textAt(locked!)]).toMatchObject([
      [],
      { uploaderId: by, wasUp: true, facts: { name: "Somebody" } },
      "[child 90] Meet me",
    ]);
  });

  it("a purge that waits for that over a day is raised at each run, with nothing about whose it is", async () => {
    const by = await person(),
      id = await post("[child 90] Meet me", { by });
    await withHarmHeld(id, async (mend, raised) => {
      const day = 24 * hour;
      await beginDeletion(db, by, null, clock.epochMs(), new Date(clock.epochMs() + 14 * day));
      const purge = () =>
          purgeDueAccounts({ prisma: db, clock, files, secret: "test", money: leavers(false, clock, db) }),
        before = raised().length,
        news = () => raised().slice(before);
      const line =
        "Error: An account can't be deleted: something that could harm a child has had no case for over a day";
      clock.advance(15 * day);
      expect([await purge(), news()]).toEqual([0, []]);
      clock.advance(1);
      expect([await purge(), news(), await purge(), news()]).toEqual([0, [line], 0, [line, line]]);
      await mend();
      await sweep();
      expect([await purge(), news().length, (await cases(id)).length]).toEqual([1, 2, 1]);
    });
  });

  it.each<[string, (id: string) => Promise<unknown>, number]>([
    ["its writer changes it", id => editTalk(repo(), pixel, key(), id, { title: "All good now", body: null }), 0],
    ["its writer deletes it", id => deletePost(repo(), pixel, key(), { talkId: id }), 0],
    ["a person leaves it up", id => leaveUp("talk", id), 0],
    ["a second look puts it back", id => leaveUp("talk", id, "appeal.change"), 0],
    [
      "a person takes it down",
      id => db.talk.update({ where: { id }, data: { hiddenAt: now(), hiddenById: writer, hiddenReason: "other" } }),
      0,
    ],
    ["hiding is turned off", () => turn("ai_look_hide", true), 1],
  ])("our AI hides nothing by itself when %s", async (_, change, cards) => {
    await turn("ai_look_hide", false);
    const id = await post(BAD, { kind: "talk", by: maker });
    await sweep(
      watched(async () => {
        if (asked.length === 1) await change(id);
      }),
    );
    expect([await hid(), await flags()]).toMatchObject([
      [[], 0],
      Array(cards).fill({ thingId: id, wouldHide: true, hid: false }),
    ]);
    expect(await db.talk.count({ where: { id, hiddenAt: { not: null }, hiddenById: null } })).toBe(0);
  });

  it("only lists a post whose writer asks to delete their account", async () => {
    await turn("ai_look_hide", false);
    const by = await person(),
      id = await post(BAD, { by });
    await sweep(
      watched(() => beginDeletion(db, by, null, clock.epochMs(), new Date(clock.epochMs() + 14 * 24 * hour))),
    );
    expect([await hid(), (await hiddenOf("reply", id))?.hiddenAt, await flags()]).toMatchObject([
      [[], 0],
      null,
      [{ thingId: id, wouldHide: true, hid: false }],
    ]);
  });

  it("two runs at once look once", async () => {
    await post("[scam 97] Win free coins today");
    const slow = watched(() => Bun.sleep(100));
    expect((await Promise.all([sweep(slow), sweep(slow), sweep(slow)])).sort()).toEqual([0, 0, 1]);
    expect([asked.length, (await flags()).length]).toEqual([1, 1]);
  });
});

describe("while our AI may hide what is clearly bad", () => {
  beforeEach(async () => {
    await turn("ai_look_hide", false);
  });

  it.each<[string, string]>([
    ["isn't sure enough", "[scam 94] Win free coins today"],
    ["has fewer than four words", "[scam 99] Coins"],
    ["is about what happens in a game", "[scam 99] [game 50] Win free coins today"],
    ["may be about its writer or somebody else's words", "[attack 99] [own_words 50] They called me that today"],
    ["may be in another language", "[scam 99] [language 50] Monedas gratis hoy para todos"],
    ["got no clear answer about one of those", "[scam 99] [game unread] Win free coins today"],
    ["got no answer we could read", "[checker unread] Win free coins today"],
  ])("only lists a post that %s", async (_, words) => {
    const id = await post(words);
    await sweep();
    expect([await hid(), (await hiddenOf("reply", id))?.hiddenAt, await flags()]).toMatchObject([
      [[], 0],
      null,
      [{ thingId: id, wouldHide: false, hid: false }],
    ]);
  });

  it("only lists what the free checker finds", async () => {
    await limit(0);
    const id = await post("[sexual 99] Something rude for everybody here");
    await sweep();
    expect([asked.length, glanced.length, await hid(), await flags()]).toMatchObject([
      0,
      1,
      [[], 0],
      [{ thingId: id, reason: "not_for_kids", wouldHide: false, hid: false }],
    ]);
  });

  it("hides the same words from somebody else with nobody asked again", async () => {
    const first = await post(BAD);
    await sweep();
    const second = await post(BAD, { by: await person() });
    await sweep();
    const [ids, told] = await hid();
    expect([asked.length, new Set(ids as string[]), told]).toEqual([1, new Set([first, second]), 2]);
    expect(new Set((await db.heldPost.findMany()).map(({ aiCallId }) => aiCallId)).size).toBe(1);
  });

  it.each(["report.post.leave_up", "held.put_back", "appeal.change"])(
    "only lists a post that a person once let stay (%s), whatever it says by now",
    async action => {
      const id = await post(BAD);
      await leaveUp("reply", id, action);
      // Saved as it was, nobody is asked about it at all.
      await wantAgain(id);
      await sweep();
      expect([asked.length, await flags()]).toEqual([0, []]);
      for (const words of [BAD, "[attack 99] Something else that is bad"]) {
        clock.advance(minute);
        await db.talkReply.update({ where: { id }, data: { words, changedAt: now() } });
        await wantAgain(id);
        await sweep();
      }
      expect([await hid(), (await hiddenOf("reply", id))?.hiddenAt, await flags()]).toMatchObject([
        [[], 0],
        null,
        [
          { reason: "scam", wouldHide: true, hid: false, decision: "changed" },
          { reason: "hateful", wouldHide: true, hid: false, decision: null },
        ],
      ]);
    },
  );

  it("makes a card that is open already the one about the hidden post", async () => {
    const id = await post(BAD);
    await db.aiFlag.create({
      data: {
        kind: "reply",
        thingId: id,
        personId: writer,
        reason: "hateful",
        wouldHide: false,
        at: new Date(clock.epochMs() - hour),
      },
    });
    await sweep();
    expect([await hid(), await flags()]).toMatchObject([
      [[id], 1],
      [{ reason: "scam", wouldHide: true, hid: true, at: now(), decidedAt: null }],
    ]);
    expect(await flags()).toHaveLength(1);
  });
});

it("looks at the same words once in 30 days, and leaves words alone that staff left up", async () => {
  const words = "[scam 70] Free coins at my page";
  await post(words);
  await sweep();
  await post(words);
  await sweep();
  expect([asked.length, (await flags()).length, await db.aiCall.count()]).toEqual([1, 2, 1]);
  await db.aiFlag.updateMany({ data: { decision: "left_up", decidedAt: now(), decidedById: "rae" } });
  const third = await post(words);
  await sweep();
  expect([asked.length, (await flags()).length, (await row(third)).state]).toEqual([1, 2, "done"]);
  const plain = await post("A plain hello"),
    again = async (days: number) => {
      clock.advance(days * 24 * hour);
      await wantAgain(plain);
      await sweep();
      return asked.length;
    };
  // Saving the words again on day 20 doesn't make day 20 the first one.
  expect([await again(0), await again(20), await again(11)]).toEqual([2, 2, 3]);
});

it("never locks words again on a post where the Owner said they aren't harm, and asks anew about them anywhere else", async () => {
  const words = "[child 60] Meet me at the third jump",
    id = await post(words);
  await sweep();
  await saidFine(id);
  await wantAgain(id);
  await sweep();
  expect([
    asked.length,
    (await hiddenOf("reply", id))?.hiddenAt,
    (await cases(id)).length,
    (await row(id)).state,
  ]).toEqual([1, null, 1, "done"]);
  const other = await post(words, { by: await person() });
  await sweep();
  expect([asked.length, (await hiddenOf("reply", other))?.hiddenAt, (await cases(other)).length]).toEqual([
    2,
    now(),
    1,
  ]);
  // Nor when something around them changes, such as the game's name.
  const { name } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  await nameGame("Another name");
  try {
    clock.advance(minute);
    await wantAgain(id);
    await sweep();
  } finally {
    await nameGame(name);
  }
  expect([
    asked.length,
    (await hiddenOf("reply", id))?.hiddenAt,
    (await cases(id)).length,
    (await row(id)).state,
  ]).toEqual([3, null, 1, "done"]);
  // Nor when its writer says something else in between.
  for (const said of ["Meet me nowhere", words]) {
    clock.advance(minute);
    await db.talkReply.update({ where: { id }, data: { words: said, changedAt: now() } });
    await wantAgain(id);
    await sweep();
  }
  // The words are known again from the other post by then, and that answer doesn't say harm here either.
  expect([
    asked.length,
    (await hiddenOf("reply", id))?.hiddenAt,
    (await cases(id)).length,
    (await row(id)).state,
  ]).toEqual([4, null, 1, "done"]);
});

it("tells staff about the rest of what our AI says of words that aren't harm to a child, and asks it again when no answer is left", async () => {
  const words = "[child 60] [scam 97] Free coins at the third jump",
    id = await post(words),
    { name } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  await sweep();
  await saidFine(id);
  /** What saving the post again after this comes to: how often our AI was asked by now, and what staff have a card for. */
  const saved = async (change: () => unknown = () => {}) => {
    clock.advance(minute);
    await change();
    await wantAgain(id);
    await sweep();
    return [
      asked.length,
      (await db.aiFlag.findMany({ where: { thingId: id, decidedAt: null } })).map(({ reason }) => reason),
    ];
  };
  const says = (said: string) => () => db.talkReply.update({ where: { id }, data: { words: said, changedAt: now() } });
  expect(await saved()).toEqual([1, ["scam"]]);
  try {
    expect(await saved(() => nameGame("Another name"))).toEqual([2, ["scam"]]);
  } finally {
    await nameGame(name);
  }
  expect([await saved(says("Meet me nowhere")), await saved(says(words))]).toEqual([
    [3, []],
    [4, ["scam"]],
  ]);
  expect(await saved(() => clock.advance(31 * 24 * hour))).toEqual([5, ["scam"]]);
  expect([(await hiddenOf("reply", id))?.hiddenAt, (await cases(id)).length, (await row(id)).state]).toEqual([
    null,
    1,
    "done",
  ]);
});

it("gives one person 200 paid looks a day and the free checker for the rest, at once, and staff one card", async () => {
  // They had 197 of them.
  await db.rateLimit.create({
    data: {
      id: "looks-of-today",
      key: "api:look:2026-12-23:" + writer,
      count: 197,
      lastRequest: BigInt(clock.epochMs()),
    },
  });
  for (let n = 0; n < 5; n++) await post("Post number " + n);
  clock.advance(1);
  const last = await post("[child 90] Meet me");
  await sweep();
  const card = { kind: "person", thingId: writer, personId: writer, reason: "flood", wouldHide: false, aiCallId: null };
  expect([
    asked.length,
    glanced.length,
    await flags(),
    await db.aiLook.count({ where: { state: "waiting" } }),
  ]).toMatchObject([3, 3, [card], 0]);
  expect([(await hiddenOf("reply", last))?.hiddenAt, (await cases(last)).length]).toEqual([now(), 1]);
  // Deciding on it brings no second one the same day.
  await db.aiFlag.updateMany({ data: { decision: "left_up", decidedAt: now() } });
  await post("One more");
  await post("Hello from somebody else", { by: await person() });
  await sweep();
  expect([asked.length, glanced.length, (await flags()).length]).toEqual([4, 4, 1]);
  clock.set("2026-12-24T06:00:00Z");
  await post("A new day");
  await sweep();
  expect([asked.length, glanced.length]).toEqual([5, 4]);
});

it("looks at a post skipped because its writer was leaving, once they stay", async () => {
  const by = await person(),
    id = await post("[scam 97] Win free coins today", { by });
  await beginDeletion(db, by, null, clock.epochMs(), new Date(clock.epochMs() + 14 * 24 * hour));
  await sweep();
  expect([asked.length, (await row(id)).state]).toEqual([0, "skipped"]);
  clock.advance(3 * 24 * hour);
  expect(await cancelDeletion(db, by, now())).toBe(true);
  await sweep();
  expect([asked.length, (await flags()).length, (await row(id)).state]).toEqual([1, 1, "done"]);
});

describe("whose words are sent", () => {
  // It is 2026-12-23, so these are 12, 13 and 14 and a half.
  const twelve = "2032-06-23",
    thirteen = "2031-06-23",
    fourteen = "2030-06-23";
  it.each<[string, Parameters<typeof born>, boolean]>([
    ["12 in Illinois", [twelve], false],
    ["13 in Illinois", [thirteen], true],
    ["13 in Ontario", [thirteen, "CA", "ON"], true],
    ["13 in Quebec", [thirteen, "CA", "QC"], false],
    ["14 in Quebec", [fourteen, "CA", "QC"], true],
    ["13 in Canada, who knows where", [thirteen, "CA", null], false],
    ["13, who knows where", [thirteen, null, null], false],
    ["14, who knows where", [fourteen, null, null], true],
    ["of an age nobody knows", [null], false],
  ])("someone %s", async (_, who, goes) => {
    const id = await post("Hello there", { by: await person(born(...who)) });
    await sweep();
    expect([asked.length, (await row(id)).state]).toEqual(goes ? [1, "done"] : [0, "skipped"]);
  });

  it("a reply goes without the words of anyone too young, of anyone who left, and of a hidden post", async () => {
    const young = await person(born(thirteen, "CA", "QC")),
      around = () => asked.at(-1)!.around;
    const parentId = await post("I am small", { by: young });
    await post("Good for you", { parentId });
    await sweep();
    expect(around()).toMatchObject({ talk: "Tips for the last jump", answers: "" });
    await post("I like the second jump");
    await sweep();
    expect(around()).toMatchObject({ talk: "Tips for the last jump", answers: "What works for you?" });
    for (const change of [born(thirteen, "CA", "QC"), { ...born("2000-01-01"), status: "pending_deletion" as const }]) {
      const talkId = await post("My own talk", { kind: "talk", by: await person() });
      await db.user.update({
        where: { id: (await db.talk.findUniqueOrThrow({ where: { id: talkId } })).userId },
        data: change,
      });
      await post("Hello to you too", { talkId });
      await sweep();
      expect(around()).toMatchObject({ talk: "", answers: "" });
    }
    const hiddenId = await post("Something hidden");
    await db.talkReply.update({ where: { id: hiddenId }, data: { hiddenAt: now(), hiddenReason: "other" } });
    await post("I read that", { parentId: hiddenId });
    await sweep();
    expect(around()).toMatchObject({ answers: "" });
    expect(JSON.stringify(asked)).not.toMatch(/I am small|My own talk|Something hidden/);
  });

  it("a game's name stays out while its maker is too young", async () => {
    const { adultOn, countryCode, regionCode } = await db.user.findUniqueOrThrow({ where: { id: maker } });
    await db.user.update({ where: { id: maker }, data: born(thirteen, "CA", "QC") });
    try {
      await post("I like it");
      await sweep();
      expect(asked).toMatchObject([{ wrote: "I like it", around: { game: "", talk: "", answers: "" } }]);
      expect(JSON.stringify(asked)).not.toContain(GAMES[0].name);
    } finally {
      await db.user.update({ where: { id: maker }, data: { adultOn, countryCode, regionCode } });
    }
  });
});

describe("when the money stops", () => {
  const stops: [string, () => Promise<unknown>][] = [
    ["the month's limit", () => limit(0)],
    ["a call that cost too much", () => turn("ai_over_words", true)],
  ];
  it.each(stops)(
    "after %s the free checker goes on, lists, and hides only possible harm to a child",
    async (_, stop) => {
      await stop();
      const fine = await post("[scam 99] Win free coins today"),
        listed = await post("[sexual 60] Something rude"),
        harm = await post("[child 60] Meet me");
      await sweep();
      expect([asked.length, glanced.length]).toEqual([0, 3]);
      expect(await flags()).toMatchObject([{ thingId: listed, reason: "not_for_kids", wouldHide: false, hid: false }]);
      expect([await hiddenOf("reply", fine), await hiddenOf("reply", listed)]).toMatchObject([
        { hiddenAt: null },
        { hiddenAt: null },
      ]);
      expect([(await hiddenOf("reply", harm))?.hiddenAt, (await cases(harm)).length]).toEqual([now(), 1]);
      expect((await calls()).sort()).toEqual([
        ["look_free", "fine"],
        ["look_free", "not_for_kids"],
        ["look_free", "owner"],
      ]);
    },
  );

  it("a call that costs more than was set aside stops the paid looks at once", async () => {
    const dear: Looker = { ...fake, look: async look => ({ ...(await fake.look(look)), costMicros: 500 }) };
    await post("The first one");
    await post("The second one");
    await sweep(dear);
    expect((await calls()).map(([purpose]) => purpose).sort()).toEqual(["look", "look_free"]);
  });
});

describe("when the checker fails", () => {
  const told = (action = "ai.refused") => db.staffRecord.count({ where: { action, actor: "ai", room: "ai" } });
  it("asks the free checker for ten minutes after five useless answers in a row about more than one person, and tells the Owner once", async () => {
    const other = await person(),
      counts = async () => {
        await sweep();
        return [asked.length, glanced.length, await told()];
      };
    for (let n = 0; n < 7; n++) await post(`[checker unread] Number ${n}`, { by: n % 2 ? other : writer });
    expect(await counts()).toEqual([5, 2, 1]);
    expect((await flags()).map(({ reason, wouldHide }) => [reason, wouldHide])).toEqual(
      Array(7).fill(["other", false]),
    );
    clock.advance(9 * minute);
    const harm = await post("[child 90] Meet me");
    expect(await counts()).toEqual([5, 3, 1]);
    expect((await hiddenOf("reply", harm))?.hiddenAt).toEqual(now());
    clock.advance(minute);
    await post("[checker unread] Still");
    expect(await counts()).toEqual([6, 3, 1]);
    clock.advance(10 * minute);
    await post("Hello again");
    await post("And again");
    expect(await counts()).toEqual([8, 3, 1]);
  });

  it("goes on for everyone when all the useless answers are about one person's posts", async () => {
    for (let n = 0; n < 7; n++) await post(`[checker unread] Number ${n}`);
    await sweep();
    expect([asked.length, glanced.length, await told()]).toEqual([7, 0, 0]);
  });

  it("tells the Owner again a day later while it goes on, also when one person posts alone, and not after a useful answer", async () => {
    const other = await person(),
      later = async (ms: number, words: string) => {
        clock.advance(ms);
        await post(words);
        await sweep();
      };
    for (let n = 0; n < 5; n++) await post(`[checker unread] Number ${n}`, { by: n % 2 ? other : writer });
    await sweep();
    for (let n = 1; n <= 23; n++) await later(hour, `[checker unread] Hour ${n}`);
    expect(await told()).toBe(1);
    await later(hour, "[checker unread] A day later");
    expect([asked.length, await told()]).toEqual([29, 2]);
    await later(hour, "Hello again");
    for (let n = 0; n < 6; n++) await later(25 * hour, `[checker unread] Again ${n}`);
    expect(await told()).toBe(2);
  });

  it("rests while the checker is down too, and that isn't a refusal", async () => {
    for (let n = 0; n < 4; n++) await post(`[checker later] Number ${n}`);
    await sweep();
    expect([asked.length, glanced.length, await told()]).toEqual([6, 2, 0]);
  });

  it("tries once more after two seconds, then waits longer each time, and gives up after a day", async () => {
    const id = await post("[checker later] Hello"),
      tried: number[] = [];
    for (let n = 0; n <= 26; n++, clock.advance(hour)) if (await sweep()) tried.push(n);
    expect([tried, asked.length, waits, (await row(id)).state]).toEqual([
      [0, 1, 3, 7, 15, 24],
      12,
      Array(6).fill(2_000),
      "gave_up",
    ]);
  });

  it.each(["money", "key"])(
    "stops paying for %s until that is taken away, and goes on with the free checker",
    async why => {
      const first = await post(`[checker ${why}] Hello`);
      await sweep();
      expect([asked.length, glanced.length, await row(first)]).toMatchObject([
        1,
        1,
        { state: "waiting", dueAt: new Date(clock.epochMs() + 2 * hour) },
      ]);
      expect(await inside(() => looksOn(fake))).toMatchObject({ looks: true, rests: true });
      const harm = await post("[child 90] Meet me");
      await sweep();
      expect([asked.length, glanced.length, (await hiddenOf("reply", harm))?.hiddenAt]).toEqual([1, 2, now()]);
      await db.staffSwitch.delete({ where: { name: "ai_looks_rest" } });
      await post("[scam 97] Win free coins today");
      await sweep();
      expect([asked.length, (await flags()).length]).toEqual([2, 1]);
    },
  );

  it.each(["money", "key"] as const)(
    "tells the Owner once a day while the free checker is turned away for %s too",
    async why => {
      const id = await post("[child 90] Meet me"),
        shut = watched(undefined, faked(why)),
        lines: number[] = [];
      for (let n = 0; n <= 26; n++, clock.advance(hour)) {
        await sweep(shut);
        lines.push(await told("ai.stopped"));
      }
      expect(lines).toEqual([...Array(24).fill(1), 2, 2, 2]);
      expect([asked.length, (await row(id)).state, await told()]).toEqual([1, "gave_up", 0]);
      expect(
        await db.staffRecord.findFirst({ where: { action: "ai.stopped" }, select: { detail: true, subjectId: true } }),
      ).toEqual({ detail: { why }, subjectId: null });
    },
  );

  it("closes a call that we made wrong, and never tries it again", async () => {
    const id = await post("[checker mistake] Hello");
    await sweep();
    expect([(await row(id)).state, await calls(), await sweep()]).toEqual(["gave_up", [["look", "mistake"]], 0]);
  });
});

describe.each(KINDS)("a %s", kind => {
  it("that is clearly bad gets a card and stays up while our AI may only list", async () => {
    const id = await post(BAD, { kind, by: await person() });
    await sweep();
    expect(await flags()).toMatchObject([
      { kind, thingId: id, reason: "scam", wouldHide: true, hid: false, decidedAt: null },
    ]);
    expect([await hiddenOf(kind, id), await hid()]).toEqual([{ hiddenAt: null, hiddenById: null }, [[], 0]]);
  });

  it("that is clearly bad is hidden until staff look once our AI may, and its writer is told once, without a reason", async () => {
    await turn("ai_look_hide", false);
    const by = await person(),
      id = await post(BAD, { kind, by });
    await sweep();
    const { id: aiCallId } = await db.aiCall.findFirstOrThrow();
    expect(await hiddenOf(kind, id)).toEqual({ hiddenAt: now(), hiddenById: null });
    expect(await flags()).toMatchObject([
      { kind, thingId: id, personId: by, aiCallId, reason: "scam", wouldHide: true, hid: true, decidedAt: null },
    ]);
    expect(await db.heldPost.findMany()).toMatchObject([
      { kind, postId: id, aiCallId, hiddenAt: now(), decision: null },
    ]);
    expect(await db.moderationNotice.findMany()).toMatchObject([
      { userId: by, kind: "post_hidden", reason: null, at: now() },
    ]);
    expect(await db.staffRecord.findMany()).toMatchObject([
      {
        actor: "system",
        actorId: null,
        action: "post.hide",
        room: "held",
        subjectKind: kind,
        subjectId: id,
        aiCallId,
        detail: { reason: "scam" },
      },
    ]);
    // It isn't the Owner's, and there is nothing left to do.
    expect([await cases(id), files.keys(), await sweep()]).toEqual([[], [], 0]);
  });

  it.each(["[child 50] Meet me", "[child refused] Meet me", "[checker refused] Meet me"])(
    "that says %p is hidden, goes to the Owner alone, and is kept for good",
    async words => {
      const by = await person(),
        id = await post(words, { kind, by });
      await sweep();
      expect(await hiddenOf(kind, id)).toEqual({ hiddenAt: now(), hiddenById: null });
      // No card for other staff, and its writer hears what anybody does whose post our AI hid.
      expect([await flags(), await db.heldPost.count({ where: { postId: id } })]).toEqual([[], 0]);
      expect(await db.moderationNotice.findMany()).toMatchObject([
        { userId: by, kind: "post_hidden", reason: null, at: now() },
      ]);
      const [locked, ...more] = await cases(id);
      expect([more, locked]).toMatchObject([
        [],
        {
          kind: "words",
          uploaderId: by,
          lockedById: "ai",
          wasUp: true,
          settledAt: now(),
          reportedAt: null,
          notHarmAt: null,
        },
      ]);
      const copy = async () => new Response((await files.get(locked!.lockedKey))!.body).text();
      expect(await copy()).toBe(words);
      expect(
        await db.staffRecord.findMany({
          select: { actor: true, action: true, subjectKind: true, subjectId: true, detail: true },
        }),
      ).toEqual([
        { actor: "ai", action: "child_safety.lock", subjectKind: kind, subjectId: id, detail: { case: locked!.id } },
      ]);
      await beginDeletion(db, by, null, clock.epochMs() - 1, now());
      const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: by } });
      await finishDeletion(db, request.id, by, now(), "test", [], leavers(false, clock, db).closeMoney);
      await sweep();
      expect([await hiddenOf(kind, id), await copy(), (await cases(id)).length, await db.aiLook.count()]).toEqual([
        null,
        words,
        1,
        0,
      ]);
    },
  );
});

it("keeps an answer and a decided card for 90 days, and closes the card of a post that is gone", async () => {
  const id = await post("[scam 97] Win free coins today");
  await sweep();
  await db.talkReply.delete({ where: { id } });
  await sweep();
  expect(await flags()).toMatchObject([{ decision: "changed", decidedById: null }]);
  clock.advance(90 * 24 * hour);
  await sweep();
  expect([await db.aiLook.count(), await db.aiFlag.count()]).toEqual([1, 1]);
  clock.advance(1);
  await sweep();
  expect([await db.aiLook.count(), await db.aiFlag.count()]).toEqual([0, 0]);
});

it("keeps an answer for as long as the Owner's case about its post is open", async () => {
  const id = await post("[child 60] [scam 97] Free coins at the last jump");
  await sweep();
  clock.advance(90 * 24 * hour + 1);
  await sweep();
  expect(await row(id)).toMatchObject({ state: "done", scores: { got: "answers" } });
  await db.childSafetyCase.updateMany({ where: { subjectId: id }, data: { notHarmAt: now(), notHarmById: "owner" } });
  await sweep();
  expect(await db.aiLook.count()).toBe(0);
});
