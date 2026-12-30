import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { mediaAccess, pageEditor, picturesUp, refuseHeld, showHeld } from "../../../src/features/profiles/profiles.ts";
import { editorRepository } from "../../../src/features/profiles/repository.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import { decidePicture, heldWaiting, waitingCounts, type LabelCall } from "../../../src/features/staff/repository.ts";
import { heldQueue, staffLoad } from "../../../src/features/staff/staff.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { cameraNotes, JFIF, join, jpegFile, markedJpeg, PLACE, segment } from "../../support/picture-files.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What our AI and staff do with a photo and a banner that are up (AI moderation spec, sections 2, 4, 7 and 11). A hidden one waits in Held
// among those that the check at upload kept out. run.pg.ts has all else about a look, and child-safety.pg.ts what a locked picture comes to.
setDefaultTimeout(60_000);
const KINDS = ["photo", "banner"] as const,
  BAD = "[sexual 99]",
  UNSURE = "[sexual 70]",
  FINE = "[sexual 3]",
  HOUR = 3600_000;
type Kind = (typeof KINDS)[number];
const fake = createFakeLooker();
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
  files: MemoryFileStore,
  asked: Look[],
  glanced: Look[],
  made = 0;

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
/** Our AI looks at all that waits. `meanwhile` happens while it does. */
function sweep(meanwhile: () => Promise<unknown> = () => Promise.resolve()) {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = {
    ...fake,
    look: async look => {
      asked.push(look);
      await meanwhile();
      return fake.look(look);
    },
    glance: async look => {
      glanced.push(look);
      return fake.glance(look);
    },
  };
  return inside(() =>
    sweepLooks({ looker, files, looks: { saidKey: new Uint8Array(32), postLockSince: null } }, clock, () =>
      Promise.resolve(),
    ),
  );
}
const turn = (name: string, off: boolean) => {
  const row = { off, why: "A test", byId: "owner", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
const limit = (limitMicros: number) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "owner", now: now() }));
async function person(adultOn = "2000-01-01") {
  const id = "picture" + String(++made).padStart(17, "0");
  await db.user.create({
    data: {
      id,
      name: "Pebble",
      email: id + "@example.test",
      adultOn: new Date(adultOn),
      countryCode: "US",
      regionCode: "IL",
      makerPage: { create: { name: "Pebble", handle: "picture" + made, listed: true } },
    },
  });
  return id;
}
const editor = (id: string) =>
  pageEditor(
    id,
    files,
    { pictures: createFakePictureChecker(), links: createFakeLinkChecker(), looker: fake },
    editorRepository(id, db, clock),
  );
/** Picks a picture as the page's editor does, and answers its check. The marks are among its pixels. */
async function pick(kind: Kind, id: string, marks: string, bytes = markedJpeg(marks)) {
  clock.advance(1000);
  expect(await inside(() => editor(id)[kind]({ bytes, contentType: "image/jpeg" }))).toBeNull();
  return db.mediaCheck.findFirstOrThrow({ where: { ownerId: id, kind }, orderBy: { at: "desc" } });
}
/** The one on their page. */
const up = async (kind: Kind, id: string) => (await picturesUp(id, db))[kind];
/** Whether everybody else is served it. */
const served = async (key: string) => (await inside(() => mediaAccess(key, null, false))) === "public";
const check = (id: string) => db.mediaCheck.findUniqueOrThrow({ where: { id } });
const bytesOf = async (key: string) => new Uint8Array(await new Response((await files.get(key))!.body).arrayBuffer());
const cards = (thingId: string) => db.aiFlag.findMany({ where: { thingId }, orderBy: { at: "asc" } });
const told = async (userId: string) =>
  (await db.moderationNotice.findMany({ where: { userId }, orderBy: { at: "asc" } })).map(({ kind, reason }) => [
    kind,
    reason,
  ]);
const lines = async (subjectId: string) =>
  (await db.staffRecord.findMany({ where: { subjectId }, orderBy: { at: "asc" } })).map(
    ({ actor, action, room, subjectKind, detail }) => [actor, action, room, subjectKind, detail],
  );
const decide = (id: string, call: LabelCall, by = "rae") => {
  clock.advance(1000);
  return inside(() => decidePicture(id, pressBy(by), call, files, now()));
};
/** Held, as a checker opens it. */
const held = (show = "pictures") => {
  const event = {
    params: {},
    locals: {
      root: { files, looks: { postLockSince: null }, play: {} },
      viewer: { userId: "rae" },
      staff: { userId: "rae", job: "checker", ticks: [] },
    },
  } as never;
  return inside(() =>
    staffLoad(event, "reports", access => heldQueue(access, new URL("https://example.test/staff/held?show=" + show))),
  );
};
/** Someone whose picture has a card, up or hidden by our AI. */
async function carded(kind: Kind, marks: string) {
  const userId = await person(),
    { id, key, at } = await pick(kind, userId, marks);
  await sweep();
  const [card, ...more] = await cards(id);
  expect([more, card!.decidedAt]).toEqual([[], null]);
  clock.advance(1000);
  return { userId, id, key, at, card: card! };
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await db.user.create({
    data: {
      id: "rae",
      name: "Rae",
      email: "rae@example.test",
      adultOn: new Date("2000-01-01"),
      countryCode: "US",
      regionCode: "IL",
      makerPage: { create: { name: "Rae", handle: "rae", listed: true } },
    },
  });
  await atWork(db, "rae", "checker");
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock("2026-12-23T18:00:00Z");
  files = new MemoryFileStore();
  [asked, glanced] = [[], []];
  for (const table of [
    db.aiLook,
    db.aiFlag,
    db.aiHold,
    db.aiBudget,
    db.rateLimit,
    db.staffSwitch,
    db.moderationNotice,
    db.mediaCheck,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  for (const name of ["ai_looks", "ai_look_hide"]) await turn(name, false);
  await limit(25_000_000);
});

describe.each(KINDS)("a new %s", kind => {
  it("goes alone and clean, once, and stays up while our AI isn't sure or may only list", async () => {
    const userId = await person(),
      camera = jpegFile({
        before: [JFIF, segment(0xe1, join("Exif\0\0", cameraNotes(1))), segment(0xfe, PLACE)],
        after: [UNSURE],
      });
    const first = await pick(kind, userId, "", camera);
    // It shows before anything looked.
    expect([await up(kind, userId), await served(first.key), asked.length]).toEqual([first.key, true, 0]);
    await sweep();
    const [{ pictures, ...words }] = asked as [Look];
    expect([asked.length, pictures, words.wrote]).toEqual([
      1,
      [{ bytes: markedJpeg(UNSURE), contentType: "image/jpeg" }],
      "",
    ]);
    for (const own of [first.key, first.id, userId, "Pebble", "picture" + made])
      expect(JSON.stringify(words)).not.toContain(own);
    expect([await cards(first.id), await up(kind, userId), await told(userId)]).toMatchObject([
      [{ kind, personId: userId, reason: "sexual", wouldHide: false, hid: false, kept: null, decidedAt: null }],
      first.key,
      [],
    ]);
    // The same one again needs no second look, and has a card of its own.
    const again = await pick(kind, userId, "", camera);
    await sweep();
    expect([asked.length, (await cards(first.id))[0]!.decision, await cards(again.id)]).toMatchObject([
      1,
      "changed",
      [{ reason: "sexual", decidedAt: null }],
    ]);
    await turn("ai_look_hide", true);
    const bad = await pick(kind, userId, BAD);
    await sweep();
    expect([await up(kind, userId), await cards(bad.id), await told(userId)]).toMatchObject([
      bad.key,
      [{ wouldHide: true, hid: false, decidedAt: null }],
      [],
    ]);
  });

  it("that is clearly bad comes off the page and waits in Held once, and is left alone after a person lets it show", async () => {
    const { userId, id, key, at, card } = await carded(kind, BAD);
    expect([await up(kind, userId), await served(key), await check(id), card]).toMatchObject([
      null,
      false,
      { state: "held", why: null, decidedById: null, at },
      { hid: true, wouldHide: true, kept: null },
    ]);
    expect([await told(userId), await lines(id), files.keys()]).toEqual([
      [["post_hidden", null]],
      [["system", "post.hide", "held", kind, { reason: "sexual" }]],
      [key],
    ]);
    const { rows, posts, flagged } = await held();
    expect([rows, posts, flagged.labels]).toMatchObject([
      [
        {
          id,
          kind,
          hidden: true,
          picture: "/media/" + key,
          since: card.at.toISOString(),
          ai: { state: "sure", saw: "sexual" },
          own: null,
        },
      ],
      [],
      [],
    ]);
    expect([(await inside(waitingCounts)).held, (await inside(heldWaiting)).n]).toEqual([1, 1]);
    // Held decides on it by its check, so its card alone does nothing.
    expect(await decide(card.id, { do: "leave-up" })).toBe("gone");
    expect(await inside(() => showHeld(id, pressBy("rae"), files, clock))).toBe("done");
    expect([await up(kind, userId), await served(key), (await told(userId)).at(-1), await cards(id)]).toMatchObject([
      key,
      true,
      ["picture_back", null],
      [{ decision: "put_back", decidedById: "rae" }],
    ]);
    const again = await pick(kind, userId, BAD);
    await sweep();
    expect([asked.length, await up(kind, userId), await cards(again.id)]).toEqual([1, again.key, []]);
  });

  it("that a person keeps out is deleted, and its owner reads why", async () => {
    const { userId, id, key } = await carded(kind, BAD);
    expect(await inside(() => refuseHeld(id, "sexual", pressBy("rae"), files, clock))).toBe("done");
    expect([
      await up(kind, userId),
      await served(key),
      files.keys(),
      (await told(userId)).at(-1),
      await cards(id),
    ]).toMatchObject([
      null,
      false,
      [],
      ["picture_refused", "sexual"],
      [{ decision: "kept_hidden", decidedById: "rae" }],
    ]);
  });

  it("ends what waits about the last one, with the looks off too", async () => {
    const { userId, id, key } = await carded(kind, BAD);
    await turn("ai_looks", true);
    const next = await pick(kind, userId, FINE);
    expect([
      await up(kind, userId),
      files.keys(),
      (await cards(id))[0]!.decision,
      (await held()).rows,
      await db.mediaCheck.count({ where: { key } }),
    ]).toEqual([next.key, [next.key], "changed", [], 0]);
    expect(await sweep()).toBe(0);
  });

  it("that a person leaves up stays, and one they take down is deleted and says why", async () => {
    const left = await carded(kind, UNSURE);
    const { rows, flagged } = await held();
    expect([rows, flagged.labels]).toMatchObject([
      [],
      [
        {
          id: left.card.id,
          kind,
          thingId: left.id,
          words: "Pebble",
          picture: "/media/" + left.key,
          hidden: false,
          account: "/staff/accounts/" + left.userId,
          own: null,
        },
      ],
    ]);
    expect([
      (await held("everything")).flagged.labels.length,
      (await held("posts")).flagged.labels,
      (await held("links")).flagged.labels,
    ]).toEqual([1, [], []]);
    expect([
      await decide(left.card.id, { do: "put-back" }),
      await decide(left.card.id, { do: "leave-up" }),
      await decide(left.card.id, { do: "leave-up" }),
    ]).toEqual(["gone", "done", "gone"]);
    expect([
      await up(kind, left.userId),
      await told(left.userId),
      await lines(left.id),
      await cards(left.id),
    ]).toMatchObject([
      left.key,
      [],
      [["person", "report.post.leave_up", "held", kind, null]],
      [{ decision: "left_up", decidedById: "rae" }],
    ]);

    const down = await carded(kind, "[scam 70]");
    expect(await decide(down.card.id, { do: "take-down", reason: "scam" })).toBe("done");
    expect([await up(kind, down.userId), await served(down.key), files.keys(), await check(down.id)]).toMatchObject([
      null,
      false,
      [left.key],
      { state: "refused", why: "scam", decidedById: "rae" },
    ]);
    expect([await told(down.userId), await lines(down.id), await cards(down.id)]).toMatchObject([
      [["picture_refused", "scam"]],
      [["person", "report.post.take_down", "held", kind, { reason: "scam" }]],
      [{ decision: "taken_down", decidedById: "rae" }],
    ]);
    // Nobody decides on their own.
    const { id } = await pick(kind, "rae", "[scam 71]");
    await sweep();
    expect([await decide((await cards(id))[0]!.id, { do: "leave-up" }), await up(kind, "rae")]).toEqual([
      "own",
      (await check(id)).key,
    ]);
  });

  it("that was taken off or replaced while our AI looked shows to nobody, and is deleted once the look is over", async () => {
    const userId = await person(),
      first = await pick(kind, userId, BAD),
      during: unknown[] = [];
    await sweep(async () => {
      await inside(() => editor(userId)[kind](null));
      during.push([files.keys(), await served(first.key)]);
    });
    expect([during, files.keys()]).toEqual([[[[first.key], false]], []]);
    const second = await pick(kind, userId, UNSURE);
    let next: { id: string; key: string } | undefined;
    await sweep(async () => {
      if (next) return;
      next = await pick(kind, userId, FINE);
      during.push([files.keys(), await served(second.key)]);
    });
    expect(during[1]).toEqual([[second.key, next!.key], false]);
    expect([
      asked.length,
      await up(kind, userId),
      await told(userId),
      await cards(first.id),
      await cards(second.id),
    ]).toEqual([3, next!.key, [], [], []]);
    expect([await db.childSafetyCase.count({ where: { uploaderId: userId } }), files.keys(), await sweep()]).toEqual([
      0,
      [next!.key],
      0,
    ]);
    expect(await db.mediaCheck.findMany({ where: { ownerId: userId }, select: { id: true } })).toEqual([
      { id: next!.id },
    ]);
  });

  it.each(["taken off", "replaced"])(
    "that could harm a child and was %s while our AI looked still goes to the Owner, with its file",
    async how => {
      const userId = await person(),
        { id, key, at } = await pick(kind, userId, "[child 90]"),
        before = await bytesOf(key);
      let next: string | undefined,
        over = false;
      await sweep(async () => {
        if (over) return;
        over = true;
        if (how === "replaced") next = (await pick(kind, userId, FINE)).key;
        else await inside(() => editor(userId)[kind](null));
      });
      const [row, ...more] = await db.childSafetyCase.findMany({ where: { uploaderId: userId } });
      const { lockedKey } = row!;
      expect([more, row]).toMatchObject([
        [],
        {
          kind,
          subjectId: id,
          key,
          lockedKey: expect.stringMatching(/^locked\/[0-9a-f]{32}\.jpg$/),
          sentAt: at,
          wasUp: true,
          lockedById: "ai",
          facts: { taken: "kept" },
          settledAt: expect.any(Date),
          notHarmAt: null,
        },
      ]);
      expect(files.keys().sort()).toEqual([lockedKey, ...(next ? [next] : [])].sort());
      expect(await bytesOf(lockedKey)).toEqual(before);
      // They took it away themselves, so nothing tells them, and nobody else on staff sees it.
      const { rows, flagged } = await held();
      expect([
        await up(kind, userId),
        await inside(() => mediaAccess(key, "rae", true)),
        await inside(() => mediaAccess(key, userId, false)),
      ]).toEqual([next ?? null, null, null]);
      expect([await told(userId), await cards(id), rows, flagged.labels, await sweep()]).toEqual([[], [], [], [], 0]);
      expect(await db.childSafetyCase.count({ where: { uploaderId: userId } })).toBe(1);
    },
  );

  it("that was taken off during a look which never ended keeps its file until that look's time is over", async () => {
    const userId = await person(),
      { id, key } = await pick(kind, userId, UNSURE);
    // The run that had it stopped halfway.
    await db.aiLook.update({
      where: { kind_thingId: { kind, thingId: id } },
      data: { leaseUntil: new Date(clock.epochMs() + 120_000) },
    });
    await inside(() => editor(userId)[kind](null));
    await sweep();
    expect([files.keys(), await served(key)]).toEqual([[key], false]);
    clock.advance(HOUR);
    await sweep();
    expect([asked, files.keys(), await db.mediaCheck.count({ where: { id } })]).toEqual([[], [], 0]);
  });

  it("that could harm a child goes to the Owner alone, also while our AI may only list", async () => {
    await turn("ai_look_hide", true);
    const userId = await person(),
      { id, key } = await pick(kind, userId, "[child 90]");
    await sweep();
    expect(await db.childSafetyCase.findMany({ where: { uploaderId: userId } })).toMatchObject([
      { kind, subjectId: id, key, wasUp: true, lockedById: "ai", reportedAt: null },
    ]);
    expect([
      await up(kind, userId),
      await inside(() => mediaAccess(key, "rae", true)),
      await inside(() => mediaAccess(key, userId, false)),
    ]).toEqual([null, null, null]);
    // Its owner reads what they do of anything our AI hides.
    const { rows, flagged } = await held();
    expect([await told(userId), await cards(id), rows, flagged.labels, await sweep()]).toEqual([
      [["post_hidden", null]],
      [],
      [],
      [],
      0,
    ]);
  });

  it("goes to a person when there was no answer for a day, when it can't be read, and past ten a day", async () => {
    const quiet = await person(),
      slow = await pick(kind, quiet, "[checker later]");
    await sweep();
    const tried = asked.length;
    clock.advance(26 * HOUR);
    await sweep();
    const odd = await person(),
      broken = await pick(kind, odd, FINE);
    await files.put(broken.key, new Uint8Array([1, 2, 3]));
    await sweep();
    const many = await person();
    await db.rateLimit.create({
      data: {
        id: "pictures-of-today",
        key: "api:look:picture:2026-12-24:" + many,
        count: 9,
        lastRequest: BigInt(clock.epochMs()),
      },
    });
    await pick(kind, many, FINE);
    await sweep();
    const last = await pick(kind, many, BAD);
    await sweep();
    expect([asked.length - tried, glanced]).toEqual([1, []]);
    for (const [userId, { id, key }] of [
      [quiet, slow],
      [odd, broken],
      [many, last],
    ] as const)
      expect([await up(kind, userId), await cards(id), await told(userId)]).toMatchObject([
        key,
        [{ reason: "not_looked", wouldHide: false, hid: false, decidedAt: null }],
        [],
      ]);
    const { flagged } = await held();
    expect(flagged.labels.map(({ thingId, ai }) => [thingId, ai])).toEqual(
      [slow, broken, last].map(({ id }) => [id, { state: "none" }]),
    );
    expect(await decide((await cards(last.id))[0]!.id, { do: "take-down", reason: "sexual" })).toBe("done");
    expect(await up(kind, many)).toBeNull();
  });
});

it("still has the free checker look once our money is spent, which lists and never hides", async () => {
  await limit(0);
  const { userId, key, card } = await carded("photo", BAD);
  expect([asked, glanced.length, card, await up("photo", userId)]).toMatchObject([
    [],
    1,
    { reason: "sexual", wouldHide: false, hid: false },
    key,
  ]);
});

it("never sends a picture of someone under 18, and looks at their pictures and links once they turn 18", async () => {
  const young = await person("2026-12-25"),
    moved = await person();
  const photo = await pick("photo", young, UNSURE),
    banner = await pick("banner", young, BAD),
    other = await pick("photo", moved, BAD);
  expect(
    await inside(() => editor(young).link({ kind: "link", title: "My shop", url: "https://example.com/shop" })),
  ).toBeNull();
  const { id: link } = await db.pageLink.findFirstOrThrow({ where: { page: { userId: young } } });
  // Their birthday was put right before our AI got to it.
  await db.user.update({ where: { id: moved }, data: { adultOn: new Date("2030-01-01") } });
  expect(await db.aiLook.count({ where: { personId: young } })).toBe(0);
  await sweep();
  expect([asked, glanced, await up("photo", young), await up("banner", young), await up("photo", moved)]).toEqual([
    [],
    [],
    photo.key,
    banner.key,
    other.key,
  ]);
  clock.advance(48 * HOUR);
  await sweep();
  expect([
    asked.length,
    asked.find(({ wrote }) => wrote)?.wrote,
    await cards(photo.id),
    await cards(link),
  ]).toMatchObject([3, "My shop\nhttps://example.com/shop", [{ hid: false }], []]);
  expect([await up("photo", young), await up("banner", young), await told(young)]).toEqual([
    photo.key,
    null,
    [["post_hidden", null]],
  ]);
  // Once, and never for anyone who is still under 18.
  clock.advance(HOUR);
  expect([await sweep(), asked.length, await up("photo", moved)]).toEqual([0, 3, other.key]);
});
