import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { moneyId, seedMoney } from "../../../scripts/seed-money.ts";
import { seed } from "../../../scripts/seed-preview.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { moneyHome, moneyNews } from "../../../src/features/money/store/news.ts";
import { askAboutLine, keepAnswer } from "../../../src/features/money/store/questions.ts";
import { answerShares, askForShares } from "../../../src/features/money/store/shares.ts";
import { StatementChanged } from "../../../src/features/money/store/statements.ts";
import { appendRecord } from "../../../src/features/record/record.ts";
import { load as home } from "../../../src/routes/studio/+page.server.ts";
import { load as inbox } from "../../../src/routes/make/inbox/+page.server.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { aStatement } from "../../support/statement.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What the Studio inbox tells someone about money, on the seed's books: August and September are final, and there is someone for each
// thing that stops a pay. The tests that change something are last.

let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  // These statements use the original split before Lantern set up a creator pool.
  await seed(db as unknown as PrismaClient, false, undefined, seedMoney);
}, 120_000);
afterAll(async () => {
  await database?.stop();
});

const EARLY = "2026-11-09T18:00:00Z",
  [SEPTEMBER, DECEMBER] = [toMonth("2026-09"), toMonth("2026-12")];
/** What someone is told, and that the home counts the same of it: what waits for them, and what is new. */
async function told(userId: string, at = EARLY, on = true) {
  const { news, missed } = await asRequest(db, () => moneyNews(userId, on, new TestClock(at))),
    count = await asRequest(db, async () => {
      const { row, toLookAt } = moneyHome(userId, on, new TestClock(at));
      await row;
      return toLookAt;
    });
  expect([missed, count]).toEqual([
    [],
    news.filter(({ kind, fresh }) => fresh || ["shares", "no", "confirm", "tax"].includes(kind)).length,
  ]);
  return news;
}
const seeded = (code: string, at = EARLY, on = true) => told(moneyId(code), at, on);
const kinds = async (code: string, at = EARLY) => (await seeded(code, at)).map(({ kind }) => kind);
const event = (userId: string, path: string, production = false) => {
  const url = new URL(path, "https://test.ruken.invalid");
  return {
    url,
    request: new Request(url),
    setHeaders: () => {},
    depends: () => {},
    parent: async () => ({ languages: ["en"] }),
    locals: { viewer: { userId, sessionId: "session", name: "Person" }, held: null, root: { auth: { production } } },
  } as never;
};
const someone = async () => {
  const id = await createUser(db);
  await db.user.update({ where: { id }, data: { adultOn: new Date("2015-01-01") } });
  return id;
};

it("tells a maker and whoever shares with them of the same statement, and each of their own money", async () => {
  const [mine, theirs] = [await seeded("lantern"), await seeded("wilhelmina")],
    of = (news: typeof mine, kind: string) => news.filter(one => one.kind === kind);
  expect(of(mine, "final")).toMatchObject([
    { month: SEPTEMBER, studio: "Test Lantern Workshop", cents: 6684, fresh: true },
    { month: "2026-08", cents: 7476 },
  ]);
  expect(of(theirs, "final")).toEqual(of(mine, "final"));
  expect([of(mine, "held"), of(theirs, "held")]).toMatchObject([
    [{ id: moneyId("holdcomet"), cents: 271 }],
    [{ id: moneyId("holdcomet"), cents: 181 }],
  ]);
  expect([of(mine, "changed"), of(theirs, "changed")]).toMatchObject([
    [{ now: { kind: "bank", last4: "6789" } }],
    [{ now: { kind: "usdc", last4: "a1b2" } }],
  ]);
  // Each row once, the newest first.
  expect(new Set(mine.map(({ kind, id }) => kind + id)).size).toBe(mine.length);
  expect(mine.map(({ at }) => +at!)).toEqual(mine.map(({ at }) => +at!).sort((a, b) => b - a));
});

it("says what stops a pay only to whose pay it is, and for as long as it does", async () => {
  const stops = async (code: string, at?: string) =>
    (await kinds(code, at)).filter(kind => ["no", "confirm", "tax"].includes(kind));
  expect(
    Object.fromEntries(
      await Promise.all(
        ["ansel", "bartholomew", "esme", "harbor", "cleo", "dorian", "greta", "hugo", "ines", "lantern"].map(
          async code => [code, await stops(code)] as const,
        ),
      ),
    ),
  ).toEqual({
    ansel: ["no"],
    bartholomew: ["confirm"],
    esme: ["tax"],
    harbor: [],
    cleo: [],
    dorian: [],
    greta: [],
    hugo: [],
    ines: [],
    lantern: [],
  });
  expect((await seeded("ansel")).find(({ kind }) => kind === "no")).toMatchObject({
    way: "bank",
    at: new Date((await db.payoutWay.findUniqueOrThrow({ where: { id: moneyId("wayansel") } })).refusedAt!),
  });
  // Nobody keeps when a form went wrong, only when it was last looked at. So it says no day.
  expect((await seeded("esme")).find(({ kind }) => kind === "tax")).toMatchObject({ at: null });
  // A year later it still waits, and the news is over.
  expect(await kinds("ansel", "2027-11-09T18:00:00Z")).toEqual(["no"]);
  // Nothing in the maker's inbox names anyone's bank, reason or id.
  const maker = JSON.stringify(await seeded("harbor"));
  for (const code of ["ansel", "bartholomew", "esme", "greta", "hugo"]) expect(maker).not.toContain(moneyId(code));
});

it("tells nobody with no share anything, and while nobody can be paid only of shares", async () => {
  expect(await told(await someone())).toEqual([]);
  expect((await seeded("lantern", EARLY, false)).filter(({ kind }) => kind !== "agreed")).toEqual([]);
  // The kite studio's ask names someone who has no share yet.
  expect(await seeded("pebble", "2026-11-13T18:00:00Z", false)).toMatchObject([
    { kind: "shares", name: "Test Kite Loft" },
  ]);
});

it("is news until the Studio inbox was opened, and for 90 days", async () => {
  const [maker, other] = [await someone(), await someone()],
    finalAt = new Date("2026-11-09T12:00:00Z"),
    id = await aStatement(db, { maker, other, period: "1805-03", finalAt });
  expect(await told(other)).toEqual([
    {
      kind: "final",
      id,
      at: finalAt,
      fresh: true,
      statement: id,
      month: toMonth("1805-03"),
      studio: "Person",
      cents: 780,
    },
  ]);
  await db.inboxState.create({ data: { userId: other, studioSeenAt: finalAt, changedAt: finalAt } });
  expect([(await told(other))[0]!.fresh, (await told(maker))[0]!.fresh]).toEqual([false, true]);
  expect([
    (await told(other, "2027-02-07T12:00:00Z")).length,
    (await told(other, "2027-02-07T12:00:01Z")).length,
  ]).toEqual([1, 0]);
});

it("tells of a pay that went, and no more of one that came back", async () => {
  const userId = await someone(),
    at = new Date("2026-11-05T15:00:00Z");
  const way = async (last4: string, addedAt: string) =>
    (
      await db.payoutWay.create({
        data: { userId, kind: "bank", token: "bank-" + last4, last4, country: "US", addedAt: new Date(addedAt) },
      })
    ).id;
  const [first, second] = [await way("1111", "2026-11-01T12:00:00Z"), await way("2222", "2026-11-06T12:00:00Z")];
  await db.payRun.create({
    data: {
      id: "news-run",
      kind: "makers",
      period: "1805-04",
      state: "approved",
      askId: "news-ask",
      count: 1,
      totalCents: 900n,
      listHash: "hash",
      startsOn: at,
      createdById: "staff",
      createdAt: at,
      approvedAt: at,
      payouts: {
        create: {
          id: "news-payout",
          userId,
          wayId: first,
          cents: 900,
          sentCents: 880,
          state: "sending",
          sendingAt: at,
          createdAt: at,
        },
      },
    },
  });
  const changed = [
    { kind: "changed", id: second, now: { kind: "bank", last4: "2222" } },
    { kind: "changed", id: first, now: null },
  ];
  // Nobody knows yet whether it went.
  expect(await told(userId)).toMatchObject(changed);
  await db.payout.update({
    where: { id: "news-payout" },
    data: { state: "sent", providerId: "fake:payout:news", sentAt: at },
  });
  expect(await told(userId)).toMatchObject([
    changed[0]!,
    { kind: "paid", id: "news-payout", at, cents: 880, way: { kind: "bank", last4: "1111" } },
    changed[1]!,
  ]);
  await db.payout.update({ where: { id: "news-payout" }, data: { state: "paid", paidAt: new Date(EARLY) } });
  expect((await told(userId)).filter(({ kind }) => kind === "paid")).toMatchObject([{ at, cents: 880 }]);
  await db.payout.update({
    where: { id: "news-payout" },
    data: { state: "returned", reason: "bank", endedAt: new Date(EARLY) },
  });
  expect(await told(userId)).toMatchObject(changed);
});

it("says what stops a pay also with nothing owed and while another is on its way, and what they are owed only when they are", async () => {
  const at = new Date("2026-11-05T15:00:00Z"),
    way = (userId: string, more: object) =>
      db.payoutWay.create({
        data: {
          userId,
          kind: "bank",
          token: "bank-" + userId,
          last4: "3333",
          country: "US",
          addedAt: new Date("2026-07-01T12:00:00Z"),
          ...more,
        },
      });
  const [bank, wallet, form] = [await someone(), await someone(), await someone()];
  const { id: refused } = await way(bank, { refusedAt: at }),
    { id: asked } = await way(wallet, {
      kind: "usdc",
      token: null,
      address: "0x" + "1".repeat(40),
      network: "base",
      country: null,
      confirmAskedAt: at,
    });
  await way(form, {});
  await db.payoutPerson.create({ data: { userId: form, check: "passed", checkAt: at, tax: "fix", taxAt: at } });
  const stops = async () => [await told(bank), await told(wallet), await told(form)],
    waits = [
      [{ kind: "no", id: refused, at, cents: 0 }],
      [{ kind: "confirm", id: asked, at }],
      [{ kind: "tax", id: form, at: null }],
    ];
  expect(await stops()).toMatchObject(waits);
  for (const [n, userId] of [bank, wallet, form].entries())
    await db.payRun.create({
      data: {
        id: "stops-" + n,
        kind: "makers",
        period: `1804-0${n + 1}`,
        state: "approved",
        askId: "stops-ask-" + n,
        count: 1,
        totalCents: 900n,
        listHash: "hash",
        startsOn: at,
        createdById: "staff",
        createdAt: at,
        approvedAt: at,
        payouts: {
          create: {
            userId,
            wayId: "older",
            cents: 900,
            sentCents: 900,
            state: "sending",
            sendingAt: at,
            createdAt: at,
          },
        },
      },
    });
  expect(await stops()).toMatchObject(waits);
  expect((await stops()).map(({ length }) => length)).toEqual([1, 1, 1]);
});

it("tells the rest when a statement isn't as it was written, and says what it missed", async () => {
  // The page asks what time it is now, so this is all of yesterday.
  const userId = await someone(),
    now = Date.now(),
    at = new Date(now - 86_400_000),
    clock = new TestClock(new Date(now).toISOString()),
    good = await aStatement(db, { maker: userId, period: "1805-08", finalAt: at });
  await db.payoutWay.create({
    data: {
      userId,
      kind: "bank",
      token: "bank-hidden",
      last4: "4444",
      country: "US",
      addedAt: new Date("2026-07-01T12:00:00Z"),
      refusedAt: at,
    },
  });
  await db.statementQuestion.create({
    data: {
      statementId: good,
      lineKey: "fans",
      userId,
      says: "Why?",
      askedAt: at,
      answer: "Because.",
      answeredById: "staff",
      answeredAt: at,
    },
  });
  await db.ledgerPeriod.create({ data: { period: "1805-09", state: "final", closedAt: at, finalAt: at } });
  const { id: broken } = await db.statement.create({
    data: { makerUserId: userId, period: "1805-09", document: { people: [{ userId }] }, totalsHash: "another" },
  });
  await db.statementQuestion.create({
    data: {
      statementId: broken,
      lineKey: "fans",
      userId,
      says: "Why?",
      askedAt: at,
      answer: "Because.",
      answeredById: "staff",
      answeredAt: at,
    },
  });
  const { news, missed } = await asRequest(db, () => moneyNews(userId, true, clock));
  // Only what is of that one is missing: the other statement and the answer about it are told. It is missed once, though two kinds read it.
  expect(news.map(({ kind, ...one }) => [kind, "statement" in one ? one.statement : null]).sort()).toEqual([
    ["answer", good],
    ["final", good],
    ["no", null],
  ]);
  expect(missed).toEqual([expect.any(StatementChanged)]);
  expect(missed).toMatchObject([{ statement: broken }]);
  // The home opens no statement, so it still counts all five.
  expect(
    await asRequest(db, () => {
      const { row, toLookAt } = moneyHome(userId, true, clock);
      return row.then(() => toLookAt);
    }),
  ).toBe(5);
  const logged = spyOn(console, "error").mockImplementation(() => {});
  try {
    const opened = async (from = db) => {
      const page = (await asRequest(from, async () => inbox(event(userId, "/make/inbox")))) as {
        inbox: object | null;
        money: { title: string }[];
        moneyFailed: boolean;
        moneyCanPass: boolean;
      };
      return [
        !!page.inbox,
        page.moneyFailed,
        page.moneyCanPass,
        page.money.map(({ title }) => title).includes("Your bank said no"),
      ];
    };
    // It says that something is missing. It never will load, so the inbox counts as looked at, and the rest is news once.
    expect(await opened()).toEqual([true, true, false, true]);
    expect(logged.mock.calls).toEqual([
      [`Statement ${broken} isn't as it was written. A person has to look at it now.`],
    ]);
    // What can load the next time is still new then, also when both go wrong.
    const down = db.$extends({
      query: { payoutWay: { findMany: () => Promise.reject(new Error("The database is down")) } },
    }) as unknown as typeof db;
    expect(await opened(down)).toEqual([true, true, true, false]);
  } finally {
    logged.mockRestore();
  }
});

it("asks the database no more for ten statements than for one, on the home and in the inbox", async () => {
  const [maker, other] = [await someone(), await someone()],
    at = new Date("2026-11-08T12:00:00Z");
  const month = async (period: string) => {
    const statementId = await aStatement(db, { maker, other, period, finalAt: at });
    await db.statementQuestion.create({
      data: {
        statementId,
        lineKey: "fans",
        userId: other,
        says: "Why?",
        askedAt: at,
        answer: "Because.",
        answeredById: "staff",
        answeredAt: at,
      },
    });
  };
  const asked = async (read: () => Promise<unknown>) => {
    let n = 0;
    const counted = db.$extends({
      query: {
        $allModels: {
          $allOperations: ({ args, query }) => {
            n++;
            return query(args);
          },
        },
      },
      client: {
        $queryRaw: (...asked: Parameters<typeof db.$queryRaw>) => {
          n++;
          return db.$queryRaw(...asked);
        },
      },
    }) as unknown as typeof db;
    await asRequest(counted, read);
    return n;
  };
  const clock = new TestClock(EARLY),
    home = () =>
      asked(() => {
        const { row, toLookAt } = moneyHome(other, true, clock);
        return Promise.all([row, toLookAt]);
      }),
    all = () => asked(() => moneyNews(other, true, clock));
  await month("1806-01");
  const one = [await home(), await all()];
  for (let n = 2; n <= 10; n++) await month(`1806-${String(n).padStart(2, "0")}`);
  expect([await home(), await all()]).toEqual(one);
  // Both see all ten, so the numbers above are of reading them.
  expect(await told(other)).toHaveLength(20);
});

it("says what came of held money once, in place of the wait", async () => {
  const [maker, other] = [await someone(), await someone()],
    hold = async (id: string) => {
      await db.moneyHold.create({
        data: {
          id,
          studioUserId: maker,
          period: "1805-05",
          cents: 300,
          says: "plays",
          byId: "staff",
          at: new Date("2026-11-02T12:00:00Z"),
          parts: { create: { userId: maker, cents: 300 } },
        },
      });
    };
  await hold("news-hold-one");
  await hold("news-hold-two");
  await db.$transaction(tx =>
    appendRecord(tx, {
      actor: "person",
      actorId: "staff",
      job: "money",
      at: new Date("2026-11-02T12:00:00Z"),
      action: "hold.make",
      room: "money_held",
      subjectKind: "hold",
      subjectId: "news-hold-one",
      why: "Forty accounts from one flat.",
    }),
  );
  expect((await told(maker)).map(({ kind }) => kind)).toEqual(["held", "held"]);
  // Only how much waits. Money says why, in words: neither the key of the reason nor staff's note is in the inbox.
  expect(JSON.stringify(await told(maker))).not.toMatch(/plays|Forty accounts/);
  expect(await told(other)).toEqual([]);
  const endedAt = new Date("2026-11-07T12:00:00Z");
  await db.moneyHold.update({ where: { id: "news-hold-one" }, data: { state: "paid", endedAt } });
  await db.moneyHold.update({ where: { id: "news-hold-two" }, data: { state: "fake", endedAt } });
  expect((await told(maker)).map(({ kind, at, id }) => [id, kind, at]).sort()).toEqual([
    ["news-hold-one", "held-paid", endedAt],
    ["news-hold-two", "held-fake", endedAt],
  ]);
  // The pay that was listed after it took it along.
  const at = new Date("2026-11-08T12:00:00Z");
  await db.payRun.create({
    data: {
      id: "news-run-two",
      kind: "makers",
      period: "1805-05",
      state: "approved",
      askId: "news-ask-two",
      count: 1,
      totalCents: 300n,
      listHash: "hash",
      startsOn: at,
      createdById: "staff",
      createdAt: at,
      approvedAt: at,
      payouts: {
        create: {
          userId: maker,
          wayId: "gone",
          cents: 300,
          sentCents: 300,
          state: "sent",
          providerId: "fake:payout:news-two",
          sendingAt: at,
          sentAt: at,
          createdAt: at,
        },
      },
    },
  });
  expect((await told(maker)).map(({ kind }) => kind)).toEqual(["paid", "held-fake"]);
});

it("tells only whoever asked that Ruken answered, and about what", async () => {
  const [maker, other] = [await someone(), await someone()],
    statement = await aStatement(db, { maker, other, period: "1805-06", finalAt: new Date("2026-11-08T12:00:00Z") }),
    at = new Date(EARLY);
  for (const line of ["fans", "person:1"])
    expect(
      await asRequest(db, () => askAboutLine(other, { statement, line, says: "Why?" }, new TestClock(EARLY))),
    ).toBe("sent");
  expect((await told(other)).map(({ kind }) => kind)).toEqual(["final"]);
  for (const { id } of await db.statementQuestion.findMany({ where: { statementId: statement } }))
    await db.$transaction(tx => keepAnswer(tx, id, "A private answer.", "staff", at));
  const answers = (await told(other)).filter(one => one.kind === "answer");
  expect(answers.map(({ about }) => about)).toEqual(
    expect.arrayContaining([
      { line: expect.objectContaining({ key: "fans", fans: 4 }) },
      { name: "Person", percent: 40 },
    ]),
  );
  expect(answers).toHaveLength(2);
  // The row says what it was about. What was said is on the statement.
  expect(JSON.stringify(answers)).not.toContain("private");
  expect((await told(maker)).map(({ kind }) => kind)).toEqual(["final"]);
});

it("shows an ask until it is answered, and then that everyone agreed", async () => {
  const [maker, other] = [await someone(), await someone()],
    clock = new TestClock(EARLY);
  await db.game.create({ data: { publicId: "newsgameaa", slug: "newsgameaa", makerUserId: maker, name: "A game" } });
  await db.makerPage.create({ data: { userId: other, handle: "news-other", name: "Other", listed: true } });
  const asked = await asRequest(db, () =>
    askForShares(
      maker,
      [
        { handle: null, percent: 60 },
        { handle: "news-other", percent: 40 },
      ],
      clock,
    ),
  );
  if ("problem" in asked) throw new Error(asked.problem);
  expect([await told(maker), await told(other)]).toMatchObject([
    [],
    [{ kind: "shares", id: asked.asked, at: new Date(EARLY), name: "Person" }],
  ]);
  // A no is an answer too.
  expect(await asRequest(db, () => answerShares(asked.asked, other, "no", clock))).toBe("open");
  expect(await told(other)).toEqual([]);
  expect(await asRequest(db, () => answerShares(asked.asked, other, "yes", clock))).toBe("agreed");
  const agreed = [{ kind: "agreed", ask: asked.asked, studio: "Person", from: DECEMBER }];
  expect([await told(maker), await told(other)]).toMatchObject([agreed, agreed]);
  // Others that everyone agreed to take their place before they began.
  const later = new TestClock("2026-11-12T18:00:00Z"),
    again = await asRequest(db, () =>
      askForShares(
        maker,
        [
          { handle: null, percent: 50 },
          { handle: "news-other", percent: 50 },
        ],
        later,
      ),
    );
  if ("problem" in again) throw new Error(again.problem);
  expect(await asRequest(db, () => answerShares(again.asked, other, "yes", later))).toBe("agreed");
  expect(await told(maker, "2026-11-13T18:00:00Z")).toMatchObject([{ kind: "agreed", ask: again.asked }]);
  // Also for someone the newer ones leave out.
  const third = await someone(),
    at = new Date("2026-11-11T18:00:00Z"),
    yes = { answer: "yes" as const, answeredAt: at };
  await db.shareAsk.create({
    data: {
      studioUserId: maker,
      state: "agreed",
      askedAt: at,
      endedAt: at,
      parts: {
        create: [
          { userId: maker, percent: 40, ...yes },
          { userId: third, percent: 60, ...yes },
        ],
      },
      split: {
        create: {
          studioUserId: maker,
          fromPeriod: DECEMBER,
          at,
          shares: {
            create: [
              { userId: maker, percent: 40 },
              { userId: third, percent: 60 },
            ],
          },
        },
      },
    },
  });
  expect(await told(third, "2026-11-13T18:00:00Z")).toEqual([]);
});

it("is on the first page of the inbox and in the home's count, under the filter it belongs to, and nowhere in production", async () => {
  const [maker, other] = [await someone(), await someone()];
  await aStatement(db, { maker, period: "1805-07" });
  await db.shareAsk.create({
    data: {
      studioUserId: other,
      askedAt: new Date(),
      parts: {
        create: [
          { userId: other, percent: 50, answer: "yes", answeredAt: new Date() },
          { userId: maker, percent: 50 },
        ],
      },
    },
  });
  const opened = async (query: string, production = false) =>
    (
      (await asRequest(db, async () => inbox(event(maker, "/make/inbox" + query, production)))) as {
        money: { title: string }[];
      }
    ).money.map(({ title }) => title);
  const [asks, final] = ["Person wants to change shares", "Your July statement is final"],
    cursor = btoa(`2026-11-09T18:00:00.000Z|${"a".repeat(24)}`)
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  expect([
    (await opened("")).sort(),
    await opened("?show=needs"),
    await opened("?show=news"),
    await opened("?before=" + cursor),
    await opened("", true),
  ]).toEqual([[asks, final], [asks], [final], [], []]);
  const count = async (production = false) =>
    ((await asRequest(db, async () => home(event(maker, "/studio", production)))) as { inboxCount: number }).inboxCount;
  expect([await count(), await count(true)]).toEqual([2, 0]);
  // Once they have looked, only what waits is counted.
  await db.inboxState.create({ data: { userId: maker, studioSeenAt: new Date(), changedAt: new Date() } });
  expect(await count()).toBe(1);
});
