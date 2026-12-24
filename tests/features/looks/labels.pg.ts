import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { repository as accountRows } from "../../../src/features/accounts/repository.ts";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { editorRepository } from "../../../src/features/profiles/repository.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import { decideLabel, keepSeen, type LabelCall } from "../../../src/features/staff/repository.ts";
import { heldQueue, staffLoad } from "../../../src/features/staff/staff.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What our AI and staff do with a name, a line and a page's address (AI moderation spec, sections 4 and 11). A hidden one leaves its
// words on its card, and something stands in for it. harm.pg.ts has possible harm to a child in one, and run.pg.ts all else about a look.
setDefaultTimeout(60_000);
const KINDS = ["name", "line"] as const, BAD = "[scam 99] Free coins", UNSURE = "[scam 70] Free coins", STANDS_IN = expect.stringMatching(/^Player [1-9]\d{3}$/) as unknown;
type Kind = (typeof KINDS)[number];
const fake = createFakeLooker();
let database: TestDatabase, db: TestDatabase["prisma"], clock: TestClock, asked: Look[], glanced: Look[], made = 0;

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { answer = await work(); return new Response(); } });
  return answer!;
}
const now = () => new Date(clock.epochMs());
/** Our AI looks at all that waits. With `says` it takes these words for whatever it is sent, as an address has no room for a marker. */
function sweep(says?: string) {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = { ...fake, look: async look => { asked.push(look); return fake.look(says === undefined ? look : { ...look, wrote: says }); },
    glance: async look => { glanced.push(look); return fake.glance(look); } };
  return inside(() => sweepLooks({ looker, files: new MemoryFileStore(), looks: { saidKey: new Uint8Array(32), postLockSince: null } }, clock, () => Promise.resolve()));
}
const turn = (name: string, off: boolean) => {
  const row = { off, why: "A test", byId: "owner", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
async function person(id = "label" + String(++made).padStart(19, "0")) {
  await db.user.create({ data: { id, name: "Pebble", email: id + "@example.test", adultOn: new Date("2000-01-01"), countryCode: "US", regionCode: "IL",
    makerPage: { create: { name: "Pebble", handle: "label" + made, listed: true } } } });
  return id;
}
const pageOf = (userId: string) => db.makerPage.findUniqueOrThrow({ where: { userId } });
const rename = async (id: string, typed: string, handle?: string) => {
  const at = handle ?? (await pageOf(id)).handle;
  expect(await inside(() => accountRows(db, clock).saveName(id, typed, at, fake))).toEqual({ status: "saved" });
};
/** Saves their name as Settings does, or their line as the page's editor does. */
const save = async (kind: Kind, id: string, words: string) => kind === "name" ? rename(id, words)
  : expect(await inside(() => editorRepository(id, db, clock).update({ oneLine: words }, undefined, fake))).toBe(true);
/** What everyone reads. A name is in two places, and always the same in both. */
async function reads(kind: Kind, id: string) {
  const { name } = await db.user.findUniqueOrThrow({ where: { id } }), page = await pageOf(id);
  expect(page.name).toBe(name);
  return kind === "name" ? name : page.oneLine;
}
/** What its writer is told over the words in their editor. */
const hid = async (kind: Kind, id: string) => (await inside(() => editorRepository(id, db, clock).read())).hid[kind];
const cards = (thingId: string) => db.aiFlag.findMany({ where: { thingId }, orderBy: { at: "asc" } });
const told = async (userId: string) => (await db.moderationNotice.findMany({ where: { userId }, orderBy: { at: "asc" } })).map(({ kind, reason }) => [kind, reason]);
const lines = async (subjectId: string) => (await db.staffRecord.findMany({ where: { subjectId }, orderBy: { at: "asc" } })).map(({ actor, action, room, subjectKind, detail }) => [actor, action, room, subjectKind, detail]);
const decide = (id: string, call: LabelCall, by = "rae") => {
  clock.advance(1000);
  return inside(() => decideLabel(id, pressBy(by), call, now()));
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
  await db.user.create({ data: { id: "rae", name: "Rae", email: "rae@example.test", makerPage: { create: { name: "Rae", handle: "rae", listed: true } } } });
  await atWork(db, "rae", "checker");
});
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  clock = new TestClock("2026-12-23T18:00:00Z");
  [asked, glanced] = [[], []];
  for (const table of [db.aiLook, db.aiFlag, db.aiHold, db.aiBudget, db.rateLimit, db.staffSwitch, db.moderationNotice] as { deleteMany(): Promise<unknown> }[]) await table.deleteMany();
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
    expect([await reads(kind, id), await cards(id), await told(id)]).toMatchObject([BAD, [{ decision: "changed" }, { kind, wouldHide: true, hid: false, kept: null, decidedAt: null }], []]);
  });

  it("that is clearly bad is hidden everywhere with its words kept, and the next one ends that, with the looks off too", async () => {
    const { id } = await carded(kind, BAD), away = await reads(kind, id);
    expect(away).toEqual(kind === "name" ? STANDS_IN : "");
    expect(await cards(id)).toMatchObject([{ kind, personId: id, hid: true, wouldHide: true, kept: BAD }]);
    expect([await hid(kind, id), await told(id), await lines(id), await db.heldPost.count({ where: { postId: id } })])
      .toEqual(["waits", [["post_hidden", null]], [["system", "post.hide", "held", kind, { reason: "scam" }]], 0]);
    // Saving what stands in for it changes nothing.
    await save(kind, id, away);
    expect(await hid(kind, id)).toBe("waits");
    await turn("ai_looks", true);
    await save(kind, id, "Moss");
    expect([await reads(kind, id), await hid(kind, id), await cards(id)]).toMatchObject(["Moss", null, [{ decision: "changed", kept: null }]]);
  });

  it("that was hidden comes back when a person puts it back, and the same words are left alone after that", async () => {
    const { id, card } = await carded(kind, BAD);
    expect(await decide(card, { do: "put-back" })).toBe("done");
    expect([await reads(kind, id), await hid(kind, id), (await told(id)).at(-1)]).toEqual([BAD, null, ["post_back", null]]);
    expect(await cards(id)).toMatchObject([{ decision: "put_back", decidedById: "rae", kept: null }]);
    await save(kind, id, "Moss");
    await save(kind, id, BAD);
    await sweep();
    expect([asked.length, await reads(kind, id), (await cards(id)).length]).toEqual([1, BAD, 1]);
  });

  it.each<[string, string, LabelCall, string]>([["kept hidden", BAD, { do: "keep-hidden" }, "scam"], ["taken down", UNSURE, { do: "take-down", reason: "hateful" }, "hateful"]])("that is %s keeps its words and why until the next one", async (_, words, call, reason) => {
    const { id, card } = await carded(kind, words);
    expect(await decide(card, call)).toBe("done");
    expect([await reads(kind, id), await hid(kind, id), (await told(id)).at(-1)]).toEqual([kind === "name" ? STANDS_IN : "", "down", ["message_taken_down", reason]]);
    expect(await cards(id)).toMatchObject([{ kept: words, reason, decidedById: "rae" }]);
    expect((await lines(id)).at(-1)).toEqual(["person", call.do === "take-down" ? "report.post.take_down" : "held.keep_hidden", "held", kind, { reason }]);
    // It is decided, so nobody decides on it again.
    expect(await decide(card, { do: "put-back" })).toBe("gone");
    await save(kind, id, "Moss");
    expect([await reads(kind, id), await hid(kind, id), (await cards(id))[0]!.kept]).toEqual(["Moss", null, null]);
  });

  it("stays up when a person leaves it up, and nobody is told", async () => {
    const { id, card } = await carded(kind, UNSURE);
    expect(await decide(card, { do: "leave-up" })).toBe("done");
    expect([await reads(kind, id), await told(id), await cards(id)]).toMatchObject([UNSURE, [], [{ decision: "left_up", kept: null }]]);
  });

  it("is never decided on by its writer, once it changed, or as if it were hidden when it is up", async () => {
    const up = await carded(kind, UNSURE), away = await carded(kind, BAD);
    expect([await decide(up.card, { do: "put-back" }), await decide(up.card, { do: "keep-hidden" }), await decide(away.card, { do: "leave-up" })]).toEqual(["gone", "gone", "gone"]);
    await save(kind, up.id, "Moss");
    expect(await decide(up.card, { do: "take-down", reason: "other" })).toBe("gone");
    expect([await reads(kind, up.id), await hid(kind, away.id)]).toEqual(["Moss", "waits"]);
    const { id } = await db.aiFlag.create({ data: { kind, thingId: "rae", personId: "rae", reason: "scam", wouldHide: false, at: now() } });
    expect([await decide(id, { do: "take-down", reason: "other" }), await reads("name", "rae")]).toEqual(["own", "Rae"]);
  });
});

it("never hides an address, and closes its card once a person has looked or there is a new one", async () => {
  const id = await person();
  await rename(id, "Pebble", "free-coins");
  await sweep(BAD);
  expect([asked.map(({ wrote }) => wrote), (await pageOf(id)).handle, await told(id)]).toEqual([["free-coins"], "free-coins", []]);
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
  expect([await db.childSafetyCase.count({ where: { subjectId: id } }), (await pageOf(id)).handle, await told(id)]).toEqual([1, "moss", []]);
});

it("keeps the words of a hidden one for 90 days, and for as long as somebody waits for a second look at it", async () => {
  const { id, card } = await carded("name", UNSURE);
  expect(await decide(card, { do: "take-down", reason: "scam" })).toBe("done");
  const ask = await db.appeal.create({ data: { userId: id, subjectKind: "name", subjectId: card, words: "It's my real name.", askedAt: now() } });
  clock.advance(91 * 86_400_000);
  await sweep();
  expect(await cards(id)).toMatchObject([{ kept: UNSURE }]);
  await db.appeal.update({ where: { id: ask.id }, data: { decision: "kept", decidedAt: now(), decidedById: "rae", why: "It sells something." } });
  await sweep();
  expect([await cards(id), await reads("name", id)]).toEqual([[], STANDS_IN]);
});

it("gives one person ten paid looks a day at these and the free checker for the rest, with no card about them", async () => {
  const id = await person();
  await db.rateLimit.create({ data: { id: "labels-of-today", key: "api:look:label:2026-12-23:" + id, count: 9, lastRequest: BigInt(clock.epochMs()) } });
  await save("name", id, "Moss");
  await sweep();
  await save("line", id, "I like moss");
  await sweep();
  expect([asked.length, glanced.length, await cards(id)]).toEqual([1, 1, []]);
});

it("lists each of them in Held with its own words, those our AI is sure of first", async () => {
  const line = await carded("line", UNSURE), name = await carded("name", BAD);
  const event = { params: {}, locals: { root: { files: new MemoryFileStore(), play: {} }, viewer: { userId: "rae" }, staff: { userId: "rae", job: "checker", ticks: [] } } } as never;
  const { flagged } = await inside(() => staffLoad(event, "reports", access => heldQueue(access, new URL("https://example.test/staff/held"))));
  const account = "/staff/accounts/";
  expect(flagged).toMatchObject({ posts: [], floods: [], more: false, labels: [
    { id: name.card, kind: "name", userId: name.id, words: BAD, hidden: true, account: account + name.id, ai: { state: "sure", saw: "scam" }, own: null },
    { id: line.card, kind: "line", userId: line.id, words: UNSURE, hidden: false, account: account + line.id, ai: { state: "unsure", saw: "scam" }, own: null },
  ] });
});
