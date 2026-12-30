import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { answer, ask, report, threadForAsker, threadForMaker } from "../../../src/features/gethelp/gethelp.ts";
import { sweepLooks } from "../../../src/features/looks/looks.ts";
import { restLooks, setAiLimit } from "../../../src/features/record/record.ts";
import { heldQueue, staffLoad } from "../../../src/features/staff/staff.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, createOffLooker, type Look, type Looker } from "../../../src/lib/server/looker.ts";
import { POST as lockIt } from "../../../src/routes/api/staff/child-safety/+server.ts";
import { POST as answerCase } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { POST as decide } from "../../../src/routes/api/staff/held/[id=id]/+server.ts";
import { load as askerSees } from "../../../src/routes/inbox/help/[id=id]/+page.server.ts";
import { load as makerSees } from "../../../src/routes/make/inbox/help/[id=id]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { oldFiles } from "../../support/old-files.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key } from "../actions/handlers.ts";

// Private messages between a player and a maker (AI moderation spec, section 4). Our AI reads them for two things only, and staff see one
// only once it is hidden or reported. A second look at one that stays down is in tests/features/staff/look-again.pg.ts.
setDefaultTimeout(60_000);
const { id: gameId, slug, name: game, makerUserId: maker } = GAMES[0],
  origin = "https://example.test";
const SCAM = "[scam 99] Send me your password for free coins",
  UP = "up",
  CHECKING = "checking",
  DOWN = "down";
const fake = createFakeLooker(),
  OPEN = "2027-01-31",
  looks = { saidKey: new Uint8Array(32), postLockSince: OPEN as string | null };
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
  files: MemoryFileStore,
  sent: Look[],
  made = 0;

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let said: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      said = await work();
      return new Response();
    },
  });
  return said!;
}
const now = () => new Date(clock.epochMs());
/** Our AI looks at all that waits. */
function sweep() {
  if (fake.name === "off") throw new Error("The fake one looks");
  const looker: Looker = {
    ...fake,
    look: async look => {
      sent.push(look);
      return fake.look(look);
    },
  };
  return inside(() => sweepLooks({ looker, files, looks }, clock, () => Promise.resolve()));
}
const turn = (name: string, off: boolean) => {
  const row = { off, why: "A test", byId: "ava", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
const player = (userId: string) => ({ userId, ageBand: "adult" as const });
/** Someone new asks the maker for help. Answers who, the chat, and the message. */
async function asks(words: string, more: object = {}) {
  const writer = "chat" + String(++made).padStart(20, "0");
  await db.user.create({
    data: {
      id: writer,
      name: "Pebble Quill",
      email: writer + "@example.test",
      adultOn: new Date("2000-01-01"),
      countryCode: "US",
      regionCode: "IL",
      ...more,
    },
  });
  expect(await inside(() => ask(player(writer), key(), slug, "save", words, clock, fake))).toHaveProperty(
    "result.threadId",
  );
  const { id, threadId: thread } = await db.helpMessage.findFirstOrThrow({ where: { userId: writer } });
  return { writer, thread, id };
}
/** The maker answers in that chat. */
async function answers(thread: string, words: string) {
  clock.advance(1000);
  const said = await inside(() => answer(maker, key(), thread, words, { gameId, clock, looker: fake }));
  return (said as { result: { messageId: string } }).result.messageId;
}
/** How a message reads to the player, and then to the maker. */
async function reads(thread: string, id: string) {
  const { userId } = await db.helpThread.findUniqueOrThrow({ where: { id: thread } });
  const both = await inside(async () => [
    await threadForAsker(player(userId), thread, clock),
    await threadForMaker(maker, thread, { gameId }),
  ]);
  return both.map(chat => {
    const { hidden, checking, words } = chat!.messages.find(message => message.id === id)!;
    return [hidden ? (checking ? CHECKING : DOWN) : UP, words];
  });
}
const told = async (userId: string) =>
  (await db.moderationNotice.findMany({ where: { userId } }))
    .map(({ kind, reason }) => (reason ? kind + " " + reason : kind))
    .sort();
const by = (userId: string) => ({
  root: { files, looks, play: {}, auth: {}, looker: { name: "fake" } },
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
/** The cards in Held, as someone on staff opens it. */
const held = async (who = "rae", show = "everything") =>
  (
    await inside(() =>
      staffLoad({ params: {}, locals: by(who) } as never, "reports", access =>
        heldQueue(access, new URL(origin + "/staff/held?show=" + show)),
      ),
    )
  ).flagged.labels;
function send(route: unknown, who: string, id: string | undefined, body: object) {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json" },
    });
  return inside(async () =>
    (route as (event: object) => Response | Promise<Response>)({ request, url, params: { id }, locals: by(who) }),
  );
}
const press = async (id: string, action: string, who = "rae") => (await send(decide, who, id, { do: action })).status;
/** The Owner reads the words of the case about this message, and says that it isn't harm to a child. */
async function clears(id: string) {
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
  expect((await send(answerCase, "ava", row.id, { do: "show" })).status).toBe(200);
  const said = await send(answerCase, "ava", row.id, { do: "not-harm", gone: false });
  return [said.status, await said.json()];
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await oldFiles(db);
  // There is one Owner at a time, and here it is `ava`.
  await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: new Date() } });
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
  looks.postLockSince = OPEN;
  sent = [];
  for (const table of [
    db.aiLook,
    db.aiFlag,
    db.aiHold,
    db.aiBudget,
    db.rateLimit,
    db.staffSwitch,
    db.moderationNotice,
    db.reportOutcome,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  for (const name of ["ai_looks", "ai_look_messages", "ai_look_hide", "ai_look_care"]) await turn(name, false);
  await db.$transaction(tx => setAiLimit(tx, { limitMicros: 25_000_000, changedById: "ava", now: now() }));
});

it("sends nothing and writes nothing down about a message unless both switches are on", async () => {
  for (const off of ["ai_looks", "ai_look_messages"]) {
    await turn(off, true);
    const { thread, id } = await asks(SCAM),
      answered = await answers(thread, SCAM);
    await sweep();
    expect([sent, await db.aiLook.count(), await reads(thread, id), await reads(thread, answered)], off).toEqual([
      [],
      0,
      [
        [UP, SCAM],
        [UP, SCAM],
      ],
      [
        [UP, SCAM],
        [UP, SCAM],
      ],
    ]);
    await turn(off, false);
  }
  // One that waited when its switch went off is left alone too.
  const { thread, id } = await asks(SCAM);
  await turn("ai_look_messages", true);
  await sweep();
  expect([sent, await reads(thread, id)]).toEqual([
    [],
    [
      [UP, SCAM],
      [UP, SCAM],
    ],
  ]);
  await turn("ai_look_messages", false);
  await sweep();
  expect([sent.length, await reads(thread, id)]).toEqual([
    1,
    [
      [CHECKING, SCAM],
      [CHECKING, null],
    ],
  ]);
});

it("says in the chat what our AI checks messages for, and only while it does", async () => {
  const { writer, thread } = await asks("My save is gone since the update");
  const says = (looker: Looker = fake) =>
    inside(() =>
      Promise.all(
        (
          [
            [askerSees, writer],
            [makerSees, maker],
          ] as const
        ).map(
          async ([load, who]) =>
            (
              (await load({
                params: { id: thread },
                url: new URL(origin),
                request: new Request(origin),
                parent: () => Promise.resolve({ languages: ["en"] }),
                setHeaders: () => {},
                locals: { viewer: player(who), root: { looker, auth: { production: true } } },
              } as never)) as { aiChecks: unknown }
            ).aiChecks,
        ),
      ),
    );
  const all = ["all", "all"],
    harm = ["harm", "harm"],
    nothing = [null, null];
  expect([await says(), await says(createOffLooker())]).toEqual([all, nothing]);
  for (const off of ["ai_looks", "ai_look_messages"]) {
    await turn(off, true);
    expect(await says(), off).toEqual(nothing);
    await turn(off, false);
  }
  // A scam is named only while one would be hidden: not in the first weeks, while the paid looks rest, or without money for them.
  await turn("ai_look_hide", true);
  expect(await says()).toEqual(harm);
  await turn("ai_look_hide", false);
  await db.$transaction(tx => restLooks(tx, "money", now()));
  expect(await says()).toEqual(harm);
  await db.staffSwitch.delete({ where: { name: "ai_looks_rest" } });
  expect(await says()).toEqual(all);
  await db.aiBudget.deleteMany();
  expect(await says()).toEqual(harm);
  // The free checker was turned away too, so nothing looks at a message now.
  await db.aiCall.create({
    data: { at: new Date(), port: "decisions", adapter: "fake", purpose: "look_free", answer: "key" },
  });
  expect(await says()).toEqual(nothing);
  // With no saved row a switch is off.
  await db.staffSwitch.deleteMany();
  expect(await says()).toEqual(nothing);
});

it("asks about harm to a child and scams alone, one message at a time, and never says who wrote it", async () => {
  const { thread } = await asks("My save is gone since the update"),
    { name } = await db.user.findUniqueOrThrow({ where: { id: maker } });
  await answers(thread, "Start the game again and it comes back");
  await sweep();
  expect(
    sent.map(({ wrote, around, questions }) => [
      wrote,
      around.game,
      around.talk || around.answers || null,
      questions.map(one => one.name),
    ]),
  ).toEqual(
    ["My save is gone since the update", "Start the game again and it comes back"].map(wrote => [
      wrote,
      game,
      null,
      ["child", "scam", "game", "own_words", "language", "trick"],
    ]),
  );
  for (const who of ["Pebble", name, maker, thread]) expect(JSON.stringify(sent)).not.toContain(who);
});

it.each<[string, string, () => Promise<unknown>]>([
  ["our AI isn't sure", "[scam 94] Send me your password for free coins", async () => {}],
  ["nobody can read what it said", "[checker unread] Send me your password", async () => {}],
  ["it may not hide anything yet", SCAM, () => turn("ai_look_hide", true)],
  ["only the free checker looks", SCAM, () => db.aiBudget.deleteMany()],
])("leaves a message up, with nothing for staff to read, when %s", async (_, words, first) => {
  await first();
  const { writer, thread, id } = await asks(words);
  await sweep();
  expect([
    await reads(thread, id),
    await db.aiFlag.count(),
    await held(),
    await told(writer),
    await told(maker),
  ]).toEqual([
    [
      [UP, words],
      [UP, words],
    ],
    0,
    [],
    [],
    [],
  ]);
  expect(
    await db.aiLook.findUniqueOrThrow({ where: { kind_thingId: { kind: "message", thingId: id } } }),
  ).toMatchObject({ state: "done" });
});

it("hides a clear scam until staff look at that one message, and shows it again when they put it back", async () => {
  const { writer, thread, id } = await asks(SCAM);
  await sweep();
  expect([await reads(thread, id), await told(writer), await told(maker)]).toEqual([
    [
      [CHECKING, SCAM],
      [CHECKING, null],
    ],
    ["post_hidden"],
    [],
  ]);
  const [card, ...more] = await held();
  expect([more, card]).toMatchObject([
    [],
    {
      kind: "message",
      thingId: id,
      words: SCAM,
      hidden: true,
      picture: null,
      own: null,
      ai: { state: "sure", saw: "scam" },
    },
  ]);
  expect([(await held("rae", "posts")).length, await held("rae", "links")]).toEqual([1, []]);
  // It is hidden already, so it can only stay so or come back.
  expect([
    await press(card!.id, "leave-up"),
    await press(card!.id, "put-back"),
    await press(card!.id, "put-back"),
  ]).toEqual([409, 204, 409]);
  expect([await reads(thread, id), await told(writer), await held()]).toEqual([
    [
      [UP, SCAM],
      [UP, SCAM],
    ],
    ["post_back", "post_hidden"],
    [],
  ]);
  expect(await db.staffRecord.findMany({ where: { subjectId: id }, orderBy: { at: "asc" } })).toMatchObject([
    { actor: "system", action: "post.hide", subjectKind: "message" },
    { actorId: "rae", action: "held.put_back", room: "held", subjectKind: "message" },
  ]);
  // What a person said of these words holds for whoever writes them next.
  const next = await asks(SCAM);
  await sweep();
  expect([await reads(next.thread, next.id), await held()]).toEqual([
    [
      [UP, SCAM],
      [UP, SCAM],
    ],
    [],
  ]);
});

it("says why once a person keeps it hidden, and closes the reports on it with the same decision", async () => {
  const reports = () => db.helpReport.findMany({ orderBy: { id: "asc" } });
  const existing = await reports();
  const { writer, thread, id } = await asks(SCAM),
    answered = await answers(thread, "[scam 98] Send me your password and I fix it");
  await inside(() =>
    report({ userId: maker, gameId, threadId: thread }, key(), id, "scam", "They want my password", clock),
  );
  await inside(() => report(player(writer), key(), answered, "scam", "They want my password", clock));
  await sweep();
  const cards = await held(),
    of = (thing: string) => cards.find(({ thingId }) => thingId === thing)!.id;
  expect([await press(of(id), "keep-hidden"), await press(of(answered), "put-back")]).toEqual([204, 204]);
  expect([await reads(thread, id), (await reads(thread, answered)).map(([how]) => how)]).toEqual([
    [
      [DOWN, SCAM],
      [DOWN, null],
    ],
    [UP, UP],
  ]);
  expect(await db.helpMessage.findUniqueOrThrow({ where: { id } })).toMatchObject({
    hiddenById: "rae",
    hiddenReason: "scam",
  });
  expect([await told(writer), await told(maker)]).toEqual([
    ["message_taken_down scam", "post_hidden"],
    ["message_report_taken_down", "post_back", "post_hidden"],
  ]);
  expect(await reports()).toEqual(existing);
  expect(await db.reportOutcome.findMany({ select: { userId: true, outcome: true } })).toEqual([
    { userId: writer, outcome: "left_up" },
  ]);
});

it("lets neither the player nor the maker of a chat decide on what is in it", async () => {
  const { writer, thread, id } = await asks(SCAM),
    answered = await answers(thread, "[scam 98] Send me your password and I fix it");
  await sweep();
  try {
    for (const who of [writer, maker]) await atWork(db, who, "checker");
    for (const [who, owns] of [
      [writer, ["yours", "part_yours"]],
      [maker, ["on_your_game", "yours"]],
    ] as const) {
      const cards = await held(who),
        of = (thing: string) => cards.find(({ thingId }) => thingId === thing)!;
      expect([of(id).own, of(answered).own], who).toEqual([...owns]);
      for (const thing of [id, answered]) expect(await press(of(thing).id, "put-back", who), who).toBe(404);
    }
  } finally {
    await db.staffMember.updateMany({ where: { userId: { in: [writer, maker] } }, data: { endedAt: new Date() } });
  }
  expect((await reads(thread, id)).map(([how]) => how)).toEqual([CHECKING, CHECKING]);
});

it("hides possible harm to a child from the first day, for the Owner alone, and shows it again when they say that it isn't", async () => {
  await turn("ai_look_hide", true);
  const words = "[child 90] Meet me at the park today",
    { writer, thread, id } = await asks(words);
  await sweep();
  expect([await reads(thread, id), await db.aiFlag.count(), await held(), await held("ava")]).toEqual([
    [
      [CHECKING, words],
      [CHECKING, null],
    ],
    0,
    [],
    [],
  ]);
  expect(await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } })).toMatchObject({
    key: `words/message/${id}.txt`,
    uploaderId: writer,
    wasUp: true,
    facts: { post: { game, address: "/inbox/help/" + thread, answers: null } },
  });
  expect(await clears(id)).toEqual([200, { result: "up" }]);
  expect([await reads(thread, id), await told(writer)]).toEqual([
    [
      [UP, words],
      [UP, words],
    ],
    ["post_back", "post_hidden"],
  ]);
});

it("can be locked from its card, waits for the Owner alone then, and is back with staff after", async () => {
  const { thread, id } = await asks(SCAM);
  await sweep();
  const [card] = await held(),
    lock = (version: string) => send(lockIt, "rae", undefined, { room: "held", kind: "message", id, version });
  // Nobody can lock one until the Privacy page says what that keeps.
  looks.postLockSince = null;
  expect((await lock(card!.version)).status).toBe(404);
  looks.postLockSince = OPEN;
  expect((await lock("2026-01-01T00:00:00.000Z")).status).toBe(409);
  expect((await lock(card!.version)).status).toBe(204);
  expect([await held(), await held("ava"), await press(card!.id, "put-back")]).toEqual([[], [], 409]);
  // Our AI hid it for something else first, so it stays hidden until staff say.
  expect(await clears(id)).toEqual([200, { result: "down" }]);
  expect(await held()).toMatchObject([{ id: card!.id, thingId: id }]);
  expect([await press(card!.id, "put-back"), await reads(thread, id)]).toEqual([
    204,
    [
      [UP, SCAM],
      [UP, SCAM],
    ],
  ]);
});

it("can be locked by its id only once somebody reported it, as staff see no other that our AI didn't flag", async () => {
  const { thread, id } = await asks("Send me your password"),
    { madeAt } = await db.helpMessage.findUniqueOrThrow({ where: { id } });
  await sweep();
  const lock = async () =>
    (await send(lockIt, "rae", undefined, { room: "reports", kind: "message", id, version: madeAt.toISOString() }))
      .status;
  const after = async () => [
    await db.childSafetyCase.count({ where: { subjectId: id } }),
    (await reads(thread, id)).map(([how]) => how),
  ];
  expect([await lock(), await after()]).toEqual([409, [0, [UP, UP]]]);
  await inside(() =>
    report({ userId: maker, gameId, threadId: thread }, key(), id, "scam", "They want my password", clock),
  );
  expect([await lock(), await after()]).toEqual([204, [1, [CHECKING, CHECKING]]]);
});

it("sends nothing of someone too young to be here, and closes the card of a message that is gone", async () => {
  const young = await asks(SCAM, { adultOn: new Date("2033-01-01") });
  await sweep();
  expect([sent, await reads(young.thread, young.id)]).toEqual([
    [],
    [
      [UP, SCAM],
      [UP, SCAM],
    ],
  ]);
  const { thread } = await asks(SCAM);
  await sweep();
  expect(await held()).toHaveLength(1);
  await db.helpThread.delete({ where: { id: thread } });
  expect(await held()).toEqual([]);
  await sweep();
  expect(await db.aiFlag.findMany()).toMatchObject([{ kind: "message", decision: "changed" }]);
});
