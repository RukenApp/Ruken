import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { payoutsOf } from "../../../src/features/money/adapters.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { runMoneyDay } from "../../../src/features/money/daily.ts";
import type { Asked, Says, Written } from "../../../src/features/money/looks.ts";
import { askAbout, askAboutRefused, payHour } from "../../../src/features/money/payday.ts";
import type { Found, Payouts } from "../../../src/features/money/ports.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { coinflowSaid, standsAt, unexplained, WrittenRefused } from "../../../src/features/money/store/looks.ts";
import { approvePayday, buildPayday, stopPayday, unsettled } from "../../../src/features/money/store/payday.ts";
import { lostPayouts } from "../../../src/features/money/store/paydays.ts";
import { asRequest, booksIn, stoppingAt, takingsSaying } from "../../support/books.ts";
import { empty } from "../../support/empty.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What becomes of March 2027's payouts after they were sent, on Thursday 15 April (sections 7.4 to 7.6).

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

type Send = Parameters<Payouts["send"]>[0];
type Said = Awaited<ReturnType<Payouts["send"]>>;
/** What the provider was asked, in order, and what it answers, which a test changes. */
let sends: string[],
  finds: string[],
  onSend: (one: Send) => Said | Promise<Said>,
  onFind: (key: string) => Found | Promise<Found>;
const NONE: Found = { none: true },
  DOWN: Found = { down: true },
  sent = ({ key }: Send): Said => ({ sent: "co:" + key }),
  unsure = (): Said => ({ unsure: true });
/** Every look finds this. */
const finding = (status: Says | "none" | "down", more: Partial<Extract<Found, { id: string }>> = {}) => {
  onFind = key => (status === "none" ? NONE : status === "down" ? DOWN : { id: "co:" + key, status, ...more });
};
beforeEach(async () => {
  [sends, finds, onSend] = [[], [], sent];
  finding("none");
  await books.clear();
  await empty(db, "PayRun", "PayoutWay", "PayoutPerson", "AccountHold", "StaffAsk", "StaffSwitch");
});

const MARCH = toMonth("2027-03"),
  APRIL = toMonth("2027-04"),
  EARLY = new Date("2027-03-20T12:00:00Z"),
  ELEVENTH = new Date("2027-04-11T16:00:00Z"),
  PAYDAY = new Date("2027-04-15T16:00:00Z");
/** When April's list is made, and its payday. The 15th of May 2027 is a Saturday. */
const NEXT_LIST = new Date("2027-05-11T16:00:00Z"),
  NEXT_PAYDAY = new Date("2027-05-17T16:00:00Z");
/** So many hours after the first ones were sent. */
const after = (hours: number) => new Date(PAYDAY.getTime() + hours * 3_600_000),
  at = (now: Date) => new TestClock(now.toISOString());
const root = { auth: { production: false } } as never;
let made = 0;

/** An adult with a bank, a passed check and a form that is done. */
async function payee() {
  const userId = await books.person();
  await db.user.update({ where: { id: userId }, data: { adultOn: new Date("2015-01-01"), status: "active" } });
  await db.payoutPerson.create({ data: { userId, check: "passed", tax: "done" } });
  await db.payoutWay.create({
    data: { id: "way-of-" + userId, userId, kind: "bank", token: "fake-bank:" + userId, last4: "4417", addedAt: EARLY },
  });
  return userId;
}
/** March is final with $30 for each of so many people, and two people agreed to its list. */
async function agreed(count = 1) {
  const people: string[] = [];
  for (let n = 0; n < count; n++) people.push(await payee());
  await books.final(MARCH, ...people.map((id): [string, number] => [id, 3000]));
  return { runId: await listAt(ELEVENTH), people };
}
/** Two people agree to a list for the newest final month, then. Answers its id. */
async function listAt(now: Date) {
  const askId = "ask" + ++made;
  const { runId } = await asRequest(db, () =>
    inLedger(async tx => {
      const built = await buildPayday(tx, askId, "staff", { readyCents: 10_000_00, heardAt: now }, at(now));
      await tx.staffAsk.create({
        data: {
          id: askId,
          kind: "payday",
          why: "The month is final.",
          askedById: "staff",
          askedAt: now,
          answer: "yes",
          answeredById: "second",
          answeredAt: now,
        },
      });
      await approvePayday(tx, askId, built, { userId: "second", alone: false }, at(now));
      return built;
    }),
  );
  return runId;
}

const port = (): Payouts => ({
  ...payoutsOf(root),
  send: async one => {
    sends.push(one.key);
    return onSend(one);
  },
  find: async key => {
    finds.push(key);
    return onFind(key);
  },
});
/** What /jobs/payouts does, and what /jobs/money does about payouts, at that time. */
const hour = (now: Date, on = db, clock = at(now)) => asRequest(on, () => payHour(root, clock, port(), 20));
const day = async (now: Date) =>
  (await asRequest(db, () => runMoneyDay(root, at(now), takingsSaying(), 20, port()))) as {
    did: Record<string, unknown>;
    failed: string[];
  };

const theOne = () => db.payout.findFirstOrThrow({ include: { run: true } });
const calls = async (what?: "send" | "find") =>
  (await db.payoutCall.findMany({ where: what ? { what } : {}, orderBy: { at: "asc" } })).map(({ answer }) => answer);
const keys = async () =>
  Object.keys(await books.entries())
    .filter(key => key.startsWith("payout:"))
    .map(key => key.split(":").slice(2).join(":"))
    .sort();
const refusedAt = async () => (await db.payoutWay.findFirst())?.refusedAt;
/** Where the $30 of one person are: `gone` to them, `owed` to them, or `aside`. */
async function whereMoneyIs() {
  const { "studios:2027-03": given, ...rest } = await books.accounts(),
    account = Object.keys(rest)[0]!;
  expect([given, rest]).toEqual([3000, { [account]: -3000 }]);
  return account === "coinflow:held" ? "gone" : account === "payouts:sending" ? "aside" : "owed";
}
/** Runs it and answers what was logged. */
async function quietly(work: () => Promise<unknown>): Promise<string[]> {
  const log = spyOn(console, "error").mockImplementation(() => {});
  try {
    await work();
    return log.mock.calls.map(words => words.join(" "));
  } finally {
    log.mockRestore();
  }
}

/** One payout that stands there, by what the provider said. */
async function standing(state: Asked) {
  await agreed();
  onSend = state === "sending" ? unsure : sent;
  await hour(PAYDAY);
  if (state !== "sending" && state !== "sent") {
    finding(state);
    await hour(after(1));
  }
  expect((await theOne()).state).toBe(state);
}

describe("what the provider says, against what we wrote", () => {
  const SAYS = ["sent", "paid", "failed", "stuck", "returned", "none", "down"] as const;
  /** Section 7.5, with where each box ends. */
  const TABLE: Record<Asked, readonly Asked[]> = {
    sending: ["sent", "paid", "failed", "sent", "returned", "sending", "sending"],
    sent: ["sent", "paid", "failed", "sent", "returned", "sent", "sent"],
    paid: ["paid", "paid", "returned", "paid", "returned", "paid", "paid"],
    failed: ["sent", "paid", "failed", "failed", "failed", "failed", "failed"],
    returned: ["sent", "paid", "returned", "returned", "returned", "returned", "returned"],
  };
  const boxes = (Object.keys(TABLE) as Asked[]).flatMap(state =>
    SAYS.map((says, n) => [state, says, TABLE[state][n]!] as const),
  );

  it.each(boxes)("%s, and it says %s: %s", async (state, says, ends) => {
    await standing(state);
    finding(says);
    // The hour asks about what is on its way and the day about what ended. Asked again, nothing more happens.
    for (const now of [after(3), after(5)]) {
      await quietly(async () => {
        await hour(now);
        await day(now);
      });
      const payout = await theOne();
      // One the provider has was sent, also when all it says of it is that it failed. So its list is done.
      expect([payout.state, payout.run.state]).toEqual([ends, ends === "sending" ? "approved" : "done"]);
      expect(payout.providerId).toBe(ends === "sending" ? null : "co:" + payout.id);
      expect(await whereMoneyIs()).toBe(
        ends === "sending" ? "aside" : ends === "sent" || ends === "paid" ? "gone" : "owed",
      );
      // The month's check reads the last row.
      expect((await calls("find")).at(-1)).toBe(says);
    }
  });

  it("keeps a payout the first call refused as failed while its row says no more than that, and believes one that says it is on its way", async () => {
    await agreed();
    onSend = () => ({ refused: "person" });
    await hour(PAYDAY);
    finding("stuck");
    await day(after(20));
    expect(await theOne()).toMatchObject({ state: "failed", reason: "person", providerId: null, turn: 0 });
    expect(await whereMoneyIs()).toBe("owed");
    finding("sent");
    await day(after(44));
    const { id, ...payout } = await theOne();
    expect(payout).toMatchObject({
      state: "sent",
      reason: null,
      endedAt: null,
      paidAt: null,
      providerId: "co:" + id,
      turn: 1,
    });
    expect(await whereMoneyIs()).toBe("gone");
  });

  it("posts each change of mind, however often", async () => {
    await standing("paid");
    for (const [n, [says, state]] of (
      [
        ["failed", "returned"],
        ["paid", "paid"],
        ["returned", "returned"],
        ["paid", "paid"],
      ] as const
    ).entries()) {
      finding(says);
      await day(after(24 * (n + 1)));
      expect(await theOne()).toMatchObject({ state, turn: n + 1 });
      expect(await whereMoneyIs()).toBe(state === "paid" ? "gone" : "owed");
    }
    expect(await keys()).toEqual(["arrived:2", "arrived:4", "returned:1", "returned:3", "sent", "start"]);
  });

  it("marks the bank that is to blame when the payout moves, and not one they saved since", async () => {
    await standing("paid");
    const { userId } = await theOne();
    finding("returned", { reason: "bank" });
    await day(after(24));
    expect([(await theOne()).reason, await refusedAt()]).toEqual(["bank", after(24)]);
    await db.payoutWay.create({
      data: {
        id: "again",
        userId: userId!,
        kind: "bank",
        token: "fake-bank:" + userId,
        last4: "4417",
        addedAt: after(30),
      },
    });
    await day(after(48));
    expect((await db.payoutWay.findUniqueOrThrow({ where: { id: "again" } })).refusedAt).toBeNull();
  });

  it("marks no bank for anything else", async () => {
    await standing("sent");
    finding("failed", { reason: "person" });
    await hour(after(1));
    expect([(await theOne()).reason, await refusedAt()]).toEqual(["person", null]);
  });

  it("posts what a payout cost once, the first time there is a fee", async () => {
    await standing("sent");
    finding("sent", { feeCents: 0 });
    await hour(after(1));
    expect(await keys()).toEqual(["sent", "start"]);
    for (const feeCents of [25, 40]) {
      finding("sent", { feeCents });
      await hour(after(feeCents));
    }
    expect(await books.accounts()).toEqual({ "studios:2027-03": 3000, "coinflow:held": -3025, "platform:costs": 25 });
  });

  it("changes nothing when it answers with another payout's number, says so, and never believes a silence after that", async () => {
    await agreed(2);
    let first = "";
    onSend = one => {
      if (first) return { unsure: true };
      first = "co:" + one.key;
      return sent(one);
    };
    await hour(PAYDAY);
    onFind = () => ({ id: first, status: "paid" });
    const { id } = await db.payout.findFirstOrThrow({ where: { state: "sending" } });
    let did: unknown;
    const logged = await quietly(async () => {
      did = await hour(after(1));
    });
    expect(did).toMatchObject({ did: { looks: { odd: 1, moved: 1, tried: 0 } }, failed: ["look-odd"] });
    expect(logged).toEqual([`Payout ${id} was found with the number of another one`]);
    finding("none");
    for (const hours of [2, 26, 60]) await hour(after(hours));
    expect([(await db.payout.findUniqueOrThrow({ where: { id } })).state, sends.length]).toEqual(["sending", 2]);
  });

  it("writes another number for the same payout down once, and keeps the first", async () => {
    await standing("sent");
    onFind = () => ({ id: "second", status: "stuck" });
    await hour(after(1));
    await hour(after(2));
    expect((await theOne()).providerId).toBe("co:" + (await theOne()).id);
    expect(await calls("find")).toEqual(["number:second", "stuck", "stuck"]);
  });
});

describe("one the provider doesn't find", () => {
  /** Every hour from the first one after payday to the last. */
  const hours = async (from: number, to: number) => {
    for (let n = from; n <= to; n++) await hour(after(n));
  };

  it("goes again with the same key for 23 hours, and is owed again a day after the last try", async () => {
    await standing("sending");
    await hour(after(0.2));
    expect(sends).toHaveLength(1);
    await hours(1, 45);
    // The first, and one each hour from the first to the 22nd.
    expect([sends.length, new Set(sends).size, (await theOne()).state]).toEqual([23, 1, "sending"]);
    await hour(after(46.1));
    expect(await theOne()).toMatchObject({
      state: "failed",
      reason: "not-sent",
      providerId: null,
      turn: 0,
      run: { state: "stopped", why: "Nothing on it was sent" },
    });
    expect([await whereMoneyIs(), await keys(), await refusedAt()]).toEqual(["owed", ["refused", "start"], null]);
  });

  it("isn't settled by a day without an answer", async () => {
    await standing("sending");
    finding("down");
    await quietly(() => hours(1, 47));
    expect([sends.length, (await theOne()).state, new Set(await calls("find"))]).toEqual([
      1,
      "sending",
      new Set(["down"]),
    ]);
    finding("paid");
    await hour(after(48));
    expect((await theOne()).state).toBe("paid");
  });

  it("is sent when a second try goes through", async () => {
    await standing("sending");
    onSend = sent;
    expect(await hour(after(1))).toMatchObject({ did: { looks: { none: 1, tried: 1 } }, failed: [] });
    expect([(await theOne()).state, await calls("send")]).toEqual([
      "sent",
      ["asking", "unsure", "asking", "sent:co:" + sends[0]],
    ]);
  });

  it("stays as it is once its key was seen, whatever the search says for two days", async () => {
    await standing("sending");
    onSend = () => ({ seen: true });
    await hours(1, 50);
    expect([sends.length, (await theOne()).state, await whereMoneyIs()]).toEqual([2, "sending", "aside"]);
  });

  it("is what the search says when the second try is told there is too little, and the list goes on", async () => {
    await standing("sending");
    onSend = () => ({ short: true });
    expect(await hour(after(1))).toMatchObject({ failed: ["look-short"] });
    await hour(after(2));
    expect([sends.length, (await theOne()).state, (await theOne()).run.state]).toEqual([2, "sending", "approved"]);
    finding("paid");
    await hour(after(3));
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["paid", "gone"]);
  });

  it("failed because of the bank when that is the last it was told, a day later, and the bank isn't marked for a second try's answer", async () => {
    await standing("sending");
    onSend = () => ({ refused: "bank" });
    await hours(1, 24);
    expect([sends.length, (await theOne()).state, await refusedAt()]).toEqual([2, "sending", null]);
    await hour(after(25.1));
    expect([(await theOne()).state, (await theOne()).reason, await refusedAt()]).toEqual(["failed", "bank", null]);
  });

  it.each<[name: string, before: (runId: string, userId: string) => Promise<unknown>]>([
    [
      "its list was stopped",
      runId =>
        asRequest(db, () => inLedger(tx => stopPayday(tx, { id: runId }, "The bank is closed.", "staff", at(PAYDAY)))),
    ],
    [
      "payday is paused",
      () => db.staffSwitch.create({ data: { name: "payouts", off: true, why: "", byId: "staff", at: PAYDAY } }),
    ],
    [
      "the bank was refused since",
      (_, userId) => db.payoutWay.updateMany({ where: { userId }, data: { refusedAt: PAYDAY } }),
    ],
    [
      "staff asked whether it is theirs",
      (_, userId) => db.payoutWay.updateMany({ where: { userId }, data: { confirmAskedAt: PAYDAY } }),
    ],
    [
      "the person has a hold",
      (_, userId) =>
        db.accountHold.create({
          data: { userId, kind: "for_good", reason: "fraud", fromAt: PAYDAY, madeById: "staff" },
        }),
    ],
  ])("isn't sent again when %s, and the looks go on", async (_, before) => {
    await standing("sending");
    const { run, userId } = await theOne();
    await before(run.id, userId!);
    await hours(1, 23);
    expect([sends.length, finds.length, (await theOne()).state]).toEqual([1, 23, "sending"]);
    await hour(after(24));
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["failed", "owed"]);
  });

  it("isn't sent again after three in a row with no clear answer, and the looks go on", async () => {
    await agreed(5);
    onSend = unsure;
    await quietly(async () => {
      await hour(PAYDAY);
      await hour(after(1));
    });
    [sends, finds] = [[], []];
    await quietly(async () =>
      expect(await hour(after(2))).toMatchObject({ did: { looks: { none: 5, tried: 3 } }, failed: ["look-silent"] }),
    );
    expect([sends.length, finds.length]).toEqual([3, 5]);
  });

  it("is sent again although writing down another one's look failed", async () => {
    await agreed(3);
    onSend = unsure;
    await quietly(() => hour(PAYDAY));
    onSend = sent;
    await quietly(async () =>
      expect(await hour(after(1), stoppingAt(db, 1))).toMatchObject({
        did: { looks: { errors: 1, tried: 2 } },
        failed: ["look-errors"],
      }),
    );
    expect((await db.payout.findMany()).map(({ state }) => state).sort()).toEqual(["sending", "sent", "sent"]);
  });

  it("isn't sent again in an hour that stopped sending", async () => {
    await agreed(5);
    onSend = unsure;
    await quietly(() => hour(PAYDAY));
    expect(sends).toHaveLength(3);
    onSend = () => ({ seen: true });
    await quietly(async () =>
      expect(await hour(after(1))).toMatchObject({
        did: { sends: { unsure: 1 }, looks: { none: 3, tried: 0 } },
        failed: ["odd"],
      }),
    );
    expect(sends).toHaveLength(4);
  });
});

describe("the looks", () => {
  it("leave one alone for two minutes, and end after three in a row with no answer, or eight minutes", async () => {
    await agreed(5);
    await hour(PAYDAY);
    await hour(new Date(PAYDAY.getTime() + 119_000));
    expect(finds).toEqual([]);
    finding("down");
    await quietly(async () =>
      expect(await hour(after(1))).toMatchObject({ did: { looks: { down: 3, left: 2 } }, failed: ["look-silent"] }),
    );
    const clock = at(after(2));
    onFind = key => {
      clock.advance({ minutes: 3 });
      return { id: "co:" + key, status: "paid" };
    };
    await quietly(async () =>
      expect(await hour(after(2), db, clock)).toMatchObject({
        did: { looks: { moved: 3, left: 2 } },
        failed: ["look-time"],
      }),
    );
  });

  it("have the last two minutes of an hour that has more to send than it can", async () => {
    await agreed(6);
    onSend = unsure;
    await quietly(() => hour(PAYDAY));
    const clock = at(after(1));
    onSend = one => {
      clock.advance({ minutes: 3 });
      return sent(one);
    };
    finding("paid");
    // Three from the hour before, and the first of these two, which went three minutes ago.
    await quietly(async () =>
      expect(await hour(after(1), db, clock)).toMatchObject({
        did: { sends: { sent: 2, left: 1 }, looks: { moved: 4 } },
        failed: ["time"],
      }),
    );
  });

  it("take no answer, an error and one that never comes as the same", async () => {
    await agreed(3);
    await hour(PAYDAY);
    const [first] = sends;
    onFind = key =>
      key === first ? DOWN : key === sends[1] ? Promise.reject(new Error("no answer")) : new Promise(() => {});
    await quietly(async () =>
      expect(await hour(after(1))).toMatchObject({ did: { looks: { down: 3 } }, failed: ["look-silent"] }),
    );
    expect(new Set(await calls("find"))).toEqual(new Set(["down"]));
  });

  it("hold no lock while the provider is asked, nor does a second try", async () => {
    await standing("sending");
    const free = () =>
        db.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtextextended('money:ledger', 0)) AS ledger, (SELECT count(*)::int FROM (SELECT 1 FROM "Payout" FOR UPDATE SKIP LOCKED) p) AS payouts`,
      seen: unknown[] = [];
    onFind = async () => {
      seen.push(await free());
      return NONE;
    };
    onSend = async one => {
      seen.push(await free());
      return sent(one);
    };
    await hour(after(1));
    expect(seen).toEqual([[{ ledger: true, payouts: 1 }], [{ ledger: true, payouts: 1 }]]);
  });

  it("go on each day for thirty days after one was paid, and no longer", async () => {
    await standing("paid");
    finds = [];
    expect(await day(after(24 * 30))).toMatchObject({ did: { payouts: { posted: 0, failed: 0 } } });
    expect(finds).toHaveLength(1);
    await day(after(24 * 30 + 2));
    expect(finds).toHaveLength(1);
  });

  it.each(["failed", "returned"] as const)(
    "go on each day for 75 days after one ended that is %s, and after that until somebody answers",
    async state => {
      await standing(state);
      const asked = async (days: number) => {
        finds = [];
        await quietly(() => day(after(24 * days)));
        return finds.length;
      };
      const waits = async () => (await asRequest(db, () => unsettled())).length;
      expect([await asked(31), await waits()]).toEqual([1, 0]);
      // On the last of them nobody answers. So it is asked about again, and its person is on no list meanwhile.
      finding("down");
      expect([await asked(75), await waits(), await asked(77)]).toEqual([1, 1, 1]);
      finding(state);
      expect([await asked(78), await waits(), await asked(79)]).toEqual([1, 0, 0]);
    },
  );

  it("hear of one that was lost and is found on day 40, after their pay went a second time", async () => {
    await standing("sending");
    await hour(after(24.1));
    const { id, userId, state } = await theOne(),
      APRIL = toMonth("2027-04"),
      EVE = new Date("2027-05-14T16:00:00Z"),
      askId = "ask" + ++made;
    expect([state, await whereMoneyIs()]).toEqual(["failed", "owed"]);
    await books.final(APRIL, [userId!, 1000]);
    // It is asked about once more right before the next list, and still nobody finds it.
    finds = [];
    await asRequest(db, () => askAboutRefused(root, at(EVE), port()));
    expect(finds).toEqual([id]);
    await asRequest(db, () =>
      inLedger(async tx =>
        approvePayday(
          tx,
          askId,
          await buildPayday(tx, askId, "staff", { readyCents: 1_000_000, heardAt: EVE }, at(EVE)),
          { userId: "second", alone: false },
          at(EVE),
        ),
      ),
    );
    onSend = sent;
    await hour(new Date("2027-05-17T16:00:00Z"));
    expect(await db.payout.findFirst({ where: { id: { not: id } } })).toMatchObject({
      userId,
      state: "sent",
      sentCents: 4000,
    });
    // Lost on 16 April, found on 26 May: they owe the first thirty dollars back, and the next payday keeps them.
    finding("paid");
    expect((await day(new Date("2027-05-26T16:00:00Z"))).did.payouts).toMatchObject({ posted: 1, failed: 0 });
    expect([
      (await db.payout.findUniqueOrThrow({ where: { id } })).state,
      (await books.accounts())[`maker:${userId}:payable`],
    ]).toEqual(["paid", 3000]);
  });

  /** It failed because of the bank in April, and they saved another one 85 days later. June is final with $40, so the next list is in July, on day 90. The daily looks are over by then. */
  async function newBank() {
    await agreed();
    await hour(PAYDAY);
    finding("failed", { reason: "bank" });
    await hour(after(1));
    const { id, userId, state } = await theOne();
    expect([state, await refusedAt(), await whereMoneyIs()]).toEqual(["failed", after(1), "owed"]);
    await books.final("2027-06", [userId!, 4000]);
    await db.payoutWay.create({
      data: {
        userId: userId!,
        kind: "bank",
        token: "fake-bank:new",
        last4: "0002",
        addedAt: new Date("2027-07-09T16:00:00Z"),
      },
    });
    return { id, userId: userId! };
  }
  /** What is asked right before a list, and the list, that two people agreed to. */
  async function nextList(now: Date) {
    const askId = "ask" + ++made;
    finds = [];
    await asRequest(db, () => askAboutRefused(root, at(now), port()));
    return asRequest(db, () =>
      inLedger(async tx => {
        const list = await buildPayday(tx, askId, "staff", { readyCents: 1_000_000, heardAt: now }, at(now));
        await approvePayday(tx, askId, list, { userId: "second", alone: false }, at(now));
        return list.totalCents;
      }),
    );
  }

  it("don't have to find one that went after all on day 80: it is asked about before their next list, and isn't paid again", async () => {
    const { id } = await newBank();
    finding("paid");
    // Only June's $40.00, and not the $30.00 that they have.
    expect([
      await nextList(new Date("2027-07-14T16:00:00Z")),
      finds,
      (await db.payout.findUniqueOrThrow({ where: { id } })).state,
    ]).toEqual([4000n, [id], "paid"]);
  });

  it("aren't needed for one that failed long ago once its money went out again", async () => {
    const { id, userId } = await newBank();
    expect([await nextList(new Date("2027-07-14T16:00:00Z")), finds]).toEqual([7000n, [id]]);
    await hour(new Date("2027-07-15T16:00:00Z"));
    expect(await db.payout.findFirst({ where: { id: { not: id } } })).toMatchObject({ state: "sent", sentCents: 7000 });
    await books.final("2027-07", [userId, 5000]);
    expect([await nextList(new Date("2027-08-13T16:00:00Z")), finds]).toEqual([5000n, []]);
  });

  /** So many people were refused on March's first list, which stopped. The provider said so again, and two people agreed to a second list for the same month. */
  async function secondList(count: number) {
    await agreed(count);
    onSend = () => ({ refused: "other" });
    await quietly(() => hour(PAYDAY));
    const first = [...sends];
    expect((await db.payRun.findMany()).map(({ state }) => state)).toEqual(["stopped"]);
    finding("failed");
    expect([await nextList(after(2)), finds.toSorted()]).toEqual([BigInt(count) * 3000n, first.toSorted()]);
    [sends, finds, onSend] = [[], [], sent];
    return first;
  }

  it.each([
    ["is sent once somebody does", "failed", 1],
    ["isn't sent when the first one went after all", "paid", 0],
  ] as const)("hold up a second list's pay while nobody answers about the first, and it %s", async (_, says, went) => {
    const [first] = await secondList(1);
    finding("down");
    await quietly(() => day(after(24)));
    finds = [];
    // The hour asks about it once more, and nobody answers.
    expect(await hour(after(25))).toMatchObject({ did: { sends: { sent: 0, leftOut: 0, left: 1 } }, failed: [] });
    expect([sends, finds]).toEqual([[], [first!]]);
    finding(says);
    expect(await hour(after(26))).toMatchObject({
      did: { sends: { sent: went, leftOut: 1 - went, left: 0 } },
      failed: [],
    });
    // Either way they have their thirty dollars once.
    expect([sends.length, await whereMoneyIs()]).toEqual([went, "gone"]);
  });

  it("ask about three of those in a row that nobody answers about in an hour, and no more", async () => {
    const first = await secondList(4);
    await db.payoutCall.createMany({
      data: first.map(payoutId => ({ payoutId, what: "find" as const, answer: "down", at: after(24) })),
    });
    finding("down");
    expect(await hour(after(25))).toMatchObject({ did: { sends: { sent: 0, left: 4 } }, failed: [] });
    expect(finds).toHaveLength(3);
    [finds, onFind] = [[], key => ({ id: "co:" + key, status: "failed" })];
    expect(await hour(after(26))).toMatchObject({ did: { sends: { sent: 4, left: 0 } }, failed: [] });
    expect(finds.toSorted()).toEqual(first.toSorted());
  });

  it("ask about those that failed or came back before those that were paid", async () => {
    await agreed(5);
    await hour(PAYDAY);
    const [failed, back] = sends,
      ends = [failed!, back!].toSorted();
    onFind = key => ({ id: "co:" + key, status: key === failed ? "failed" : key === back ? "returned" : "paid" });
    await hour(after(1));
    for (const days of [1, 2, 3, 4]) {
      finds = [];
      await day(after(24 * days));
      expect([finds.length, finds.slice(0, 2).toSorted()]).toEqual([5, ends]);
    }
  });

  it("count a day's answer that didn't come as failed, and one that moved a payout as posted", async () => {
    await standing("paid");
    finding("down");
    await quietly(async () => {
      const { did, failed } = await day(after(24));
      expect(did.payouts).toMatchObject({ failed: 1, posted: 0 });
      expect(failed).toContain("payouts");
    });
    finding("returned");
    expect((await day(after(48))).did.payouts).toMatchObject({ failed: 0, posted: 1 });
  });

  it("move a payout all the way or not at all, wherever they stop", async () => {
    await standing("sending");
    finding("returned", { feeCents: 25, reason: "bank" });
    let stops = 0;
    await quietly(async () => {
      while ((await hour(after(1 + stops), stoppingAt(db, stops + 1))).failed?.length) {
        expect([(await theOne()).state, await whereMoneyIs(), await refusedAt(), await calls("find")]).toEqual([
          "sending",
          "aside",
          null,
          [],
        ]);
        expect(++stops).toBeLessThan(12);
      }
    });
    // The answer, the month and three entries, at the least.
    expect(stops).toBeGreaterThanOrEqual(5);
    expect(await books.accounts()).toMatchObject({ "coinflow:held": -25, "platform:costs": 25 });
    expect(await theOne()).toMatchObject({ state: "returned", turn: 1, reason: "bank", run: { state: "done" } });
  });
});

describe("someone whose account is gone", () => {
  /** Their payout was on its way as the purge came, which leaves the way it goes to. */
  async function gone() {
    await standing("sending");
    const { userId } = await theOne();
    await db.user.update({ where: { id: userId! }, data: { status: "deleted" } });
  }

  it.each<[Says, "gone" | "owed"]>([
    ["sent", "gone"],
    ["paid", "gone"],
    ["failed", "owed"],
    ["returned", "owed"],
  ])("keeps the way of a payout nobody knows about, and has none once it is %s", async (says, where) => {
    await gone();
    await hour(after(0.2));
    expect(await db.payoutWay.count()).toBe(1);
    finding(says, says === "failed" || says === "returned" ? { reason: "bank" } : {});
    await hour(after(1));
    expect([(await theOne()).state, await db.payoutWay.count(), await whereMoneyIs()]).toEqual([says, 0, where]);
  });

  it.each<[name: string, hours: number, state: Asked]>([
    ["a second try went through", 1, "sent"],
    ["it counts as never sent", 24, "failed"],
  ])("has none once %s", async (_, hours, state) => {
    await gone();
    onSend = sent;
    await hour(after(hours));
    expect([(await theOne()).state, await db.payoutWay.count()]).toEqual([state, 0]);
  });

  it.each<[name: string, hours: number, before: (runId: string) => unknown]>([
    [
      "its key was seen",
      1,
      () => {
        onSend = () => ({ seen: true });
      },
    ],
    [
      "a second try was told no",
      1,
      () => {
        onSend = () => ({ refused: "bank" });
      },
    ],
    ["the 23 hours are over", 23, () => {}],
    [
      "its list was stopped",
      0.2,
      runId =>
        asRequest(db, () => inLedger(tx => stopPayday(tx, { id: runId }, "The bank is closed.", "staff", at(PAYDAY)))),
    ],
    ["the bank was refused", 0.2, () => db.payoutWay.updateMany({ data: { refusedAt: PAYDAY } })],
  ])(
    "has none once it can't be sent again because %s, though nobody knows what became of it",
    async (_, hours, before) => {
      await gone();
      await before((await theOne()).runId);
      await hour(after(hours));
      expect([(await theOne()).state, await db.payoutWay.count(), await whereMoneyIs()]).toEqual([
        "sending",
        0,
        "aside",
      ]);
    },
  );

  it("is still written down as paid when a payout that failed went out after all, with no way left", async () => {
    await standing("failed");
    const { userId } = await theOne();
    await db.payoutWay.deleteMany();
    await db.user.update({ where: { id: userId! }, data: { status: "deleted" } });
    finding("paid");
    await day(after(24));
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["paid", "gone"]);
  });

  it("keeps the way of someone who is only leaving", async () => {
    await standing("sending");
    const { userId } = await theOne();
    await db.user.update({ where: { id: userId! }, data: { status: "pending_deletion" } });
    finding("paid");
    await hour(after(1));
    expect([(await theOne()).state, await db.payoutWay.count()]).toEqual(["paid", 1]);
  });
});

describe("what the provider answers in writing", () => {
  const DAY = 24;
  const ask = (id: string, now: Date) => asRequest(db, () => askAbout(root, id, at(now), port(), 20));
  const refusal = (error: unknown) => (error instanceof WrittenRefused ? error.problem : Promise.reject(error));
  /** Two presses, each right after the search was asked. Answers where the payout stands then, or why nothing was entered. */
  async function write(
    said: Written,
    now: Date,
    { number, between = () => {} }: { number?: string; between?: () => unknown } = {},
  ) {
    const { id, providerId } = await theOne();
    try {
      const asked = await ask(id, now);
      await between();
      await ask(id, now);
      return await asRequest(db, () =>
        inLedger(tx =>
          coinflowSaid(
            tx,
            { payoutId: id, said, number: number ?? providerId ?? (said === "never-sent" ? null : "co:written") },
            asked,
            at(now),
          ),
        ),
      );
    } catch (error) {
      return refusal(error);
    }
  }
  /** One that is `sending` for good: its key was there before, and no search finds it. */
  async function lostForGood() {
    await standing("sending");
    onSend = () => ({ seen: true });
    await hour(after(1));
  }

  it.each<[Written, Asked, "gone" | "owed"]>([
    ["arrived", "paid", "gone"],
    ["never-sent", "failed", "owed"],
    ["came-back", "returned", "owed"],
  ])("moves one that is sending: %s", async (said, ends, where) => {
    await lostForGood();
    expect(await write(said, after(DAY))).toBe("early");
    expect(await write(said, after(DAY + 1))).toBe(ends);
    expect(await theOne()).toMatchObject({
      state: ends,
      providerId: said === "never-sent" ? null : "co:written",
      reason: { arrived: null, "never-sent": "not-sent", "came-back": "bank" }[said],
      run: { state: said === "never-sent" ? "stopped" : "done" },
    });
    expect([await whereMoneyIs(), await refusedAt()]).toEqual([where, said === "came-back" ? after(DAY + 1) : null]);
    expect((await db.payoutCall.findMany({ where: { what: "written" } })).map(({ answer }) => answer)).toEqual([
      said === "never-sent" ? "never-sent none" : said + " none co:written",
    ]);
  });

  it.each<[Written, Asked, "gone" | "owed"]>([
    ["arrived", "paid", "gone"],
    ["never-sent", "failed", "owed"],
    ["came-back", "returned", "owed"],
  ])("moves one that is sent: %s", async (said, ends, where) => {
    await standing("sent");
    finding("sent");
    expect(await write(said, after(14 * DAY))).toBe("early");
    expect(await write(said, after(14 * DAY + 1))).toBe(ends);
    expect((await theOne()).providerId).toBe("co:" + (await theOne()).id);
    expect(await whereMoneyIs()).toBe(where);
  });

  it("takes only the number a payout has, or another one the search gave for it", async () => {
    await standing("sent");
    const now = after(14 * DAY + 1),
      { id } = await theOne();
    finding("sent");
    for (const said of ["arrived", "came-back", "never-sent"] as const)
      expect(await write(said, now, { number: "co:written" })).toBe("number");
    expect([(await theOne()).state, await db.payoutCall.count({ where: { what: "written" } })]).toEqual(["sent", 0]);
    onFind = () => ({ id: "co:second", status: "sent" });
    await hour(after(14 * DAY + 2));
    expect(await write("arrived", after(14 * DAY + 3), { number: "co:second" })).toBe("paid");
    // It keeps the first.
    expect((await theOne()).providerId).toBe("co:" + id);
  });

  it("takes a return for one that is paid at any time, and nothing else while nobody doubts it", async () => {
    await standing("paid");
    expect([await write("arrived", after(2)), await write("never-sent", after(2))]).toEqual(["early", "state"]);
    expect(await write("came-back", after(3))).toBe("returned");
    expect(await whereMoneyIs()).toBe("owed");
    expect(await write("came-back", after(4))).toBe("state");
  });

  it("takes one that is paid and stuck off the list when it arrived, moves no money, and puts it back when the search disagrees", async () => {
    await standing("paid");
    const listed = async (now: Date) => (await asRequest(db, () => unexplained(at(now)))).length,
      before = await books.entries();
    finding("stuck");
    await day(after(DAY));
    expect(await write("arrived", after(15 * DAY))).toBe("early");
    expect([
      await listed(after(15 * DAY + 1)),
      await write("arrived", after(15 * DAY + 1)),
      await listed(after(15 * DAY + 1)),
    ]).toEqual([1, "paid", 0]);
    await day(after(16 * DAY));
    expect([await listed(after(40 * DAY)), await write("arrived", after(40 * DAY))]).toEqual([0, "early"]);
    expect([await books.entries(), await whereMoneyIs(), (await theOne()).turn]).toEqual([before, "gone", 0]);
    finding("none");
    await ask((await theOne()).id, after(41 * DAY));
    expect([
      await listed(after(41 * DAY)),
      await write("arrived", after(41 * DAY)),
      await listed(after(41 * DAY)),
    ]).toEqual([1, "paid", 0]);
    // One that says the money is back moves it, as it always does.
    finding("returned");
    await ask((await theOne()).id, after(42 * DAY));
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["returned", "owed"]);
  });

  /** The same with another payout that was sent, and that one's number. */
  async function lostOfTwo() {
    await agreed(2);
    let other = "";
    onSend = one => {
      if (other) return { seen: true };
      other = "co:" + one.key;
      return sent(one);
    };
    await quietly(() => hour(PAYDAY));
    return { id: (await db.payout.findFirstOrThrow({ where: { state: "sending" } })).id, other };
  }

  it("wants a number, and not another payout's", async () => {
    const { id, other } = await lostOfTwo(),
      now = after(DAY + 1),
      asked = await ask(id, now);
    for (const number of [null, "", "two words", other]) {
      expect(
        await asRequest(db, () =>
          inLedger(tx => coinflowSaid(tx, { payoutId: id, said: "arrived", number }, asked, at(now))),
        ).catch(refusal),
        String(number),
      ).toBe("number");
    }
    expect((await asRequest(db, () => standsAt(id)))?.state).toBe("sending");
  });

  it.each([
    ["nobody answers", "down"],
    ["it answers about another payout", "changed"],
  ] as const)("isn't entered when %s between the second look and the yes: %s", async (_, no) => {
    const { id, other } = await lostOfTwo(),
      now = after(DAY + 1),
      asked = await ask(id, now);
    const yes = () =>
      asRequest(db, () =>
        inLedger(tx => coinflowSaid(tx, { payoutId: id, said: "never-sent", number: null }, asked, at(now))),
      ).catch(refusal);
    onFind = () => (no === "down" ? DOWN : { id: other, status: "paid" });
    await quietly(async () =>
      expect(await ask(id, now).then(({ search }) => search, refusal)).toBe(
        no === "down" ? "down" : "another:" + other,
      ),
    );
    expect([await yes(), (await db.payout.findUniqueOrThrow({ where: { id } })).state]).toEqual([no, "sending"]);
    // Nothing new is known, so the same answer counts as soon as the search is about this one again.
    finding("none");
    await ask(id, now);
    expect(await yes()).toBe("failed");
  });

  /** From now on the search answers about another payout, one of long ago that the provider has by this number. */
  async function another(number: string) {
    const day = new Date("2027-01-15T12:00:00Z"),
      { userId } = await theOne();
    const run = await db.payRun.create({
      data: {
        kind: "makers",
        period: `${1900 + ++made}-01`,
        state: "done",
        askId: "ask" + made,
        count: 1,
        totalCents: 1n,
        listHash: "h",
        startsOn: day,
        createdById: "staff",
        createdAt: day,
      },
    });
    await db.payout.create({
      data: {
        runId: run.id,
        userId,
        wayId: "gone",
        cents: 1,
        sentCents: 1,
        providerId: number,
        state: "failed",
        reason: "bank",
        sendingAt: day,
        endedAt: day,
        createdAt: day,
      },
    });
    onFind = () => ({ id: number, status: "paid" });
  }
  /** What two people enter about this one, each right after the search was asked. Answers where it stands then, or why nothing was entered. */
  async function enter(id: string, said: Written, number: string | null, now: Date) {
    let ends: Asked | string = "";
    await quietly(async () => {
      const asked = await ask(id, now);
      await ask(id, now);
      ends = await asRequest(db, () =>
        inLedger(tx => coinflowSaid(tx, { payoutId: id, said, number }, asked, at(now))),
      ).catch(refusal);
    });
    return ends;
  }
  const theOnly = (id: string) => db.payout.findUniqueOrThrow({ where: { id } });
  /** Whether it is on the list for the provider, and whether nobody knows if its person can be paid again. */
  const waits = async (id: string, now: Date) =>
    asRequest(db, async () => [
      (await unexplained(at(now), id)).map(({ state, odd }) => [state, odd]),
      (await unsettled()).map(one => one.id),
    ]);

  it.each(["failed", "returned"] as const)(
    "explains one that is %s while the search answers about the same other payout, and no longer",
    async state => {
      await standing(state);
      const { id } = await theOne(),
        before = await books.entries(),
        own = "co:" + id;
      await another("co:other");
      expect((await quietly(() => day(after(DAY)))).join()).toContain(
        `Payout ${id} was found with the number of another one`,
      );
      expect(await waits(id, after(DAY))).toEqual([[[state, true]], [id]]);
      // We have its number, so the letter has to name that one. The other payout's is about the other payout.
      for (const number of [null, "co:other", "co:written"])
        expect(await enter(id, "never-sent", number, after(DAY)), String(number)).toBe("number");
      expect(await enter(id, "never-sent", own, after(DAY))).toBe(state);
      expect([await waits(id, after(DAY)), await books.entries()]).toEqual([[[], []], before]);
      // It can't be entered twice, and the same answer again is no news, however often it comes.
      expect(await enter(id, "never-sent", own, after(DAY))).toBe("state");
      for (const days of [2, 3]) expect((await quietly(() => day(after(days * DAY)))).join()).not.toContain(id);
      expect(await waits(id, after(3 * DAY))).toEqual([[], []]);
      // One more number is news, and so is the first one after that.
      await another("co:third");
      await quietly(() => day(after(4 * DAY)));
      expect(await waits(id, after(4 * DAY))).toEqual([[[state, true]], [id]]);
      onFind = () => ({ id: "co:other", status: "paid" });
      await quietly(() => day(after(5 * DAY)));
      expect(await waits(id, after(5 * DAY))).toEqual([[[state, true]], [id]]);
      expect(await enter(id, "came-back", own, after(5 * DAY))).toBe(state);
      expect([await waits(id, after(5 * DAY)), await books.entries(), (await theOnly(id)).turn]).toEqual([
        [[], []],
        before,
        1,
      ]);
      // What the search says about this one counts as ever.
      onFind = key => ({ id: "co:" + key, status: "paid" });
      await ask(id, after(6 * DAY));
      expect([(await theOnly(id)).state, await whereMoneyIs()]).toEqual(["paid", "gone"]);
    },
  );

  it.each(["failed", "returned"] as const)("moves one that is %s when the letter says that it arrived", async state => {
    await standing(state);
    const { id } = await theOne();
    await another("co:other");
    expect(await enter(id, "arrived", "co:" + id, after(DAY))).toBe("paid");
    expect([await whereMoneyIs(), await waits(id, after(DAY))]).toEqual(["gone", [[], []]]);
    await quietly(() => day(after(2 * DAY)));
    expect([(await theOnly(id)).state, await waits(id, after(40 * DAY))]).toEqual(["paid", [[], []]]);
    onFind = key => ({ id: "co:" + key, status: "returned" });
    await ask(id, after(41 * DAY));
    expect([(await theOnly(id)).state, await whereMoneyIs()]).toEqual(["returned", "owed"]);
  });

  it.each(["failed", "returned"] as const)(
    "takes a later letter that says one that is %s arrived over an older one, while the search answers about the same other payout",
    async state => {
      await standing(state);
      const { id } = await theOne(),
        own = "co:" + id,
        now = after(2 * DAY);
      const can = () =>
        asRequest(db, async () =>
          (await lostPayouts({ picked: id, alone: true }, at(now))).map(({ lost, can }) => [lost, can]),
        );
      await another("co:other");
      expect([await enter(id, "never-sent", own, after(DAY)), await can()]).toEqual([state, [[false, ["arrived"]]]]);
      for (const said of ["never-sent", "came-back"] as const)
        expect(await enter(id, said, own, now), said).toBe("state");
      expect(await enter(id, "arrived", "co:other", now)).toBe("number");
      expect([await enter(id, "arrived", own, now), await whereMoneyIs(), await waits(id, now)]).toEqual([
        "paid",
        "gone",
        [[], []],
      ]);
      // The newest one counts, whatever it says.
      expect([await enter(id, "came-back", own, now), await whereMoneyIs(), await waits(id, now)]).toEqual([
        "returned",
        "owed",
        [[], []],
      ]);
      // Once the search says something about this one, that counts and no letter.
      finding("failed");
      expect([await enter(id, "arrived", own, now), await can()]).toEqual(["state", [[false, []]]]);
    },
  );

  it("is asked about for 75 days from its letter, however long ago it ended, and after that until somebody answers", async () => {
    await standing("failed");
    const { id } = await theOne(),
      asked = async (days: number) => {
        finds = [];
        await quietly(() => day(after(days * DAY)));
        return finds;
      };
    await another("co:other");
    expect(await enter(id, "never-sent", "co:" + id, after(90 * DAY))).toBe("failed");
    expect([await asked(164), await asked(166)]).toEqual([[id], []]);
    // While nobody answers, nobody knows whether they can be paid again. It isn't on the list for the provider once more.
    onFind = () => DOWN;
    expect(await ask(id, after(167 * DAY)).catch(refusal)).toBe("down");
    expect([await waits(id, after(167 * DAY)), await asked(168)]).toEqual([[[], [id]], [id]]);
    finding("paid");
    expect([
      await asked(169),
      (await theOnly(id)).state,
      await whereMoneyIs(),
      await waits(id, after(169 * DAY)),
    ]).toEqual([[id], "paid", "gone", [[], []]]);
  });

  it("says nothing about a bank that was saved again after the money came back", async () => {
    await standing("returned");
    const { id, userId } = await theOne();
    await db.payoutWay.create({
      data: {
        id: "again",
        userId: userId!,
        kind: "bank",
        token: "fake-bank:" + userId,
        last4: "4417",
        addedAt: after(30),
      },
    });
    await another("co:other");
    expect(await enter(id, "came-back", "co:" + id, after(2 * DAY))).toBe("returned");
    expect((await db.payoutWay.findMany({ orderBy: { addedAt: "asc" } })).map(({ refusedAt }) => refusedAt)).toEqual([
      after(2 * DAY),
      null,
    ]);
  });

  it("takes the letter at once for one that is sent or paid, when the search answers about another payout", async () => {
    await standing("paid");
    const { id } = await theOne(),
      before = await books.entries();
    await another("co:other");
    await quietly(() => ask(id, after(2)));
    expect(await waits(id, after(2))).toEqual([[["paid", true]], []]);
    expect(await enter(id, "never-sent", "co:" + id, after(2))).toBe("state");
    expect(await enter(id, "arrived", "co:" + id, after(2))).toBe("paid");
    expect([await waits(id, after(60 * DAY)), await books.entries()]).toEqual([[[], []], before]);
  });

  it("puts back the pay of one that is sent and never went, and that person can be paid again", async () => {
    await standing("sent");
    const { id } = await theOne();
    await another("co:other");
    expect(await enter(id, "never-sent", "co:" + id, after(2))).toBe("failed");
    expect([await whereMoneyIs(), await waits(id, after(2))]).toEqual(["owed", [[], []]]);
  });

  it("isn't entered when the search says something else at the second press, or says what became of it", async () => {
    await standing("sent");
    const now = after(15 * DAY);
    finding("sent");
    // The table does nothing with this, and still it is news.
    expect(await write("never-sent", now, { between: () => finding("stuck") })).toBe("changed");
    expect((await theOne()).state).toBe("sent");
    expect(await write("never-sent", now, { between: () => finding("paid") })).toBe("changed");
    expect((await theOne()).state).toBe("paid");
    expect(await db.payoutCall.count({ where: { what: "written" } })).toBe(0);
  });

  it("isn't entered when nobody answers, or on a search from a while ago", async () => {
    await lostForGood();
    const now = after(DAY + 1),
      { id } = await theOne();
    expect(await write("arrived", now, { between: () => finding("down") })).toBe("down");
    finding("none");
    const asked = await ask(id, now);
    expect(
      await asRequest(db, () =>
        inLedger(tx =>
          coinflowSaid(tx, { payoutId: id, said: "never-sent", number: null }, asked, at(after(DAY + 1.1))),
        ),
      ).catch(refusal),
    ).toBe("old");
    expect(
      await asRequest(db, () => askAbout({ auth: { production: true } } as never, id, at(now))).catch(refusal),
    ).toBe("off");
    expect((await theOne()).state).toBe("sending");
  });

  it("lasts while the search goes on saying what it did, for thirty days, and ends with the first thing it says instead", async () => {
    await standing("sent");
    finding("sent");
    expect(await write("never-sent", after(15 * DAY))).toBe("failed");
    for (let n = 16; n <= 45; n++) {
      // A day with no answer is no news.
      finding(n % 7 ? "sent" : "down");
      await quietly(() => day(after(n * DAY)));
    }
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["failed", "owed"]);
    finding("paid");
    await ask((await theOne()).id, after(46 * DAY));
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["paid", "gone"]);
  });

  it("isn't undone by a search that goes on saying paid, and is by one that says it went after all", async () => {
    await standing("paid");
    expect(await write("came-back", after(2))).toBe("returned");
    await day(after(DAY));
    expect((await theOne()).state).toBe("returned");
    for (const says of ["stuck", "paid"] as const) {
      finding(says);
      await day(after(says === "stuck" ? 2 * DAY : 3 * DAY));
    }
    expect([(await theOne()).state, await whereMoneyIs()]).toEqual(["paid", "gone"]);
  });

  it("is asked for once nobody can explain a payout", async () => {
    const listed = async (now: Date) =>
      (await asRequest(db, () => unexplained(at(now)))).map(({ state, cents }) => [state, cents]);
    await lostForGood();
    expect([await listed(after(DAY)), await listed(after(DAY + 1))]).toEqual([[], [["sending", 3000]]]);
    // The hour counts it and says so, and has not failed for that.
    expect(await hour(after(DAY))).toMatchObject({ did: { unexplained: 0 }, failed: [] });
    expect(
      await quietly(async () =>
        expect(await hour(after(DAY + 1))).toMatchObject({ did: { unexplained: 1 }, failed: [] }),
      ),
    ).toEqual(["Payouts nobody can explain: 1"]);
    finding("sent");
    await hour(after(DAY + 2));
    expect([await listed(after(15 * DAY + 2)), await listed(after(15 * DAY + 3))]).toEqual([[], [["sent", 3000]]]);
    finding("paid");
    await hour(after(16 * DAY));
    finding("stuck");
    await day(after(17 * DAY));
    // Days with no answer don't end it, and any other answer does.
    finding("down");
    await quietly(() => day(after(18 * DAY)));
    expect([await listed(after(31 * DAY)), await listed(after(31 * DAY + 1))]).toEqual([[], [["paid", 3000]]]);
    finding("paid");
    await day(after(32 * DAY));
    expect(await listed(after(60 * DAY))).toEqual([]);
  });
});

describe("someone refused on two lists with no bank or wallet to blame", () => {
  it("is counted by the hour, which fails for it no more than for one nobody can explain", async () => {
    const {
      people: [userId],
    } = await agreed();
    onSend = () => ({ refused: "person" });
    expect(await hour(PAYDAY)).toMatchObject({ did: { refusedTwice: 0 }, failed: [] });
    await db.payRun.create({
      data: {
        kind: "makers",
        period: "2027-02",
        state: "done",
        askId: "february",
        count: 1,
        totalCents: 100n,
        listHash: "h",
        startsOn: new Date("2027-03-15"),
        createdById: "staff",
        createdAt: EARLY,
        payouts: {
          create: {
            userId: userId!,
            wayId: "way",
            cents: 100,
            sentCents: 100,
            state: "failed",
            reason: "other",
            createdAt: EARLY,
          },
        },
      },
    });
    expect(
      await quietly(async () => expect(await hour(after(1))).toMatchObject({ did: { refusedTwice: 1 }, failed: [] })),
    ).toEqual(["People whose pay was refused on two lists: 1"]);
  });
});

describe("a thousand orders of crash, retry, late answer, stop, pause and hold", () => {
  // Ten lists of a hundred people. Each has its own seed, so one that fails can be run again by itself.
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    "end every payout where the provider has it, or with its written answer: seed %p",
    async seed => {
      let state = seed * 104_729;
      const next = (below: number) => ((state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0) >>> 8) % below;
      const chance = (percent: number) => next(100) < percent,
        pick = <T>(list: readonly T[]) => list[next(list.length)]!;
      /** What the provider has, by our key. Once it is `calm` it answers every look, and what it says doesn't change any more. */
      const theirs = new Map<string, Says>(),
        ENDS = ["paid", "paid", "failed", "returned"] as const;
      // Five days late, so that what is lost here is still asked about each day after April's payday: that goes on for 30 days.
      let calm = false,
        now = after(5 * 24);
      const lost = (): Promise<Said> =>
        chance(50) ? Promise.reject(new Error("no answer")) : Promise.resolve({ unsure: true });

      /** The provider never says a word about these. They count as lost, and are owed again. */
      const mute = new Set<string>();
      onSend = one => {
        if (mute.has(one.key)) return lost();
        const has = theirs.has(one.key);
        // It has this key already, and its answer to that isn't always the same.
        if (has)
          return pick<() => Said | Promise<Said>>([
            () => ({ seen: true }),
            () => ({ short: true }),
            () => ({ refused: "other" }),
            lost,
            () => sent(one),
          ])();
        if (chance(60)) {
          theirs.set(one.key, calm ? pick(ENDS) : "sent");
          return chance(25) ? lost() : sent(one);
        }
        // It says that it had the key, and never finds it.
        if (chance(5)) return { seen: true };
        if (chance(70)) return lost();
        if (chance(30)) theirs.set(one.key, "stuck");
        return { refused: pick(["bank", "person"] as const) };
      };
      onFind = key => {
        const status = theirs.get(key);
        return !calm && chance(10) ? DOWN : status ? { id: "co:" + key, status, feeCents: 25 } : NONE;
      };
      const LATER: Record<Says, readonly Says[]> = {
        sent: ["sent", "paid", "paid", "paid", "failed", "returned", "stuck"],
        paid: ["paid", "paid", "paid", "paid", "paid", "failed", "returned", "stuck"],
        failed: ["failed", "failed", "failed", "failed", "sent"],
        returned: ["returned", "returned", "returned", "returned", "sent"],
        stuck: ["stuck", "stuck", "failed", "paid"],
      };

      const { runId, people } = await agreed(100),
        runState = async () => (await db.payRun.findUniqueOrThrow({ where: { id: runId } })).state;
      for (const { id } of await db.payout.findMany({ orderBy: { id: "asc" }, select: { id: true } }))
        if (chance(10)) mute.add(id);
      /** What staff can do meanwhile. Payday is on again for the last ones. */
      async function staff(round: number) {
        if (round === 10 || (round < 10 && chance(20))) {
          const off = round < 10 && chance(50);
          await db.staffSwitch.upsert({
            where: { name: "payouts" },
            create: { name: "payouts", off, why: "", byId: "staff", at: now },
            update: { off },
          });
        }
        if (chance(20))
          await db.accountHold.create({
            data: { userId: pick(people), kind: "for_good", reason: "fraud", fromAt: now, madeById: "staff" },
          });
        if (chance(3) && (await runState()) === "approved")
          await asRequest(db, () =>
            inLedger(tx => stopPayday(tx, { id: runId }, "The bank is closed.", "staff", at(now))),
          );
      }
      await quietly(async () => {
        for (let round = 0; round < 12 || (await db.payout.count({ where: { state: "ready" } })); round++) {
          expect(round).toBeLessThan(80);
          await staff(round);
          // Half of the hours stop somewhere, for one row or a few.
          await hour(now, chance(50) ? stoppingAt(db, 1 + next(80), 1 + next(3)) : db);
          if (round % 5 === 4) await day(now);
          for (const [key, status] of theirs) theirs.set(key, pick(LATER[status]));
          now = new Date(now.getTime() + (1 + next(4)) * 3_600_000);
        }
        calm = true;
        for (const [key, status] of theirs) if (status === "sent") theirs.set(key, pick(ENDS));
        // A day of tries, a day of silence, and what is left of both.
        for (let n = 0; n < 9; n++) {
          await hour(now);
          now = new Date(now.getTime() + 6 * 3_600_000);
        }
        // Those that ended before the provider changed its mind for the last time.
        await day(now);
        await hour(now);
      });

      const FITS: Record<Says, readonly string[]> = {
        sent: [],
        paid: ["paid"],
        failed: ["failed", "returned"],
        returned: ["failed", "returned"],
        stuck: ["sent", "paid", "failed", "returned"],
      };
      const payouts = await db.payout.findMany({ include: { calls: { orderBy: { at: "asc" } } } }),
        expected: Record<string, number> = { "studios:2027-03": 300_000 },
        wait: typeof payouts = [];
      const add = (account: string, cents: number) => {
        expected[account] = (expected[account] ?? 0) + cents;
      };
      const hold = (userId: string | null, stands: string, cents: number) =>
        add(
          stands === "sending"
            ? "payouts:sending"
            : stands === "sent" || stands === "paid"
              ? "coinflow:held"
              : `maker:${userId}:payable`,
          cents,
        );
      const leftNow = () => Object.fromEntries(Object.entries(expected).filter(([, cents]) => cents));
      for (const { id, userId, state: stands, calls: said } of payouts) {
        const status = theirs.get(id),
          answers = said.map(({ answer }) => answer),
          no = answers.findIndex(answer => answer === "seen" || answer === "short" || answer.startsWith("refused:"));
        const fits =
          stands === "left_out"
            ? answers.length
              ? []
              : ["left_out"]
            : status
              ? FITS[status]
              : answers.includes("seen")
                ? ["sending"]
                : ["failed"];
        expect(fits, `${id}: ${status ?? "none"} after ${answers.join(" ")}`).toContain(stands);
        if (no >= 0) expect(answers.slice(no), id).not.toContain("asking");
        hold(userId, stands, -3000);
        if (status) {
          add("coinflow:held", -25);
          add("platform:costs", 25);
        }
        if (stands === "sending") wait.push(payouts.find(payout => payout.id === id)!);
      }
      expect(payouts).toHaveLength(100);
      expect(await books.accounts()).toEqual(leftNow());
      const stopped = (await runState()) === "stopped";
      if (!stopped) expect(await runState()).toBe(wait.length ? "approved" : "done");

      // The ones no search explains are on the list, and end with what two people enter.
      const listed = await asRequest(db, () => unexplained(at(now)));
      expect(
        listed
          .filter(({ state: stands }) => stands === "sending")
          .map(({ id }) => id)
          .sort(),
      ).toEqual(wait.map(({ id }) => id).sort());
      for (const { id, userId } of wait) {
        const said = pick(["arrived", "never-sent", "came-back"] as const);
        const asked = await asRequest(db, () => askAbout(root, id, at(now), port(), 20));
        const ends = await asRequest(db, () =>
          inLedger(tx =>
            coinflowSaid(
              tx,
              { payoutId: id, said, number: said === "never-sent" ? null : "written:" + id },
              asked,
              at(now),
            ),
          ),
        );
        hold(userId, "sending", 3000);
        hold(userId, ends, -3000);
      }
      await quietly(() => day(new Date(now.getTime() + 24 * 3_600_000)));
      expect(await books.accounts()).toEqual(leftNow());
      const { state: finalState, why } = await db.payRun.findUniqueOrThrow({
        where: { id: runId },
        select: { state: true, why: true },
      });
      expect(await db.payout.count({ where: { state: { in: ["ready", "sending"] } } })).toBe(0);
      if (stopped) expect(finalState).toBe("stopped");
      else if (!wait.length) expect(finalState).toBe("done");
      else if (finalState !== "done") {
        expect(finalState).toBe("stopped");
        expect(["Coinflow refused too many at once for it to be their banks", "Nothing on it was sent"]).toContain(
          why ?? "",
        );
      }

      // April has $30 more for each of them, and a list of its own. Everyone on it gets what they are owed of both months, and what was lost is in that.
      await books.final(APRIL, ...people.map((id): [string, number] => [id, 3000]));
      add("studios:2027-04", 300_000);
      for (const userId of people) add(`maker:${userId}:payable`, -3000);
      onSend = one => {
        theirs.set(one.key, "paid");
        return sent(one);
      };
      const second = await listAt(NEXT_LIST);
      await quietly(async () => {
        for (const hours of [0, 1, 2]) await hour(new Date(NEXT_PAYDAY.getTime() + hours * 3_600_000));
      });
      const again = await db.payout.findMany({ where: { runId: second } });
      for (const { id, userId, state: stands, sentCents } of again) {
        expect([stands, sentCents], id).toEqual(["paid", -expected[`maker:${userId}:payable`]!]);
        add(`maker:${userId}:payable`, sentCents!);
        add("coinflow:held", -sentCents! - 25);
        add("platform:costs", 25);
      }
      expect(await books.accounts()).toEqual(leftNow());

      // Then the provider finds the ones that were lost, and they did arrive. Whoever was paid again has that money twice, so it comes off what they earn next.
      const late = payouts.filter(({ id }) => mute.has(id)).filter(({ state: stands }) => stands === "failed"),
        twice = late.filter(one => again.some(({ userId }) => userId === one.userId));
      if (!stopped) expect(twice.length).toBeGreaterThan(0);
      for (const { id, userId } of late) {
        theirs.set(id, "paid");
        hold(userId, "failed", 3000);
        hold(userId, "paid", -3000);
        add("coinflow:held", -25);
        add("platform:costs", 25);
      }
      await quietly(() => day(new Date(NEXT_PAYDAY.getTime() + 24 * 3_600_000)));
      expect(await books.accounts()).toEqual(leftNow());
      expect(await db.payout.count({ where: { id: { in: late.map(({ id }) => id) }, state: "paid" } })).toBe(
        late.length,
      );
      expect(twice.map(({ userId }) => expected[`maker:${userId}:payable`])).toEqual(twice.map(() => 3000));
    },
    240_000,
  );
});

describe("one that counted as lost and arrived after all", () => {
  /** Nobody hears of the first one for two days, so it is owed again, and March gets a second list. */
  async function lost() {
    const {
        people: [userId],
      } = await agreed(),
      account = `maker:${userId}:payable`;
    onSend = unsure;
    await quietly(async () => {
      await hour(PAYDAY);
      for (let n = 1; n <= 45; n++) await hour(after(n));
      await hour(after(46.1));
    });
    const first = await theOne();
    expect(first).toMatchObject({ state: "failed", reason: "not-sent", run: { state: "stopped" } });
    onSend = sent;
    return { userId: userId!, account, first: first.id, second: await listAt(after(48)) };
  }
  const onList = (runId: string) => db.payout.findFirstOrThrow({ where: { runId } });
  /** The provider says this of the first one, and that any other was paid. */
  const says = (first: string, status: Says | "none") => {
    onFind = key =>
      key === first && status === "none"
        ? NONE
        : { id: "co:" + key, status: key === first ? (status as Says) : "paid" };
  };

  it("isn't paid a second time when that is known before the next list goes out", async () => {
    const { first, second } = await lost();
    says(first, "paid");
    await day(after(49));
    expect(await whereMoneyIs()).toBe("gone");
    sends = [];
    await hour(after(50));
    expect([sends, (await onList(second)).state, (await onList(second)).reason]).toEqual([[], "left_out", "nothing"]);
    expect(await whereMoneyIs()).toBe("gone");
  });

  it("comes off what they earn next when they were paid again meanwhile, and nobody is asked to send it back", async () => {
    const { userId, account, first, second } = await lost();
    says(first, "none");
    await hour(after(49));
    await hour(after(50));
    expect([(await onList(second)).state, await whereMoneyIs()]).toEqual(["paid", "gone"]);
    says(first, "paid");
    await day(after(72));
    expect((await db.payout.findMany({ select: { state: true } })).map(({ state }) => state)).toEqual(["paid", "paid"]);
    // Both are gone, and they owe the $30 of one of them.
    expect(await books.accounts()).toEqual({ "studios:2027-03": 3000, "coinflow:held": -6000, [account]: 3000 });
    // Known for good: asked again, nothing more happens.
    await day(after(96));
    expect((await books.accounts())[account]).toBe(3000);
    // April made them $60, so its payday brings $30.
    await books.final(APRIL, [userId, 6000]);
    const next = await listAt(NEXT_LIST);
    await hour(NEXT_PAYDAY);
    expect([(await onList(next)).sentCents, (await books.accounts())[account]]).toEqual([3000, undefined]);
  });
});
