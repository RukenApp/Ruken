import { afterAll, beforeAll, beforeEach, describe, expect, it, spyOn, type Mock } from "bun:test";
import { takingsOf } from "../../../src/features/money/adapters.ts";
import { addMonths, monthOf } from "../../../src/features/money/calendar.ts";
import type { Takings } from "../../../src/features/money/ports.ts";
import { disputeRoom, disputesRoom, disputesRow, staffLoad, type Access } from "../../../src/features/staff/staff.ts";
import type { DisputeView, Losing } from "../../../src/features/staff/rooms/disputes.browser.ts";
import { asRequest } from "../../support/books.ts";
import { codeApps, numbersNow, sealKey, wrongNumbers } from "../../support/code-app.ts";
import { bankSays, disputed, hears, sharesWith } from "../../support/dispute.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The staff's room for disputes. With the fake's fee, $4.99 is 44 of fee, 319 for the maker and 136 for Ruken, and $9.99 is 59 of fee, 470 for the pool and 470 for Ruken.
const origin = "http://localhost:5173",
  crew = { ava: "owner", sam: "lead", noor: "money", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("dispute" + who).padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
const rootOf = (production = false) =>
  ({ auth: { baseURL: origin, secret: "test", production }, staff: { sealKey } }) as unknown as App.Locals["root"];
let told: Mock<Takings["answer"]>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test" } });
}, 60_000);
afterAll(async () => {
  told?.mockRestore();
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await db.staffAsk.updateMany({
    where: { answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: idOf("ava") },
  });
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
  await codeApps(db, ...people.map(idOf));
  told?.mockRestore();
  told = spyOn(takingsOf(rootOf()), "answer").mockImplementation(async () => "done");
});

const event = (who: Who, params: object, body?: object, { production = false, from = origin } = {}) =>
  ({
    params,
    url: new URL(origin),
    locals: { root: rootOf(production), viewer: { userId: idOf(who), name: who }, staff: here[who] },
    request: new Request(origin, {
      method: body ? "PUT" : "GET",
      body: body && JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json" },
    }),
  }) as never;
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
const reads = <T>(who: Who, read: (access: Access) => Promise<T>) =>
  inside(() => staffLoad(event(who, {}), "money_see", read));
const page = (who: Who, id: string) => reads(who, access => disputeRoom(access, id));
const list = (who: Who = "noor") => reads(who, access => disputesRoom(access, rootOf()));
const row = (who: Who = "noor") => reads(who, disputesRow);
/** A yes answers the page itself, whose `now` is the time, and a no has the page in its own `now`. */
type Said = { says?: string; code?: string; now?: DisputeView | number } & Partial<Omit<DisputeView, "now">>;
async function press(who: Who, id: string, body: object, more?: Parameters<typeof event>[3]) {
  const { PUT } = await import("../../../src/routes/api/staff/money/disputes/[dispute=id]/+server.ts");
  const response = await inside(async () => PUT(event(who, { dispute: id }, body, more))),
    raw = await response.text(),
    said = (raw ? JSON.parse(raw) : {}) as Said;
  return {
    status: response.status,
    says: said.says,
    code: said.code,
    now: (typeof said.now === "object" ? said.now : said.id ? said : null) as DisputeView | null,
  };
}
async function answer(who: Who, id: string, body: object) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  const response = await inside(async () => PUT(event(who, { id }, body))),
    raw = await response.text(),
    said = (raw ? JSON.parse(raw) : {}) as { says?: string; code?: string };
  return { status: response.status, says: said.says, code: said.code };
}
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const FIGHT = "They bought the hat on the 6th and played for 6 hours since.",
  WHY = "They never opened the game.";
const gives = async (more: object = {}) => ({
  giveBack: true,
  why: WHY,
  code: await numbersNow(),
  alone: false,
  ...more,
});
const yes = async (typed?: string) => ({ do: "yes", code: typed ?? (await numbersNow()) });
const state = async (id: string) => {
  const { state, answer } = await db.moneyDispute.findUniqueOrThrow({ where: { id } });
  return [state, answer];
};
const lines = async (id: string) =>
  (
    await db.staffRecord.findMany({
      where: { subjectKind: "dispute", subjectId: id },
      orderBy: [{ at: "asc" }, { action: "asc" }],
    })
  ).map(({ action, actorId, why, doneAlone }) => [action, people.find(who => idOf(who) === actorId), why, doneAlone]);
/** Asks for the second yes, as Noor. */
async function asked(id: string) {
  const { status, now } = await press("noor", id, await gives());
  expect([status, now?.ask?.mine]).toEqual([200, true]);
  return now!.ask!.id;
}
const sum = ({ maker, pool, later, tax, ruken, costs }: Losing) =>
  (maker?.cents ?? 0) + pool + later + tax + ruken + costs;
const NOTHING = { pool: 0, later: 0, tax: 0, again: false },
  OVER = "This was answered, or the bank has decided. Nothing changed.";

describe("what the page says before anybody answers", () => {
  it("lists what a bank asks back, and says on the money page how many need an answer", async () => {
    const { id, buyer } = await disputed(db);
    expect(await list()).toMatchObject({
      rows: [{ id, name: buyer, cents: 499, thing: "Hat", state: "open", ask: null, giving: false }],
      coming: [],
      sure: true,
      asks: [],
      refunds: [
        { month: monthOf(Date.now()), n: 0 },
        { month: addMonths(monthOf(Date.now()), -1), n: 0 },
      ],
    });
    expect(await row()).toEqual({ n: 1, ask: null });
    await asked(id);
    expect([await row(), await row("ava"), (await list("ava")).rows[0]!.ask]).toEqual([
      { n: 0, ask: "asked" },
      { n: 0, ask: "yours" },
      "yours",
    ]);
  });

  it("says that Coinflow has more when a payment waits, and when it didn't answer", async () => {
    const { books, game, studio } = await disputed(db),
      late = await books.sale(game, studio, new Date(Date.now() - 864e5).toISOString()),
      asks = spyOn(takingsOf(rootOf()), "disputes");
    try {
      asks.mockImplementation(async () => [bankSays(late, "open")]);
      expect(await list()).toMatchObject({ coming: [{ cents: 499 }], sure: true });
      asks.mockImplementation(async () => {
        throw new Error("no answer");
      });
      expect(await list()).toMatchObject({ coming: [], sure: false, rows: [{ state: "open" }] });
    } finally {
      asks.mockRestore();
    }
  });

  it.each([
    ["extra", { maker: { cents: 319 }, ruken: 136, costs: 44 }],
    ["membership", { maker: null, pool: 470, ruken: 470, costs: 59 }],
  ] as const)("says where the money of an %s comes from, and the books then take just that", async (kind, places) => {
    const { books, id, payment, cents } = await disputed(db, { kind }),
      before = await books.accounts(),
      { losing } = await page("lena", id);
    expect(losing).toMatchObject({ ...NOTHING, month: monthOf(Date.now()), ...places });
    expect(sum(losing!)).toBe(cents);
    expect((await page("lena", id)).payment).toBe(
      (await db.moneyIn.findUniqueOrThrow({ where: { paymentId: "pay-" + payment } })).id,
    );
    // Looking wrote nothing.
    expect(await books.accounts()).toEqual(before);
    await hears(db, bankSays(payment, "lost", { cents }));
    const lost = await page("lena", id);
    expect(lost).toMatchObject({ state: "lost", losing, turned: false, ask: null });
    // The bank had the money, and now it is gone.
    const now = await books.accounts(),
      month = losing!.month,
      moved = (account: string) => (now[account] ?? 0) - (before[account] ?? 0);
    expect([
      moved("studios:" + month),
      moved("pool:premium:" + month),
      moved(kind === "extra" ? "platform:revenue:extras" : "platform:revenue:premium"),
      moved("platform:costs"),
      moved("bank:disputed"),
    ]).toEqual([losing!.maker?.cents ?? 0, losing!.pool, losing!.ruken, losing!.costs, -cents]);
    await hears(db, bankSays(payment, "won", { cents }));
    expect(await page("lena", id)).toMatchObject({ state: "won", losing: null, turned: true });
  });

  it("isn't there for someone with no money room, nor while money is off", async () => {
    const { id } = await disputed(db);
    await expect(page("kai", id)).rejects.toMatchObject({ status: 404 });
    await expect(page("noor", "nodispute".padEnd(24, "0"))).rejects.toMatchObject({ status: 404 });
    expect((await press("noor", id, { fight: FIGHT }, { production: true })).status).toBe(404);
    expect((await press("lena", id, { fight: FIGHT })).status).toBe(404);
    expect((await press("noor", id, { fight: FIGHT }, { from: "https://other.test" })).status).toBe(403);
    expect(told).not.toHaveBeenCalled();
  });
});

/** Coinflow's answer waits until `go()`. `asked` is once it was asked. */
function slowly() {
  let go!: () => void, asked!: () => void;
  const gate = new Promise<void>(open => {
      go = open;
    }),
    once = new Promise<void>(open => {
      asked = open;
    });
  told.mockImplementation(async () => {
    asked();
    await gate;
    return "done";
  });
  return { go, asked: once };
}
const SENDING = "An answer is on its way to Coinflow. Nothing more was sent. Wait a minute, then look again.";
/** The claim is as old as one whose press died. */
const died = (id: string, state: "sending" | "unsure" = "unsure") =>
  db.disputeFight.create({ data: { disputeId: id, state, at: new Date(Date.now() - 120_000) } });

describe("fighting one", () => {
  it("sends one answer when two people press at once, and keeps no words that weren't sent", async () => {
    const { id } = await disputed(db),
      slow = slowly(),
      OTHER = "They played it every day.";
    const both = [press("noor", id, { fight: FIGHT }), press("ava", id, { fight: OTHER })];
    // The one that lost is told while the other still waits for Coinflow.
    expect(await Promise.race(both)).toMatchObject({ status: 409, says: SENDING, now: { state: "open" } });
    await slow.asked;
    slow.go();
    const [noor, ava] = await Promise.all(both),
      won = noor!.status === 200 ? { who: "noor", words: FIGHT } : { who: "ava", words: OTHER };
    expect([noor!.status, ava!.status].sort()).toEqual([200, 409]);
    expect(told.mock.calls.map(([, how]) => how)).toEqual([{ fight: won.words }]);
    expect(await lines(id)).toEqual([["dispute.fight", won.who, won.words, false]]);
    expect(await page("sam", id)).toMatchObject({ state: "answered", answer: "fight", answered: won });
  });

  it("takes no ask to give it back while an answer waits for Coinflow", async () => {
    const { id } = await disputed(db),
      slow = slowly(),
      fight = press("noor", id, { fight: FIGHT });
    await slow.asked;
    expect(await press("ava", id, await gives())).toMatchObject({
      status: 409,
      says: SENDING,
      now: { state: "open", ask: null },
    });
    slow.go();
    expect((await fight).status).toBe(200);
    expect([
      told.mock.calls.length,
      await state(id),
      await db.staffAsk.count({ where: { kind: "money_give_back", answer: null } }),
    ]).toEqual([1, ["answered", "fight"], 0]);
  });

  it("goes on with one of the two when somebody fights it and somebody gives it back at once", async () => {
    const { id } = await disputed(db),
      body = await gives();
    const [fight, give] = await Promise.all([press("noor", id, { fight: FIGHT }), press("ava", id, body)]);
    expect([fight.status, give.status].sort()).toEqual([200, 409]);
    const asks = await db.staffAsk.count({ where: { kind: "money_give_back", answer: null } });
    expect([told.mock.calls.length, asks, (await lines(id)).map(([action]) => action)]).toEqual(
      fight.status === 200 ? [1, 0, ["dispute.fight"]] : [0, 1, ["ask.make"]],
    );
  });

  it("asks Coinflow what it has after an answer nobody was sure of", async () => {
    const list = spyOn(takingsOf(rootOf()), "disputes");
    try {
      // Coinflow has it: whoever presses next reads those words, and theirs aren't sent.
      const has = await disputed(db);
      told.mockImplementation(async () => "unsure");
      await press("noor", has.id, { fight: FIGHT });
      expect(await press("ava", has.id, { fight: "Something else." })).toMatchObject({ status: 409, says: SENDING });
      await db.$transaction([
        db.$executeRaw`SET LOCAL session_replication_role = replica`,
        db.$executeRaw`UPDATE "DisputeFight" SET "at" = "at" - interval '2 minutes'`,
        db.$executeRaw`UPDATE "StaffRecord" SET "at" = "at" - interval '2 minutes' WHERE "subjectId" = ${has.id}`,
      ]);
      list.mockImplementation(async () => [bankSays(has.payment, "answered")]);
      expect(await press("ava", has.id, await gives())).toMatchObject({
        status: 409,
        says: OVER,
        now: { state: "answered", answer: "fight", answered: { who: "noor", words: FIGHT } },
      });
      expect(told.mock.calls).toHaveLength(1);
      // It doesn't say: nothing goes out.
      const quiet = await disputed(db);
      await died(quiet.id);
      list.mockImplementation(async () => {
        throw new Error("no answer");
      });
      for (const body of [{ fight: FIGHT }, await gives({ code: await numbersNow(1) })])
        expect(await press("noor", quiet.id, body)).toMatchObject({
          status: 409,
          says: "Coinflow didn't say if it got the answer from before, so nothing more was sent. Try again later.",
          now: { state: "open", ask: null },
        });
      expect([told.mock.calls.length, await lines(quiet.id)]).toEqual([1, []]);
      // It never got there: another one goes out.
      const never = await disputed(db);
      await died(never.id, "sending");
      told.mockImplementation(async () => "done");
      list.mockImplementation(async () => [bankSays(never.payment, "open")]);
      expect((await press("noor", never.id, { fight: FIGHT })).status).toBe(200);
      expect((await db.disputeFight.findMany({ orderBy: { at: "asc" } })).map(({ state }) => state)).toEqual([
        "never",
        "done",
      ]);
    } finally {
      list.mockRestore();
    }
  });

  it("sends the words once, keeps them in the record, and shows them after", async () => {
    const { id, payment } = await disputed(db),
      { status, now } = await press("noor", id, { fight: `  ${FIGHT} ` });
    expect([status, now]).toMatchObject([
      200,
      { state: "answered", answer: "fight", answered: { who: "noor", words: FIGHT } },
    ]);
    expect(told.mock.calls).toEqual([["dp-" + payment, { fight: FIGHT }]]);
    expect(await press("ava", id, { fight: "Something else." })).toMatchObject({ status: 409, says: OVER });
    expect(await press("ava", id, await gives())).toMatchObject({ status: 409, says: OVER });
    expect([told.mock.calls.length, await lines(id)]).toEqual([1, [["dispute.fight", "noor", FIGHT, false]]]);
  });

  it.each([
    ["too-late", "Coinflow says it's too late to answer. The bank decides now."],
    ["unsure", "Coinflow didn't say if it got this. Wait a minute, then send it again."],
  ] as const)("leaves it open when Coinflow says %s, and the record has what was sent", async (said, says) => {
    const { id } = await disputed(db);
    told.mockImplementation(async () => said);
    expect(await press("noor", id, { fight: FIGHT })).toMatchObject({
      status: 409,
      says,
      now: { state: "open", answered: null },
    });
    expect(await lines(id)).toEqual([["dispute.fight", "noor", FIGHT, false]]);
  });

  it("keeps what Coinflow was told when the bank decided in between", async () => {
    const { id, payment } = await disputed(db),
      log = spyOn(console, "error").mockImplementation(() => {});
    told.mockImplementation(async () => {
      await hears(db, bankSays(payment, "lost"));
      return "done";
    });
    try {
      expect(await press("noor", id, { fight: FIGHT })).toMatchObject({
        status: 409,
        says: "Coinflow has your answer, but this dispute changed meanwhile. Read it again.",
        now: { state: "lost", answer: "fight", answered: { who: "noor", words: FIGHT } },
      });
    } finally {
      log.mockRestore();
    }
    expect(await lines(id)).toEqual([["dispute.fight", "noor", FIGHT, false]]);
  });

  it("is for someone else when it is their own money, unless nobody else can", async () => {
    const { id } = await disputed(db, { maker: idOf("noor") });
    expect(await page("noor", id)).toMatchObject({ own: true, alone: false });
    expect(await press("noor", id, { fight: FIGHT })).toMatchObject({
      status: 409,
      says: "This is about your own money, so someone else on staff answers it.",
    });
    expect(told).not.toHaveBeenCalled();
    await only("noor");
    expect(await page("noor", id)).toMatchObject({ own: false, alone: true });
    expect((await press("noor", id, { fight: FIGHT })).status).toBe(200);
    expect(await lines(id)).toEqual([["dispute.fight", "noor", FIGHT, true]]);
  });

  it("refuses an empty answer and one that is too long", async () => {
    const { id } = await disputed(db);
    for (const body of [{ fight: " " }, { fight: "a".repeat(501) }, { fight: FIGHT, alone: true }, { fight: 5 }])
      expect((await press("noor", id, body)).status).toBe(400);
    expect(told).not.toHaveBeenCalled();
  });
});

describe("giving one back", () => {
  it("tells Coinflow only after a second person's yes, with right numbers", async () => {
    const { books, id, payment, buyer, studio } = await disputed(db),
      before = await books.accounts();
    expect(await press("noor", id, await gives({ code: await wrongNumbers() }))).toMatchObject({
      status: 409,
      code: "wrong",
    });
    expect(await db.staffAsk.count({ where: { kind: "money_give_back", answer: null } })).toBe(0);
    const ask = await asked(id);
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).payload).toEqual({
      cents: 499,
      first: [buyer, studio],
    });
    // Everyone who may answer reads the same sums on it.
    const { ask: read } = await page("ava", id);
    expect(read).toMatchObject({
      seat: "second",
      code: true,
      cents: 499,
      about: { name: buyer },
      dispute: id,
      why: WHY,
      losing: { ...NOTHING, maker: { name: studio, cents: 319 }, ruken: 136, costs: 44 },
    });
    expect(await press("ava", id, { fight: FIGHT })).toMatchObject({ status: 409 });
    expect((await answer("noor", ask, await yes(await numbersNow(1)))).status).toBe(404);
    expect(await answer("ava", ask, await yes(await wrongNumbers()))).toMatchObject({ status: 409, code: "wrong" });
    expect([told.mock.calls.length, await state(id)]).toEqual([0, ["open", null]]);
    expect((await answer("ava", ask, await yes())).status).toBe(200);
    expect([told.mock.calls, await state(id)]).toEqual([
      [["dp-" + payment, { giveBack: true }]],
      ["answered", "give_back"],
    ]);
    // Only the bank's word moves money.
    expect(await books.accounts()).toEqual(before);
    expect(await lines(id)).toEqual([
      ["ask.make", "noor", WHY, false],
      ["dispute.give_back", "ava", null, false],
    ]);
    expect(await page("noor", id)).toMatchObject({
      state: "answered",
      answer: "give_back",
      answered: { who: "ava", words: null },
      ask: null,
    });
  });

  it.each([
    ["the maker", "maker"],
    ["whoever paid", "buyer"],
  ] as const)("never takes the yes of %s while someone else can give it", async (_, is) => {
    const { id } = await disputed(db, is === "maker" ? { maker: idOf("ava") } : { buyer: idOf("ava") }),
      ask = await asked(id);
    expect((await page("ava", id)).ask).toMatchObject({ seat: "first" });
    expect((await answer("ava", ask, await yes())).status).toBe(404);
    expect((await answer("sam", ask, await yes())).status).toBe(200);
  });

  it.each([
    ["before", false],
    ["after", true],
  ] as const)("never takes the yes of someone who got a share of the studio %s the ask", async (_, late) => {
    const { id, studio, buyer } = await disputed(db),
      share = () => sharesWith(db, studio, idOf("ava"), monthOf(Date.now()));
    if (!late) await share();
    const ask = await asked(id);
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).payload).toEqual({
      cents: 499,
      first: late ? [buyer, studio] : [buyer, studio, idOf("ava")],
    });
    if (late) await share();
    expect((await page("ava", id)).ask).toMatchObject({ seat: "first" });
    expect((await answer("ava", ask, await yes())).status).toBe(404);
    expect(await state(id)).toEqual(["open", null]);
    expect((await answer("sam", ask, await yes())).status).toBe(200);
  });

  it("is one press for someone alone, and an ask when they aren't alone any more", async () => {
    const one = await disputed(db);
    await only("noor");
    expect((await page("noor", one.id)).alone).toBe(true);
    expect((await press("noor", one.id, await gives({ alone: true }))).now).toMatchObject({
      state: "answered",
      answer: "give_back",
      ask: null,
    });
    expect([told.mock.calls.length, await lines(one.id)]).toEqual([
      1,
      [
        ["ask.make", "noor", WHY, false],
        ["dispute.give_back", "noor", WHY, true],
      ],
    ]);
    const two = await disputed(db);
    here.ava = await atWork(db, idOf("ava"), "owner");
    expect((await press("noor", two.id, await gives({ alone: true, code: await numbersNow(1) }))).now).toMatchObject({
      state: "open",
      ask: { seat: "own" },
    });
    expect(told.mock.calls.length).toBe(1);
  });

  it("is refused once the bank has decided, and uses up no numbers", async () => {
    const { id, payment } = await disputed(db),
      ask = await asked(id);
    await hears(db, bankSays(payment, "lost"));
    expect(await answer("ava", ask, await yes())).toMatchObject({ status: 409, says: OVER });
    expect([told.mock.calls.length, await state(id)]).toEqual([0, ["lost", null]]);
    // The ask is still there to be taken back.
    expect((await page("noor", id)).ask).toMatchObject({ id: ask, mine: true });
    expect((await answer("noor", ask, { do: "take-back" })).status).toBe(200);
    const next = await disputed(db);
    expect((await answer("ava", await askedBySam(next.id), await yes())).status).toBe(200);
  });
  async function askedBySam(id: string) {
    const { now } = await press("sam", id, await gives());
    return now!.ask!.id;
  }

  it.each([
    ["unsure", "Coinflow didn't say if it got this. We ask again every day."],
    ["too-late", "Coinflow says it's too late to answer. The bank decides now."],
  ] as const)("keeps the yes and says so when Coinflow answers %s", async (said, says) => {
    const { id } = await disputed(db),
      ask = await asked(id);
    told.mockImplementation(async () => said);
    expect(await answer("ava", ask, await yes())).toMatchObject({ status: 409, says });
    expect(await state(id)).toEqual(["answered", "give_back"]);
  });

  it("is one ask when two people ask at once", async () => {
    const { id } = await disputed(db),
      body = await gives();
    expect(
      (await Promise.all([press("noor", id, body), press("sam", id, body)])).map(({ status }) => status).sort(),
    ).toEqual([200, 409]);
    expect(await db.staffAsk.count({ where: { kind: "money_give_back", answer: null } })).toBe(1);
  });
});
