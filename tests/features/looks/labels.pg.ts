import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { repository as accountRows } from "../../../src/features/accounts/repository.ts";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { pageEditor, showHeld } from "../../../src/features/profiles/profiles.ts";
import { editorRepository } from "../../../src/features/profiles/repository.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import {
  decideLabel,
  heldWaiting,
  keepSeen,
  waitingCounts,
  type LabelCall,
} from "../../../src/features/staff/repository.ts";
import { heldQueue, staffLoad } from "../../../src/features/staff/staff.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What our AI and staff do with a name, a line, a page's address and a link (AI moderation spec, sections 4 and 11). A hidden name or
// line leaves its words on its card, and something stands in for it. A hidden link has a check that waits. harm.pg.ts has possible harm to a child in one, and run.pg.ts all else about a look.
setDefaultTimeout(60_000);
const KINDS = ["name", "line"] as const,
  BAD = "[scam 99] Free coins",
  UNSURE = "[scam 70] Free coins",
  STANDS_IN = expect.stringMatching(/^Player [1-9]\d{3}$/) as string;
type Kind = (typeof KINDS)[number];
const fake = createFakeLooker();
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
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
/** Our AI looks at all that waits. With `says` it takes these words for whatever it is sent, as an address has no room for a marker. */
function sweep(says?: string) {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = {
    ...fake,
    look: async look => {
      asked.push(look);
      return fake.look(says === undefined ? look : { ...look, wrote: says });
    },
    glance: async look => {
      glanced.push(look);
      return fake.glance(look);
    },
  };
  return inside(() =>
    sweepLooks(
      { looker, files: new MemoryFileStore(), looks: { saidKey: new Uint8Array(32), postLockSince: null } },
      clock,
      () => Promise.resolve(),
    ),
  );
}
const turn = (name: string, off: boolean) => {
  const row = { off, why: "A test", byId: "owner", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
async function person(id = "label" + String(++made).padStart(19, "0")) {
  await db.user.create({
    data: {
      id,
      name: "Pebble",
      email: id + "@example.test",
      adultOn: new Date("2000-01-01"),
      countryCode: "US",
      regionCode: "IL",
      makerPage: { create: { name: "Pebble", handle: "label" + made, listed: true } },
    },
  });
  return id;
}
const pageOf = (userId: string) => db.makerPage.findUniqueOrThrow({ where: { userId } });
const rename = async (id: string, typed: string, handle?: string) => {
  const at = handle ?? (await pageOf(id)).handle;
  expect(await inside(() => accountRows(db, clock).saveName(id, typed, at, fake))).toEqual({ status: "saved" });
};
/** Saves their name as Settings does, or their line as the page's editor does. */
const save = async (kind: Kind, id: string, words: string) =>
  kind === "name"
    ? rename(id, words)
    : expect(await inside(() => editorRepository(id, db, clock).update({ oneLine: words }, undefined, fake))).toBe(
        true,
      );
/** What everyone reads. A name is in two places, and always the same in both. */
async function reads(kind: Kind, id: string) {
  const { name } = await db.user.findUniqueOrThrow({ where: { id } }),
    page = await pageOf(id);
  expect(page.name).toBe(name);
  return kind === "name" ? name : page.oneLine;
}
/** What its writer is told over the words in their editor. */
const hid = async (kind: Kind, id: string) => (await inside(() => editorRepository(id, db, clock).read())).hid[kind];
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
  return inside(() => decideLabel(id, pressBy(by), call, now()));
};
const GOOD = "https://example.com/free";
/** Saves someone's only link as their editor does, the first time or again, and answers its id. */
async function link(userId: string, title: string, url = GOOD, id?: string) {
  const checkers = { pictures: createFakePictureChecker(), links: createFakeLinkChecker(), looker: fake };
  expect(
    await inside(() =>
      pageEditor(userId, new MemoryFileStore(), checkers, editorRepository(userId, db, clock)).link(
        { kind: "link", title, url },
        id,
      ),
    ),
  ).toBeNull();
  return (await db.pageLink.findFirstOrThrow({ where: { page: { userId } } })).id;
}
/** What says whether a link is up. */
const check = (key: string) => db.mediaCheck.findUniqueOrThrow({ where: { kind_key: { kind: "link", key } } });
/** Held, as a checker opens it. */
const held = (show = "everything") => {
  const event = {
    params: {},
    locals: {
      root: { files: new MemoryFileStore(), looks: { postLockSince: null }, play: {} },
      viewer: { userId: "rae" },
      staff: { userId: "rae", job: "checker", ticks: [] },
    },
  } as never;
  return inside(() =>
    staffLoad(event, "reports", access => heldQueue(access, new URL("https://example.test/staff/held?show=" + show))),
  );
};
/** Someone whose name or line has a card, up or hidden by our AI. */
async function carded(kind: Kind, words: string) {
  const id = await person();
  await save(kind, id, words);
  await sweep();
  const [card, ...more] = await cards(id);
  expect([more, card!.decidedAt]).toEqual([[], null]);
  clock.advance(1000);
  return { id, card: card!.id };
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
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "owner", now: now() }));
});

describe.each(KINDS)("a new %s", kind => {
  it("is sent alone and once, and stays up while our AI isn't sure or may only list", async () => {
    const { id } = await carded(kind, UNSURE);
    expect(asked.map(({ wrote }) => wrote)).toEqual([UNSURE]);
    expect(JSON.stringify(asked)).not.toContain((await pageOf(id)).handle);
    // Saved as it was, it isn't new.
    await save(kind, id, UNSURE);
    expect([await sweep(), asked.length, await reads(kind, id), await hid(kind, id)]).toEqual([0, 1, UNSURE, null]);
    await turn("ai_look_hide", true);
    await save(kind, id, BAD);
    await sweep();
    expect([await reads(kind, id), await cards(id), await told(id)]).toMatchObject([
      BAD,
      [{ decision: "changed" }, { kind, wouldHide: true, hid: false, kept: null, decidedAt: null }],
      [],
    ]);
  });

  it("that is clearly bad is hidden everywhere with its words kept, and the next one ends that, with the looks off too", async () => {
    const { id } = await carded(kind, BAD),
      away = await reads(kind, id);
    expect(away).toEqual(kind === "name" ? STANDS_IN : "");
    expect(await cards(id)).toMatchObject([{ kind, personId: id, hid: true, wouldHide: true, kept: BAD }]);
    expect([
      await hid(kind, id),
      await told(id),
      await lines(id),
      await db.heldPost.count({ where: { postId: id } }),
    ]).toEqual(["waits", [["post_hidden", null]], [["system", "post.hide", "held", kind, { reason: "scam" }]], 0]);
    // Saving what stands in for it changes nothing.
    await save(kind, id, away);
    expect(await hid(kind, id)).toBe("waits");
    await turn("ai_looks", true);
    await save(kind, id, "Moss");
    expect([await reads(kind, id), await hid(kind, id), await cards(id)]).toMatchObject([
      "Moss",
      null,
      [{ decision: "changed", kept: null }],
    ]);
  });

  it("that was hidden comes back when a person puts it back, and the same words are left alone after that", async () => {
    const { id, card } = await carded(kind, BAD);
    expect(await decide(card, { do: "put-back" })).toBe("done");
    expect([await reads(kind, id), await hid(kind, id), (await told(id)).at(-1)]).toEqual([
      BAD,
      null,
      ["post_back", null],
    ]);
    expect(await cards(id)).toMatchObject([{ decision: "put_back", decidedById: "rae", kept: null }]);
    await save(kind, id, "Moss");
    await save(kind, id, BAD);
    await sweep();
    expect([asked.length, await reads(kind, id), (await cards(id)).length]).toEqual([1, BAD, 1]);
  });

  it.each<[string, string, LabelCall, string]>([
    ["kept hidden", BAD, { do: "keep-hidden" }, "scam"],
    ["taken down", UNSURE, { do: "take-down", reason: "hateful" }, "hateful"],
  ])("that is %s keeps its words and why until the next one", async (_, words, call, reason) => {
    const { id, card } = await carded(kind, words);
    expect(await decide(card, call)).toBe("done");
    expect([await reads(kind, id), await hid(kind, id), (await told(id)).at(-1)]).toEqual([
      kind === "name" ? STANDS_IN : "",
      "down",
      ["message_taken_down", reason],
    ]);
    expect(await cards(id)).toMatchObject([{ kept: words, reason, decidedById: "rae" }]);
    expect((await lines(id)).at(-1)).toEqual([
      "person",
      call.do === "take-down" ? "report.post.take_down" : "held.keep_hidden",
      "held",
      kind,
      { reason },
    ]);
    // It is decided, so nobody decides on it again.
    expect(await decide(card, { do: "put-back" })).toBe("gone");
    // The same words picked again stay down, however they are typed.
    const before = [await reads(kind, id), await cards(id)];
    for (const again of [words, ` ${words.toUpperCase()} `, words.replace(" ", " \u200B")]) {
      await save(kind, id, again);
      await sweep();
      expect([[await reads(kind, id), await cards(id)], await hid(kind, id), asked.length], again).toEqual([
        before,
        "down",
        1,
      ]);
    }
    await save(kind, id, "Moss");
    expect([await reads(kind, id), await hid(kind, id), (await cards(id))[0]!.kept]).toEqual(["Moss", null, null]);
  });

  it("stays up when a person leaves it up, and nobody is told", async () => {
    const { id, card } = await carded(kind, UNSURE);
    expect(await decide(card, { do: "leave-up" })).toBe("done");
    expect([await reads(kind, id), await told(id), await cards(id)]).toMatchObject([
      UNSURE,
      [],
      [{ decision: "left_up", kept: null }],
    ]);
  });

  it("is never decided on by its writer, once it changed, or as if it were hidden when it is up", async () => {
    const up = await carded(kind, UNSURE),
      away = await carded(kind, BAD);
    expect([
      await decide(up.card, { do: "put-back" }),
      await decide(up.card, { do: "keep-hidden" }),
      await decide(away.card, { do: "leave-up" }),
    ]).toEqual(["gone", "gone", "gone"]);
    await save(kind, up.id, "Moss");
    expect(await decide(up.card, { do: "take-down", reason: "other" })).toBe("gone");
    expect([await reads(kind, up.id), await hid(kind, away.id)]).toEqual(["Moss", "waits"]);
    const { id } = await db.aiFlag.create({
      data: { kind, thingId: "rae", personId: "rae", reason: "scam", wouldHide: false, at: now() },
    });
    expect([await decide(id, { do: "take-down", reason: "other" }), await reads("name", "rae")]).toEqual([
      "own",
      "Rae",
    ]);
  });
});

it("never hides an address, and closes its card once a person has looked or there is a new one", async () => {
  const id = await person();
  await rename(id, "Pebble", "free-coins");
  await sweep(BAD);
  expect([asked.map(({ wrote }) => wrote), (await pageOf(id)).handle, await told(id)]).toEqual([
    ["free-coins"],
    "free-coins",
    [],
  ]);
  const [card] = await cards(id);
  expect(card).toMatchObject({ kind: "handle", wouldHide: true, hid: false, kept: null, decidedAt: null });
  expect(await decide(card!.id, { do: "take-down", reason: "scam" })).toBeNull();
  expect(await inside(() => keepSeen(card!.id, pressBy("rae"), now()))).toBe("done");
  await rename(id, "Pebble", "more-free-coins");
  await sweep(BAD);
  await rename(id, "Pebble", "moss");
  expect((await cards(id)).map(({ decision }) => decision)).toEqual(["seen", "changed"]);
  // Possible harm to a child goes to the Owner once, and the address is still theirs.
  await sweep("[child 90] Meet me");
  await sweep();
  expect([
    await db.childSafetyCase.count({ where: { subjectId: id } }),
    (await pageOf(id)).handle,
    await told(id),
  ]).toEqual([1, "moss", []]);
});

it("keeps the words of a hidden one for 90 days, and for as long as somebody waits for a second look at it", async () => {
  const { id, card } = await carded("name", UNSURE);
  expect(await decide(card, { do: "take-down", reason: "scam" })).toBe("done");
  const ask = await db.appeal.create({
    data: { userId: id, subjectKind: "name", subjectId: card, words: "It's my real name.", askedAt: now() },
  });
  clock.advance(91 * 86_400_000);
  await sweep();
  expect(await cards(id)).toMatchObject([{ kept: UNSURE }]);
  await db.appeal.update({
    where: { id: ask.id },
    data: { decision: "kept", decidedAt: now(), decidedById: "rae", why: "It sells something." },
  });
  await sweep();
  expect([await cards(id), await reads("name", id)]).toEqual([[], STANDS_IN]);
});

describe("a new link", () => {
  it("goes to our AI alone, its title over its address, when its owner is an adult and our own rules let it show", async () => {
    const [adult, young, younger] = [await person(), await person(), await person()],
      born = { adultOn: new Date("2030-01-01") };
    await db.user.update({ where: { id: young }, data: born });
    const id = await link(adult, UNSURE);
    for (const userId of [young, younger]) await link(userId, BAD);
    // Their birthday was put right before our AI got to it.
    await db.user.update({ where: { id: younger }, data: born });
    expect(await db.aiLook.count({ where: { personId: { in: [young, younger] } } })).toBe(1);
    await sweep();
    expect([asked.map(({ wrote }) => wrote), glanced]).toEqual([[`${UNSURE}\n${GOOD}`], []]);
    expect(JSON.stringify(asked)).not.toContain((await pageOf(adult)).handle);
    expect([await cards(id), (await check(id)).state, await told(adult)]).toMatchObject([
      [{ kind: "link", personId: adult, hid: false, decidedAt: null }],
      "shown",
      [],
    ]);
    // Saved as it was, it isn't new. One that a rule of ours holds waits for a person instead.
    await link(adult, UNSURE, GOOD, id);
    expect([await sweep(), (await cards(id))[0]!.decision]).toEqual([0, null]);
    await link(adult, UNSURE, "https://bit.ly/free", id);
    expect([await sweep(), (await check(id)).state, (await cards(id))[0]!.decision]).toEqual([0, "held", "changed"]);
  });

  it("that is clearly bad is hidden and listed once, and a list from before its new title can do nothing about it", async () => {
    const userId = await person(),
      id = await link(userId, BAD);
    await sweep();
    const [card] = await cards(id),
      { id: old, ...hidden } = await check(id);
    expect([card, hidden, await told(userId), await lines(id)]).toMatchObject([
      { hid: true, kept: null, decidedAt: null },
      { state: "held", decidedById: null },
      [["post_hidden", null]],
      [["system", "post.hide", "held", "link", { reason: "scam" }]],
    ]);
    const listed = {
      id: card!.id,
      kind: "link",
      thingId: id,
      words: `${BAD}\n${GOOD}`,
      hidden: true,
      account: "/staff/accounts/" + userId,
      own: null,
    };
    for (const [show, labels] of [
      ["everything", [listed]],
      ["links", [listed]],
      ["posts", []],
      ["pictures", []],
    ] as const) {
      const { rows, posts, flagged } = await held(show);
      expect([rows, posts, flagged.labels], show).toMatchObject([[], [], labels]);
    }
    expect([(await inside(waitingCounts)).held, (await inside(heldWaiting)).n]).toEqual([1, 1]);
    await link(userId, "Moss", GOOD, id);
    // Its card has another id by now, so the older one is no card at all.
    expect([
      await decide(card!.id, { do: "put-back" }),
      await inside(() => showHeld(old, pressBy("rae"), new MemoryFileStore(), clock)),
    ]).toEqual([null, "gone"]);
    expect([(await check(id)).state, (await held()).flagged.labels]).toMatchObject([
      "held",
      [{ thingId: id, words: "Moss\n" + GOOD, hidden: true }],
    ]);
    // A new address ends all of that, and is looked at.
    await link(userId, "Moss", GOOD + "/moss", id);
    expect([
      (await check(id)).state,
      (await held()).flagged.labels,
      (await cards(id)).map(({ decision }) => decision),
    ]).toEqual(["shown", [], ["changed"]]);
    await sweep();
    expect(asked.map(({ wrote }) => wrote)).toEqual([`${BAD}\n${GOOD}`, `Moss\n${GOOD}/moss`]);
  });

  it.each<[string, string, LabelCall, object, unknown[], string]>([
    ["put back", BAD, { do: "put-back" }, { state: "shown", why: null }, ["link_back", null], "held.put_back"],
    [
      "kept hidden",
      "[sexual 99] Free pictures",
      { do: "keep-hidden" },
      { state: "refused", why: "sexual" },
      ["link_refused", "sexual"],
      "held.keep_hidden",
    ],
    [
      "taken down",
      UNSURE,
      { do: "take-down", reason: "unsafe" },
      { state: "refused", why: "unsafe" },
      ["link_refused", "unsafe"],
      "report.post.take_down",
    ],
  ])("that is %s has that in its check, and its owner is told", async (_, title, call, after, notice, action) => {
    const userId = await person(),
      id = await link(userId, title);
    await sweep();
    const [card] = await cards(id);
    expect(await decide(card!.id, call)).toBe("done");
    expect([await check(id), (await told(userId)).at(-1), (await lines(id)).at(-1)!.slice(0, 4)]).toMatchObject([
      { ...after, decidedById: "rae" },
      notice,
      ["person", action, "held", "link"],
    ]);
    expect([
      (await cards(id)).map(({ decidedById }) => decidedById),
      await decide(card!.id, { do: "put-back" }),
      (await held()).flagged.labels,
    ]).toEqual([["rae"], "gone", []]);
  });

  it("that a person left up is left alone when it comes back, and one that is removed leaves no card behind", async () => {
    const userId = await person(),
      id = await link(userId, UNSURE);
    await sweep();
    expect(await decide((await cards(id))[0]!.id, { do: "leave-up" })).toBe("done");
    clock.advance(1000);
    await link(userId, "Moss", GOOD + "/moss", id);
    await link(userId, UNSURE, GOOD, id);
    await sweep();
    expect([
      asked.length,
      (await check(id)).state,
      await told(userId),
      (await cards(id)).map(({ decision }) => decision),
    ]).toEqual([1, "shown", [], ["left_up"]]);
    // One that says the same would be left alone too.
    const mine = await link("rae", "[scam 71] Free coins");
    await sweep();
    const [card] = await cards(mine);
    expect(await decide(card!.id, { do: "leave-up" })).toBe("own");
    await inside(() => editorRepository("rae", db, clock).remove(mine));
    expect([
      await decide(card!.id, { do: "leave-up" }),
      (await cards(mine))[0]!.decision,
      (await held()).flagged.labels,
    ]).toEqual(["gone", "changed", []]);
  });
});

it("gives one person ten paid looks a day at these and the free checker for the rest, with no card about them", async () => {
  const id = await person();
  await db.rateLimit.create({
    data: {
      id: "labels-of-today",
      key: "api:look:label:2026-12-23:" + id,
      count: 9,
      lastRequest: BigInt(clock.epochMs()),
    },
  });
  await save("name", id, "Moss");
  await sweep();
  await save("line", id, "I like moss");
  await sweep();
  expect([asked.length, glanced.length, await cards(id)]).toEqual([1, 1, []]);
});

it("lists each of them in Held with its own words, those our AI is sure of first", async () => {
  const line = await carded("line", UNSURE),
    name = await carded("name", BAD),
    { flagged } = await held();
  const account = "/staff/accounts/";
  expect(flagged).toMatchObject({
    posts: [],
    floods: [],
    more: false,
    labels: [
      {
        id: name.card,
        kind: "name",
        thingId: name.id,
        words: BAD,
        hidden: true,
        account: account + name.id,
        ai: { state: "sure", saw: "scam" },
        own: null,
      },
      {
        id: line.card,
        kind: "line",
        thingId: line.id,
        words: UNSURE,
        hidden: false,
        account: account + line.id,
        ai: { state: "unsure", saw: "scam" },
        own: null,
      },
    ],
  });
});
