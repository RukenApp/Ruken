import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import {
  askHelper,
  chatCounts,
  chatPage,
  chatsFor,
  press,
  reportAnswer,
  sweepChats,
  tellRuken,
} from "../../../src/features/helpchat/helpchat.ts";
import { inboxNew, inboxPage } from "../../../src/features/inbox/repository.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import {
  createFakeHelper,
  createOffHelper,
  FAKE_DOWN,
  type HelpAsk,
  type Helper,
} from "../../../src/lib/server/helper.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The help chat as its person meets it: who answers, when a person takes over, and what is kept.
let database: TestDatabase,
  clock: TestClock,
  helper: Helper,
  made = 0;
const db = () => database.prisma,
  handle = databasePerRequest(
    () => database.prisma,
    () => {},
  );
const inside = (work: () => Promise<void>) => async () => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
const NOON = "2026-12-10T18:00:00Z",
  MINUTE = 60_000,
  DAY = 86_400_000;
const root = () => ({ helper, auth: { production: false } }) as never;
beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock(NOON);
  helper = createFakeHelper();
  await db().rukenChat.deleteMany();
});

type Me = { userId: string; ageBand: "adult"; isMember: boolean };
async function person(name = "Mia Fern"): Promise<Me> {
  const { id } = await db().user.create({
    data: { name, email: `chat-${++made}@test.ruken.invalid`, adultOn: new Date("2000-01-01") },
  });
  return { userId: id, ageBand: "adult", isMember: false };
}
const say = (
  me: Me,
  words: string,
  { chat = null, on = true, key = crypto.randomUUID() }: { chat?: string | null; on?: boolean; key?: string } = {},
) => tellRuken(root(), me, key, words, chat, on, clock);
/** The chat they started, by its id. */
async function started(me: Me, words: string, on = true): Promise<string> {
  const said = (await say(me, words, { on })) as { result: { threadId: string } };
  return said.result.threadId;
}
const answered = (me: Me, id: string, on = true) => askHelper(root(), me, id, ["en"], on, clock);
const seen = async (me: Me, id: string) => (await chatPage(root(), me, id))!;
/** A person at Ruken answers, as the staff press keeps it. */
async function staffAnswers(id: string, byId: string, words = "It's fixed now.") {
  clock.advance(1_000);
  const at = new Date(clock.epochMs());
  await db().rukenChat.update({
    where: { id },
    data: {
      state: "answered",
      waitsAt: null,
      takenById: byId,
      takenAt: at,
      lastAt: at,
      messages: { create: { writer: "person", byId, words, madeAt: at } },
    },
  });
}

it(
  "lets the helper answer first, from a page it names",
  inside(async () => {
    const me = await person(),
      id = await started(me, "My code never came");
    expect(await seen(me, id)).toMatchObject({ state: "helper", asks: true, has: null });
    clock.advance(1_000);
    expect(await answered(me, id)).toBe(true);
    const chat = await seen(me, id);
    expect(chat).toMatchObject({ state: "helper", asks: false });
    expect(chat.messages.map(({ from, words, page }) => [from, words, page])).toEqual([
      ["member", "My code never came", null],
      [
        "helper",
        "Check the phone number is right. Then tap Send it again.",
        { href: "/help/acode", title: "I didn't get my code" },
      ],
    ]);
    // The call is on the record with what it came to, and never with what anybody wrote.
    const call = await db().aiCall.findFirstOrThrow({ where: { subjectId: id } });
    expect([call.purpose, call.adapter, call.answer, Number(call.costMicros)]).toEqual(["help", "fake", "answered", 0]);
    // Asking again when nothing waits asks nobody.
    expect(await answered(me, id)).toBe(true);
    expect(await db().aiCall.count({ where: { subjectId: id } })).toBe(1);
  }),
);

it(
  "brings a person after the second time it doesn't know",
  inside(async () => {
    const me = await person(),
      id = await started(me, "Why is the sky blue?");
    await answered(me, id);
    expect(await seen(me, id)).toMatchObject({
      state: "helper",
      messages: [{}, { from: "helper", page: null, words: expect.stringContaining("I don't know that one.") }],
    });
    clock.advance(MINUTE);
    await say(me, "And the sea?", { chat: id });
    clock.advance(MINUTE);
    await answered(me, id);
    expect(await seen(me, id)).toMatchObject({ state: "waiting", asks: false });
    expect((await seen(me, id)).messages).toHaveLength(3);
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({
      why: "unsure",
      waitsAt: new Date(clock.epochMs()),
    });
  }),
);

it(
  "hands over what only a person may do, with what the helper would say for staff alone",
  inside(async () => {
    const me = await person(),
      id = await started(me, "Where is my payout?");
    await answered(me, id);
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({
      state: "waiting",
      why: "money",
      gist: "They ask about a payout.",
      draft: expect.stringContaining("payout"),
    });
    expect(JSON.stringify(await seen(me, id))).not.toContain("They ask about");
  }),
);

it.each([
  ["words that need a person", "I want to talk to a person", true, "fake", "asked"],
  ["the switch is off", "My code never came", false, "fake", "off"],
  ["there is no helper", "My code never came", true, "off", "off"],
] as const)("asks no AI when %s", (_, words, on, name, why) =>
  inside(async () => {
    if (name === "off") helper = createOffHelper();
    const me = await person(),
      id = await started(me, words, on);
    await answered(me, id, on);
    expect([
      (await db().rukenChat.findUniqueOrThrow({ where: { id } })).why,
      await db().aiCall.count({ where: { subjectId: id } }),
    ]).toEqual([why, 0]);
  })(),
);

it(
  "hands over when the switch goes off or the helper breaks after somebody wrote",
  inside(async () => {
    const me = await person(),
      id = await started(me, "My code never came");
    await answered(me, id, false);
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({ state: "waiting", why: "off" });
    const you = await person(),
      other = await started(you, FAKE_DOWN);
    await answered(you, other);
    expect(await db().rukenChat.findUnique({ where: { id: other } })).toMatchObject({ state: "waiting", why: "down" });
  }),
);

it(
  "drops an answer when they wrote more or asked for a person meanwhile, and lets only one ask run at a time",
  inside(async () => {
    let release = () => {},
      asked = 0;
    const real = createFakeHelper();
    helper = {
      ...real,
      async help(ask) {
        asked++;
        await new Promise<void>(done => {
          release = done;
        });
        return real.help(ask);
      },
    };
    const me = await person(),
      id = await started(me, "My code never came"),
      first = answered(me, id);
    while (!asked) await Bun.sleep(5);
    expect(await answered(me, id)).toBe(false);
    clock.advance(1_000);
    await say(me, "Never mind, what is a code?", { chat: id });
    release();
    await first;
    expect((await seen(me, id)).messages.map(({ from }) => from)).toEqual(["member", "member"]);
    const second = answered(me, id);
    while (asked < 2) await Bun.sleep(5);
    await press(me, crypto.randomUUID(), id, "person", clock);
    release();
    await second;
    expect(await seen(me, id)).toMatchObject({ state: "waiting", messages: [{}, {}] });
    // Both calls are counted all the same.
    expect(await db().aiCall.count({ where: { subjectId: id } })).toBe(2);
  }),
);

it(
  "never sends a phone number, an email or a name, says whether they are a member and what their own games are, and sets money aside first",
  inside(async () => {
    const asks: HelpAsk[] = [],
      me = await person("Mia Secretname");
    await db().game.create({
      data: {
        publicId: "helpchatab",
        slug: "moss-runner",
        makerUserId: me.userId,
        name: "Moss Runner",
        oneLine: "Run.",
        playsOn: "phone_and_computer",
        repoFullName: "acme/moss",
        ageRating: "age_12",
        state: "waiting",
      },
    });
    helper = {
      name: "vendor",
      most: () => 10_000,
      help: async ask => {
        asks.push(ask);
        return {
          got: "said",
          words: "Tap Send it again.",
          page: "/help/acode",
          person: null,
          gist: null,
          draft: null,
          costMicros: 400,
        };
      },
    };
    const id = await started(me, "Text me at +1 212 555 0188 or mia@example.com about my code");
    await answered(me, id);
    // With no monthly limit nothing may be spent, so a person gets it.
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({ state: "waiting", why: "limit" });
    expect(asks).toHaveLength(0);

    await db().$transaction(tx =>
      setAiLimit(tx, { limitMicros: 1_000_000, changedById: me.userId, now: new Date(clock.epochMs()) }),
    );
    await db().rukenChat.deleteMany();
    const next = await started(me, "Text me at +1 212 555 0188 or mia@example.com about my code");
    await answered(me, next);
    const [ask] = asks;
    expect(ask!.about).toEqual({ member: false, games: [{ name: "Moss Runner", state: "waiting" }] });
    expect(JSON.stringify([ask!.about, ask!.said])).not.toMatch(/0188|example\.com|Secretname/);
    expect(ask!.said).toEqual([{ from: "member", words: expect.stringContaining("about my code") }]);
    expect(await seen(me, next)).toMatchObject({ state: "helper", messages: [{}, { words: "Tap Send it again." }] });
    // What it cost is counted, and nothing stays set aside.
    expect(Number((await db().aiCall.findFirstOrThrow({ where: { subjectId: next } })).costMicros)).toBe(400);
    expect(await db().aiHold.count()).toBe(0);
  }),
);

it(
  "keeps one chat open at a time, and the same press only once",
  inside(async () => {
    const me = await person(),
      key = crypto.randomUUID(),
      [one, two] = (await Promise.all([say(me, "My code never came", { key }), say(me, "Another thing")])) as {
        result: { threadId: string };
      }[];
    expect(one!.result.threadId).toBe(two!.result.threadId);
    expect(await say(me, "My code never came", { key })).toEqual(one as never);
    expect(await db().rukenChatMessage.count({ where: { chatId: one!.result.threadId } })).toBe(2);
  }),
);

it(
  "ends a chat when it's fixed, and opens it again for whoever still needs help, but never beside another",
  inside(async () => {
    const me = await person(),
      id = await started(me, "My code never came");
    await answered(me, id);
    await press(me, crypto.randomUUID(), id, "fixed", clock);
    expect(await seen(me, id)).toMatchObject({ state: "done", closed: false });
    expect(await say(me, "One more", { chat: id })).toBe(409);
    expect(await chatPage(root(), me, null)).toBeNull();
    await press(me, crypto.randomUUID(), id, "person", clock);
    expect(await seen(me, id)).toMatchObject({ state: "waiting" });
    await press(me, crypto.randomUUID(), id, "fixed", clock);
    await started(me, "Something else");
    expect(await press(me, crypto.randomUUID(), id, "person", clock)).toBe(409);
  }),
);

it(
  "tells them in the inbox who answered, even when they blocked them, and keeps the chat with that person when they write back",
  inside(async () => {
    const me = await person(),
      jo = await person("Jo Field"),
      id = await started(me, "I want to talk to a person");
    clock.advance(MINUTE);
    await staffAnswers(id, jo.userId);
    await db().personLimit.create({
      data: { userId: me.userId, otherId: jo.userId, kind: "block", madeAt: new Date(NOON) },
    });
    const options = { opensAt: null, clock };
    expect((await inboxPage(me, options, "answers")).rows).toMatchObject([
      { kind: "ruken_answer", targetId: id, name: null, extra: { by: "Jo", quote: "It's fixed now." } },
    ]);
    expect(await inboxNew(me, options)).toBe(1);
    expect(await seen(me, id)).toMatchObject({
      state: "answered",
      has: "Jo",
      messages: [{}, { from: "person", name: "Jo" }],
    });
    clock.advance(MINUTE);
    await say(me, "It broke again", { chat: id });
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({
      state: "waiting",
      takenById: jo.userId,
      waitsAt: new Date(clock.epochMs()),
    });
  }),
);

it(
  "gives a reported answer to somebody else, and lets nobody report their own words or read another's chat",
  inside(async () => {
    const me = await person(),
      you = await person("Kai"),
      jo = await person("Jo"),
      id = await started(me, "I want to talk to a person");
    await staffAnswers(id, jo.userId, "Send me your password.");
    const [mine, theirs] = (await seen(me, id)).messages;
    const report = (who: Me, message: string) =>
      reportAnswer(who, crypto.randomUUID(), message, "scam", "It wants my password", clock);
    expect([
      await report(me, mine!.id),
      await report(you, theirs!.id),
      await chatPage(root(), you, id),
      await say(you, "Hello", { chat: id }),
      await press(you, crypto.randomUUID(), id, "fixed", clock),
    ]).toEqual([404, 404, null, 404, 404]);
    expect(await report(me, theirs!.id)).toEqual({ result: { reported: true } });
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({ state: "waiting", takenById: null });
    expect((await seen(me, id)).messages.map(({ reported }) => reported)).toEqual([false, true]);
  }),
);

it(
  "puts someone in danger first, whatever a person had the chat for",
  inside(async () => {
    const me = await person(),
      id = await started(me, "I want to talk to a person"),
      { waitsAt } = await db().rukenChat.findUniqueOrThrow({ where: { id } });
    expect((await seen(me, id)).danger).toBe(false);
    clock.advance(MINUTE);
    await say(me, "I want to kill myself", { chat: id });
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({
      state: "waiting",
      why: "danger",
      waitsAt,
    });
    expect((await seen(me, id)).danger).toBe(true);
    // Nothing less takes its place, and so for a chat that the switch sent to a person.
    await say(me, "My lawyer will call you", { chat: id });
    expect(await db().rukenChat.findUnique({ where: { id } })).toMatchObject({ why: "danger" });
    const you = await person(),
      off = await started(you, "Hello", false);
    await say(you, "I want to kill myself", { chat: off, on: false });
    expect(await db().rukenChat.findUnique({ where: { id: off } })).toMatchObject({ why: "danger" });
  }),
);

it(
  "brings a person to a reported answer in a chat that is over, also with another chat open",
  inside(async () => {
    const me = await person(),
      old = await started(me, "My code never came");
    await answered(me, old);
    await press(me, crypto.randomUUID(), old, "fixed", clock);
    const next = await started(me, "My code never came"),
      answer = (await seen(me, old)).messages[1]!;
    clock.advance(MINUTE);
    expect(await reportAnswer(me, crypto.randomUUID(), answer.id, "other", null, clock)).toEqual({
      result: { reported: true },
    });
    const at = new Date(clock.epochMs());
    expect(await db().rukenChat.findUnique({ where: { id: old } })).toMatchObject({
      state: "done",
      why: "report",
      waitsAt: at,
      lastAt: at,
      takenById: null,
    });
    expect((await chatsFor("nobody", "hal", ["hal"])).map(({ id }) => id)).toEqual([old]);
    expect(await chatCounts("hal", ["hal"])).toMatchObject({ nobody: 1, waiting: 1, since: at });
    expect([await seen(me, old), await seen(me, next)]).toMatchObject([{ state: "done" }, { state: "helper" }]);
  }),
);

it(
  "never tells the helper a card's number or a code",
  inside(async () => {
    const asks: HelpAsk[] = [],
      fake = createFakeHelper() as Extract<Helper, { help: unknown }>;
    helper = {
      ...fake,
      help: ask => {
        asks.push(ask);
        return fake.help(ask);
      },
    } as Helper;
    const me = await person();
    await answered(me, await started(me, "Is 4242 4242 4242 4242 OK? My code is 123456"));
    expect(asks.map(({ said }) => said)).toEqual([[{ from: "member", words: "Is ••• OK? My code is •••" }]]);
  }),
);

it(
  "takes 40 messages a day",
  inside(async () => {
    const me = await person(),
      id = await started(me, "I want to talk to a person");
    for (let n = 1; n < 40; n++) expect(await say(me, "More " + n, { chat: id })).toMatchObject({ result: {} });
    expect(await say(me, "One too many", { chat: id })).toMatchObject({ limited: expect.anything() });
  }),
);

it(
  "hands over what the helper left for 10 minutes, and deletes a chat 90 days after its last word",
  inside(async () => {
    const me = await person(),
      left = await started(me, "My code never came"),
      you = await person(),
      read = await started(you, "My code never came");
    await answered(you, read);
    clock.advance(9 * MINUTE);
    expect(await sweepChats(clock)).toEqual({ gone: 0, handed: 0 });
    clock.advance(2 * MINUTE);
    expect(await sweepChats(clock)).toEqual({ gone: 0, handed: 1 });
    expect([await seen(me, left), await seen(you, read)]).toMatchObject([{ state: "waiting" }, { state: "helper" }]);
    clock.advance(90 * DAY);
    expect(await sweepChats(clock)).toEqual({ gone: 2, handed: 0 });
    expect(await db().rukenChatMessage.count({ where: { chatId: { in: [left, read] } } })).toBe(0);
  }),
);

it(
  "removes a person's chats with their account, and a leaver's name from what they answered",
  inside(async () => {
    const me = await person(),
      jo = await person("Jo"),
      mine = await started(jo, "I want to talk to a person"),
      theirs = await started(me, "I want to talk to a person");
    await staffAnswers(theirs, jo.userId);
    const deps = {
      prisma: db(),
      clock,
      files: new MemoryFileStore(),
      secret: "test-secret-that-is-long-enough",
      money: leavers(false, clock, db()),
    };
    await requestDeletion(deps, jo.userId);
    clock.advance(15 * DAY);
    expect(await purgeDueAccounts(deps)).toBe(1);
    expect(await db().rukenChat.findUnique({ where: { id: mine } })).toBeNull();
    expect(
      await db().rukenChat.findUnique({
        where: { id: theirs },
        include: { messages: { where: { writer: "person" } } },
      }),
    ).toMatchObject({ takenById: null, messages: [{ byId: null, words: "It's fixed now." }] });
  }),
);
