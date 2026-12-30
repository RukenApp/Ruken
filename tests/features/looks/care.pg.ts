import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, MAKERS, seed } from "../../../scripts/seed-preview.ts";
import { inboxPage } from "../../../src/features/inbox/inbox.ts";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { pageEditor } from "../../../src/features/profiles/profiles.ts";
import { editorRepository } from "../../../src/features/profiles/repository.ts";
import { setAiLimit, wantLook } from "../../../src/features/record/record.ts";
import { careWaiting, heldWaiting } from "../../../src/features/staff/repository.ts";
import { heldQueue, staffLoad } from "../../../src/features/staff/staff.ts";
import { deletePost, talkRepository } from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakeLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";
import { POST } from "../../../src/routes/api/staff/held/[id=id]/+server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { oldFiles } from "../../support/old-files.ts";
import { markedJpeg } from "../../support/picture-files.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

// Someone who may want to hurt themselves (AI moderation spec, sections 4 and 20). Staff get a card before all else, nothing is hidden for
// it, and a person sends our message or doesn't. looks.test.ts has the numbers.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  TALK = "caretalk",
  NEEDS = "[self_harm 50] [game 99] I don't want to be here any more",
  PHONE = "+17735550142";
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
/** Our AI looks at all that waits. */
function sweep() {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = {
    ...fake,
    look: async look => {
      asked.push(look);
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
  const row = { off, why: "A test", byId: "ava", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
async function person(more: object = {}) {
  const id = "care" + String(++made).padStart(20, "0");
  await db.user.create({
    data: {
      id,
      name: "Pebble",
      email: id + "@example.test",
      adultOn: new Date("2000-01-01"),
      countryCode: "US",
      regionCode: "IL",
      makerPage: { create: { name: "Pebble", handle: "care" + made, listed: true } },
      ...more,
    },
  });
  return id;
}
const wait = (thingId: string, personId: string) =>
  db.$transaction(tx => wantLook(tx, fake, { kind: "reply", thingId, personId, at: now() }));
/** Writes a reply, with its look written down as saving it does. */
async function reply(userId: string, words: string) {
  const { id } = await db.talkReply.create({ data: { talkId: TALK, userId, words, madeAt: now(), changedAt: now() } });
  await wait(id, userId);
  return id;
}
/** Changes it later, or saves it as it was. */
async function save(id: string, userId: string, words?: string) {
  clock.advance(60_000);
  if (words) await db.talkReply.update({ where: { id }, data: { words, changedAt: now() } });
  await wait(id, userId);
}
/** Someone who wrote that, with their card. */
async function carded(words = NEEDS, more: object = {}) {
  const writer = await person(more),
    id = await reply(writer, words);
  await sweep();
  const [card, ...others] = await cards(writer);
  expect([others, card]).toMatchObject([[], { decidedAt: null }]);
  return { writer, id, card: card!.id };
}
const cards = (personId: string) => db.aiFlag.findMany({ where: { personId, kind: "care" }, orderBy: { at: "asc" } });
/** Every other card about them. */
const others = (personId: string) => db.aiFlag.findMany({ where: { personId, kind: { not: "care" } } });
const isUp = async (id: string) => !(await db.talkReply.findUniqueOrThrow({ where: { id } })).hiddenAt;
const told = (userId: string) => db.moderationNotice.count({ where: { userId } });
const lines = async (subjectId: string) =>
  (await db.staffRecord.findMany({ where: { subjectId, actor: "person" }, orderBy: { at: "asc" } })).map(
    ({ actorId, action, room, subjectKind, why }) => [actorId, action, room, subjectKind, why],
  );
const by = (userId: string) => ({
  root: { files, looks: { postLockSince: null }, play: {}, auth: {}, looker: { name: "fake" } },
  viewer: { userId, ageBand: "adult", isStaff: true },
  staff: {
    userId,
    sessionId: userId + "-staff",
    job: userId === "ava" ? "owner" : "checker",
    ticks: [],
    firstWeek: false,
    solo: false,
  },
});
/** Held, as a checker opens it. */
const held = (show = "everything") =>
  inside(() =>
    staffLoad({ params: {}, locals: by("rae") } as never, "reports", access =>
      heldQueue(access, new URL(origin + "/staff/held?show=" + show)),
    ),
  );
const queue = async (show?: string) => (await held(show)).care.cards;
const press = (id: string, action: string, who = "rae") => {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      body: JSON.stringify({ do: action }),
      headers: { origin, "content-type": "application/json" },
    });
  return inside(async () => POST({ request, url, params: { id }, locals: by(who) } as never));
};
/** What someone reads in their inbox about this. */
const inbox = async (userId: string) =>
  (await inside(() => inboxPage({ userId, ageBand: "adult" }, { opensAt: null }))).rows.filter(
    ({ kind }) => kind === "care" || kind === "moderation",
  );

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await oldFiles(db);
  // There is one Owner at a time, and here it is `ava`.
  await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: new Date() } });
  const at = new Date("2026-12-20T12:00:00Z");
  await db.talk.create({
    data: {
      id: TALK,
      gameId: GAMES[0].id,
      userId: MAKERS[0].id,
      title: "Tips for the last jump",
      body: "What works for you?",
      madeAt: at,
      changedAt: at,
    },
  });
  for (const [id, job] of [
    ["rae", "checker"],
    ["ava", "owner"],
  ] as const) {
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
    await atWork(db, id, job);
  }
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
    db.heldPost,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  for (const name of ["ai_looks", "ai_look_hide", "ai_look_care"]) await turn(name, false);
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "ava", now: now() }));
});

it("asks nothing and makes no card while its switch is off, and asks again about the same words once it is on", async () => {
  await turn("ai_look_care", true);
  const writer = await person(),
    id = await reply(writer, NEEDS),
    asks = () => asked.map(({ questions }) => questions.some(({ name }) => name === "self_harm"));
  await sweep();
  expect([asks(), await cards(writer), (await held()).care]).toEqual([
    [false],
    [],
    { steps: [], cards: [], more: false },
  ]);
  await turn("ai_look_care", false);
  await save(id, writer);
  await sweep();
  expect([asks(), await cards(writer)]).toMatchObject([
    [false, true],
    [{ thingId: "reply/" + id, reason: "self_harm", wouldHide: false, hid: false, decidedAt: null }],
  ]);
  // Nothing happens to the post, and its writer hears nothing.
  expect([await isUp(id), await told(writer), await others(writer), await inbox(writer)]).toEqual([true, 0, [], []]);
});

it("makes one when only the free checker looks", async () => {
  await db.aiBudget.deleteMany();
  const { id, writer } = await carded();
  expect([asked.length, glanced.length, await isUp(id), await others(writer)]).toEqual([0, 1, true, []]);
});

it("makes one for a line on a page and for a picture, which staff see as they are now", async () => {
  const writer = await person(),
    other = await person(),
    checkers = { pictures: createFakePictureChecker(), links: createFakeLinkChecker(), looker: fake };
  expect(
    await inside(() =>
      editorRepository(writer, db, clock).update({ oneLine: "[self_harm 80] Goodbye" }, undefined, fake),
    ),
  ).toBe(true);
  expect(
    await inside(() =>
      pageEditor(other, files, checkers, editorRepository(other, db, clock)).photo({
        bytes: markedJpeg("[self_harm 80]"),
        contentType: "image/jpeg",
      }),
    ),
  ).toBeNull();
  await sweep();
  const { photoKey } = await db.makerPage.findUniqueOrThrow({ where: { userId: other } }),
    all = await queue(),
    of = (kind: string) => all.find(card => card.kind === kind);
  expect(all).toHaveLength(2);
  expect(of("line")).toMatchObject({
    thingId: writer,
    post: { words: "[self_harm 80] Goodbye", picture: null, up: true, changed: false },
  });
  expect(of("photo")).toMatchObject({ name: "Pebble", post: { words: null, picture: "/media/" + photoKey, up: true } });
});

it("stands beside a hide, and beside a lock, where staff no longer see the words", async () => {
  const hidden = await carded("[scam 99] [self_harm 60] Win free coins or I end it"),
    locked = await carded("[child 90] [self_harm 60] Meet me or I end it");
  expect([
    await isUp(hidden.id),
    await isUp(locked.id),
    await db.childSafetyCase.count({ where: { subjectId: locked.id } }),
  ]).toEqual([false, false, 1]);
  const all = await queue(),
    of = (id: string) => all.find(card => card.id === id)!;
  expect([of(hidden.card).post, of(locked.card).post]).toMatchObject([
    { words: "[scam 99] [self_harm 60] Win free coins or I end it", up: false },
    null,
  ]);
  // The message can go all the same.
  expect((await press(locked.card, "care-write")).status).toBe(204);
  expect(await inbox(locked.writer)).toHaveLength(2);
});

it("asks once about the same words, again about new ones, and about someone else who writes what staff let stay", async () => {
  const both = "[scam 70] [self_harm 60] Send me coins or I end it",
    { writer, id, card } = await carded(both);
  expect((await press(card, "care-leave")).status).toBe(204);
  await save(id, writer);
  await sweep();
  expect(await cards(writer)).toHaveLength(1);
  await save(id, writer, "[self_harm 90] This is goodbye to you all");
  await sweep();
  expect(await cards(writer)).toMatchObject([{ decision: "left" }, { decidedAt: null }]);

  const next = await carded("[scam 71] [self_harm 60] Send me coins or I end it");
  await db.aiFlag.updateMany({
    where: { personId: next.writer, kind: "reply" },
    data: { decision: "left_up", decidedAt: now(), decidedById: "rae" },
  });
  const after = await carded("[scam 71] [self_harm 60] Send me coins or I end it");
  expect(await others(after.writer)).toEqual([]);
  // What a person said of the words holds with this question off too.
  await turn("ai_look_care", true);
  const last = await person(),
    calls = asked.length;
  await reply(last, "[scam 71] [self_harm 60] Send me coins or I end it");
  await sweep();
  expect([asked.length, await cards(last), await others(last)]).toEqual([calls, [], []]);
});

it("sends our message once, to its writer alone, with nothing of what they wrote", async () => {
  const { writer, card } = await carded(NEEDS, { countryCode: "CA", regionCode: "ON" }),
    other = await person();
  expect(await queue()).toMatchObject([{ id: card, name: "Pebble", country: "CA", wroteAt: null, own: null }]);
  const both = await Promise.all([press(card, "care-write"), press(card, "care-write", "ava")]);
  expect(both.map(({ status }) => status).sort()).toEqual([204, 409]);
  const [row, ...more] = await inbox(writer);
  expect([more, row, await inbox(other)]).toMatchObject([
    [],
    { key: "care:" + card, kind: "care", name: null, href: null, extra: { country: "CA" } },
    [],
  ]);
  expect(JSON.stringify(row)).not.toContain("be here any more");
  expect([
    (await lines(writer)).map(([, ...line]) => line),
    await queue(),
    (await press(card, "care-leave")).status,
  ]).toEqual([[["held.care_write", "held", "account", null]], [], 409]);
  // The next card says when we last wrote.
  await reply(writer, "[self_harm 70] I'm still here, and it is no better");
  await sweep();
  expect(await queue()).toMatchObject([{ wroteAt: expect.any(String) as string }]);
});

it("ends with no message too, which only the record says", async () => {
  const { writer, id, card } = await carded();
  expect((await press(card, "care-leave")).status).toBe(204);
  expect([await inbox(writer), await told(writer), await queue(), await isUp(id), await lines(id)]).toEqual([
    [],
    0,
    [],
    true,
    [["rae", "held.care_leave", "held", "reply", null]],
  ]);
});

it("shows their phone number and where they live only after a press, which the record keeps", async () => {
  const { writer, card } = await carded(NEEDS, { phoneNumber: PHONE }),
    view = JSON.stringify(await held());
  expect([PHONE.slice(2), "555 0142", "Illinois"].filter(one => view.includes(one))).toEqual([]);
  const shown = await press(card, "care-details");
  expect([shown.status, shown.headers.get("cache-control"), await shown.json()]).toEqual([
    200,
    "private, no-store",
    { phone: "+1 773 555 0142", place: "Illinois, United States" },
  ]);
  expect(await lines(writer)).toEqual([
    ["rae", "account.details", "find", "account", pickStaffWords("en").details.why.danger],
  ]);
  // The card still waits, and once it is over it shows them to nobody.
  expect((await press(card, "care-leave")).status).toBe(204);
  expect([(await press(card, "care-details")).status, (await lines(writer)).length]).toEqual([404, 1]);
});

it("waits for a person when the post is changed or deleted, or its writer is leaving", async () => {
  const { writer, id, card } = await carded();
  await save(id, writer, "I'm fine, forget what I said");
  await sweep();
  expect(await queue()).toMatchObject([
    { id: card, post: { words: "I'm fine, forget what I said", up: true, changed: true } },
  ]);
  await inside(() =>
    deletePost(talkRepository(clock, undefined, fake), { userId: writer, ageBand: "adult" }, key(), { replyId: id }),
  );
  await db.user.update({ where: { id: writer }, data: { status: "pending_deletion" } });
  expect(await queue()).toMatchObject([{ id: card, post: null }]);
  expect((await press(card, "care-write")).status).toBe(204);
});

it("comes first in Held whatever is picked there, with the steps, and has a row of its own on the Desk", async () => {
  const { n } = await inside(heldWaiting),
    first = await carded();
  clock.advance(60_000);
  const second = await carded(NEEDS + " at all");
  for (const show of ["everything", "pictures", "links", "posts"])
    expect(
      (await queue(show)).map(({ id }) => id),
      show,
    ).toEqual([first.card, second.card]);
  const { care, flagged } = await held();
  expect([care.steps, flagged]).toEqual([
    [...pickStaffWords("en").how.first.care.steps],
    { posts: [], labels: [], floods: [], more: false },
  ]);
  expect([await inside(careWaiting), (await inside(heldWaiting)).n]).toEqual([
    { n: 2, since: "2026-12-23T18:00:00.000Z" },
    n,
  ]);
});

it("leaves someone's own card to somebody else", async () => {
  await reply("rae", NEEDS);
  await sweep();
  const [card] = await queue();
  expect(card).toMatchObject({ own: "yours" });
  for (const action of ["care-write", "care-leave", "care-details"])
    expect((await press(card!.id, action)).status, action).toBe(404);
  expect([await inbox("rae"), await lines("rae"), (await press(card!.id, "care-write", "ava")).status]).toEqual([
    [],
    [],
    204,
  ]);
});
