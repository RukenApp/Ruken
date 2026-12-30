import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { addMonths, monthOf } from "../../../src/features/money/calendar.ts";
import { moneyPage } from "../../../src/features/money/money.ts";
import { askPool } from "../../../src/features/money/store/creator-pool.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { inLedger, openMonth, postEntry } from "../../../src/features/money/store/ledger.ts";
import {
  deskRoom,
  holdsRoom,
  holdsRow,
  playsRoom,
  recordRoom,
  rowKey,
  staffLoad,
  type Access,
} from "../../../src/features/staff/staff.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import type { HeldMoneyRow } from "../../../src/features/staff/rooms/holds.browser.ts";
import { createFakeDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { twoBack } from "../../support/closed-month.ts";
import { empty } from "../../support/empty.ts";
import { codeApps, numbersNow, sealKey, wrongNumbers } from "../../support/code-app.ts";
import { finalMonth, goesFinal, heldOf, shared } from "../../support/final-month.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { shownClip } from "../../support/posts.ts";
import { TestClock } from "../../support/test-clock.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Held payouts, the staff's room. The month is the one `finalMonth` makes: 1,175 cents shared 705 and 470, and `one` brought 671 of its game's 856.
const origin = "http://localhost:5173",
  crew = { ava: "owner", sam: "lead", noor: "money", chip: "checker", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("hold" + who).padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
const rootOf = (production = false) =>
  ({
    auth: { baseURL: origin, secret: "test", production },
    staff: { sealKey },
    ai: { decisions: createFakeDecisions(), writer: createOffWriter() },
    pictures: { name: "off" },
    looker: { name: "off" },
    looks: { postLockSince: null },
    files: new MemoryFileStore(),
    play: {},
  }) as unknown as App.Locals["root"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people)
    await db.user.create({
      data: {
        id: idOf(who),
        name: who,
        email: who + "@example.test",
        staffAssignments: { create: rolesOf(crew[who]).map(role => ({ role })) },
      },
    });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  // Every test's books have the same people.
  await db.user.updateMany({ where: { status: "deleted" }, data: { status: "active" } });
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
  await codeApps(db, ...people.map(idOf));
});

type Sent = { production?: boolean; from?: string };
const event = (
  who: Who,
  method: "GET" | "POST" | "PUT",
  params: object,
  body?: object,
  { production = false, from = origin }: Sent = {},
) =>
  ({
    params,
    url: new URL(origin),
    locals: { root: rootOf(production), viewer: { userId: idOf(who), name: who }, staff: here[who] },
    request: new Request(origin, {
      method,
      body: body && JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json" },
    }),
  }) as never;
const reads = <T>(
  who: Who,
  power: "money_see" | "money_hold" | "every_job",
  read: (access: Access) => Promise<T>,
  production = false,
) => asRequest(db, () => staffLoad(event(who, "GET", {}, undefined, { production }), power, read));
const room = (who: Who = "noor") => reads(who, "money_hold", access => holdsRoom(access));
const row = async (who: Who = "noor"): Promise<HeldMoneyRow> => (await room(who)).rows[0]!;
const line = (who: Who) => reads(who, "money_see", holdsRow);
async function answered(run: () => Promise<Response> | Response) {
  const response = await asRequest(db, async () => run()),
    raw = await response.text(),
    said = (raw ? JSON.parse(raw) : {}) as {
      says?: string;
      code?: string;
      cents?: number;
      done?: boolean;
      standing?: null;
    };
  return { status: response.status, ...said };
}
async function hold(who: Who, body: object, more?: Sent) {
  const { POST } = await import("../../../src/routes/api/staff/money/holds/+server.ts");
  return answered(() => POST(event(who, "POST", {}, body, more)));
}
async function end(who: Who, id: string, body: object, more?: Sent) {
  const { PUT } = await import("../../../src/routes/api/staff/money/holds/[hold=id]/+server.ts");
  return answered(() => PUT(event(who, "PUT", { hold: id }, body, more)));
}
async function answer(who: Who, id: string, body: object) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  return answered(() => PUT(event(who, "PUT", { id }, body)));
}
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const NOTE = "Four new accounts, all at night.",
  LOOKED = "I looked at every account.";
const ends = async (how: "pay" | "fake" = "pay", more: object = {}) => ({
  end: how,
  why: LOOKED,
  code: await numbersNow(),
  alone: false,
  ...more,
});
const yes = async (typed?: string) => ({ do: "yes", code: typed ?? (await numbersNow()) });
const state = async (id: string) => (await db.moneyHold.findUniqueOrThrow({ where: { id } })).state;
const lines = async (id: string) =>
  (
    await db.staffRecord.findMany({
      where: { subjectKind: "hold", subjectId: id },
      orderBy: [{ at: "asc" }, { action: "asc" }],
    })
  ).map(({ action, actorId, why, doneAlone, room }) => [
    action,
    people.find(who => idOf(who) === actorId),
    why,
    doneAlone,
    room,
  ]);
const waiting = () => db.staffAsk.findMany({ where: { kind: { startsWith: "money_hold" }, answer: null } });
/** What someone with a part in the studio reads about it. */
const told = async (userId: string) =>
  (await asRequest(db, () => moneyPage(userId, { on: true, open: true })))!.pay!.held.map(({ cents, says }) => [
    cents,
    says,
  ]);
/** These accounts as the plays page has them. */
const rowsOf = ({ month, game }: { month: string; game: string }, ...ids: string[]) =>
  ids.map(rowKey(sealKey, month, game));
/** Holds the part `one` brought, as Chip. */
const heldOne = (final: Awaited<ReturnType<typeof finalMonth>>) =>
  heldOf(db, final, { game: final.game, people: [final.one] });
/** Asks to end it, as Noor. */
async function asked(id: string, how: "pay" | "fake" = "pay") {
  expect(await end("noor", id, await ends(how))).toEqual({ status: 200, done: false });
  return (await waiting())[0]!.id;
}

async function creatorPay() {
  const books = booksIn(db),
    month = twoBack(),
    at = "fern-plays";
  await books.clear();
  await empty(db, "PoolAsk", "PlayerBrought");
  const studio = await books.person(),
    game = await books.game(studio),
    creator = await books.person(),
    player = await books.person();
  await db.makerPage.deleteMany({ where: { handle: at } });
  await db.makerPage.create({ data: { userId: studio, handle: at, name: "Fern" } });
  const clock = new TestClock(`${addMonths(month, -1)}-01T18:00:00Z`);
  expect(await asRequest(db, () => askPool(studio, { percent: 20, clips: 70 }, clock))).toMatchObject({ agreed: true });
  await shared(db, studio, month, { [studio]: 60, [idOf("sam")]: 40 });
  const postId = await shownClip(db as unknown as PrismaClient, creator, game),
    came = `${month}-06T18:00:00.000Z`;
  await books.charge(`${month}-05T18:00:00Z`, { userId: player });
  await db.playerBrought.create({ data: { gameId: game, playerUserId: player, postId, at: new Date(came) } });
  await books.played(player, game, `${month}-06`, 900);
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
  await goesFinal(db, month);
  const look = (who?: string, production = false) =>
    reads("chip", "money_hold", access =>
      playsRoom(access, new URLSearchParams({ month, at, ...(who && { creator: who }) }), rootOf(production)),
    );
  expect((await look()).creators).toEqual([{ id: creator, name: creator }]);
  expect((await look(creator, true)).creator).toBeUndefined();
  const view = await look(creator);
  expect(view).toMatchObject({
    studio: { id: studio, owed: 94 },
    creator: { source: studio, players: [{ came, cents: 94 }] },
  });
  expect(JSON.stringify(view)).not.toContain(`"${player}"`);
  const body = {
    studio,
    month,
    creator,
    owed: 94,
    reason: "plays",
    note: NOTE,
    people: [view.creator!.players[0]!.id],
  };
  expect((await hold("chip", body, { production: true })).status).toBe(404);
  expect((await hold("chip", { ...body, game })).status).toBe(400);
  expect((await hold("chip", { ...body, people: [player] })).status).toBe(409);
  expect(await hold("chip", body)).toEqual({ status: 200, cents: 94 });
  const held = await row();
  expect(held).toMatchObject({
    studio: creator,
    alone: false,
    pay: { source: studio, studioFirst: false, players: [{ came, cents: 94 }] },
  });
  expect(JSON.stringify(held)).not.toContain(`"${player}"`);
  return { id: held.id, creator, studio };
}

it("keeps creator pay out of studio staff decisions and shows both names in the record", async () => {
  const { id, creator, studio } = await creatorPay();
  expect((await row("sam")).pay?.conflict).toBe(true);
  expect((await end("sam", id, await ends("fake"))).status).toBe(409);
  const ask = await asked(id, "fake");
  expect((await row("sam")).ask?.seat).toBe("first");
  expect((await answer("sam", ask, await yes())).status).toBe(404);
  expect((await row("ava")).ask?.held?.pay?.source).toBe(studio);
  expect((await answer("ava", ask, await yes())).status).toBe(200);
  const record = await reads("ava", "every_job", access => recordRoom(access, null));
  expect(record.lines.find(line => line.action === "hold.fake")).toMatchObject({
    about: { name: creator },
    source: studio,
    accounts: 1,
  });
  expect(await state(id)).toBe("fake");
});

it("even a sole Money person cannot approve their own creator payment", async () => {
  const { id } = await creatorPay();
  await only("noor");
  expect((await row()).alone).toBe(false);
  expect(await end("noor", id, await ends("pay", { alone: true }))).toEqual({ status: 200, done: false });
  const ask = (await waiting())[0]!;
  expect((await answer("noor", ask.id, await yes(await numbersNow(1)))).status).toBe(404);
  expect(await state(id)).toBe("held");
});
const MOVED = "This changed since it was asked. Look again, then ask again.",
  ALREADY = "Someone already asked for this. It waits for a second yes.",
  FRESH = "Someone changed this while you had it open. This is how it is now.";
const GONE = "This is the part of someone who closed their account, so it can't be paid. It stays held.",
  OWN = "Some of this money is yours, so someone else on staff looks at it.";

describe("holding", () => {
  it("is one press by one person, a Checker too, and everyone with a part reads the reason and never the note", async () => {
    const { books, month, studio, sharer, game, one } = await finalMonth(db);
    expect(
      await hold("chip", {
        studio,
        month,
        game,
        people: rowsOf({ month, game }, one),
        reason: "plays",
        note: ` ${NOTE} `,
        owed: 1175,
      }),
    ).toEqual({ status: 200, cents: 671 });
    const { id } = await db.moneyHold.findFirstOrThrow();
    expect((await books.accounts())[`held:${id}`]).toBe(-671);
    expect([await told(studio), await told(sharer)]).toEqual([[[403, "plays"]], [[268, "plays"]]]);
    expect(JSON.stringify(await asRequest(db, () => moneyPage(studio, { on: true, open: true })))).not.toContain(NOTE);
    expect(await lines(id)).toEqual([["hold.make", "chip", NOTE, false, "money_held"]]);
    expect((await db.staffRecord.findFirstOrThrow({ where: { subjectId: id } })).detail).toEqual({
      cents: 671,
      reason: "plays",
    });
    const made = (await db.user.findUniqueOrThrow({ where: { id: one } })).createdAt.toISOString();
    expect(await row("chip")).toMatchObject({
      id,
      game: "A game",
      studio,
      month,
      cents: 671,
      says: "plays",
      note: NOTE,
      accounts: [{ made, seconds: 3 * 3600, cents: 671 }],
      stays: 0,
      own: false,
      by: "chip",
      until: null,
      ask: null,
      asked: false,
    });
    // The room says when it was made and what it brought, and not whose it is.
    expect(JSON.stringify(await room("chip"))).not.toContain(one);
    // The page they pressed it on is an old one now.
    expect(
      await hold("chip", {
        studio,
        month,
        game,
        people: rowsOf({ month, game }, one),
        reason: "plays",
        note: NOTE,
        owed: 1175,
      }),
    ).toEqual({ status: 409, says: FRESH });
    expect(await db.moneyHold.count()).toBe(1);
  });

  it("takes phone numbers out of the note", async () => {
    const { month, studio } = await finalMonth(db);
    expect(
      (
        await hold("noor", {
          studio,
          month,
          reason: "check",
          note: "They called from +1 312 555 0100 about this.",
          owed: 1175,
        })
      ).status,
    ).toBe(200);
    const { note, accounts } = await row();
    expect(note).toStartWith("They called from ");
    expect(note).not.toContain("555");
    // It is the whole share, so no account is named.
    expect([accounts, await told(studio)]).toEqual([[], [[705, "check"]]]);
  });

  it("says why it can't be held", async () => {
    const { month, studio, game, theirs, one, two } = await finalMonth(db),
      body = { studio, month, reason: "plays", note: NOTE, owed: 1175 },
      already = { status: 409, says: "This money is held already." },
      notFinal = { status: 409, says: "You can hold money once its month is final." };
    expect(await hold("noor", { ...body, month: addMonths(month, 1) })).toEqual(notFinal);
    // It is another studio's game.
    expect(await hold("noor", { ...body, game: theirs })).toEqual(notFinal);
    // An account's own id is no row of the page.
    for (const none of ["nobody", one])
      expect(await hold("noor", { ...body, game, people: [none] })).toEqual({ status: 409, says: FRESH });
    expect((await hold("noor", { ...body, game, people: rowsOf({ month, game }, one) })).cents).toBe(671);
    expect(await hold("noor", { ...body, game, people: rowsOf({ month, game }, one), owed: 504 })).toEqual(already);
    expect((await hold("noor", { ...body, game, people: rowsOf({ month, game }, one, two), owed: 504 })).cents).toBe(
      184,
    );
    // A cent of rounding is left of the game's 856.
    expect((await hold("noor", { ...body, game, owed: 320 })).cents).toBe(1);
    expect(await hold("noor", { ...body, game, owed: 319 })).toEqual(already);
    expect((await hold("noor", { ...body, owed: 319 })).cents).toBe(319);
    expect(await hold("noor", { ...body, owed: 0 })).toEqual(already);
    expect(await db.moneyHold.count()).toBe(4);
  });

  it("refuses what it can't read, a reason that isn't one of ours, and a note that is empty or too long", async () => {
    const { month, studio, game, one } = await finalMonth(db),
      body = { studio, month, game, people: rowsOf({ month, game }, one), reason: "plays", note: NOTE, owed: 1175 };
    for (const wrong of [
      { note: " " },
      { note: "a".repeat(301) },
      { note: 5 },
      { reason: "They cheat." },
      { reason: "" },
      { reason: 5 },
      { why: NOTE },
      { month: "2027-13" },
      { studio: "" },
      { studio: { not: "" } },
      { game: null },
      { people: [] },
      { people: one },
      { people: [5] },
      { people: Array.from({ length: 101 }, (_, n) => "p" + n) },
      { owed: -1 },
      { owed: 1.5 },
      { owed: "1175" },
      { cents: 5 },
    ])
      expect((await hold("noor", { ...body, ...wrong })).status, JSON.stringify(wrong)).toBe(400);
    // Accounts are ticked for one game.
    expect((await hold("noor", { studio, month, people: [one], reason: "plays", note: NOTE, owed: 1175 })).status).toBe(
      400,
    );
    expect(await db.moneyHold.count()).toBe(0);
  });

  it("isn't there for someone who may not hold, nor while money is off", async () => {
    const { month, studio } = await finalMonth(db),
      body = { studio, month, reason: "plays", note: NOTE, owed: 1175 },
      { id } = await heldOf(db, { month, studio });
    for (const who of ["lena", "kai"] as const) {
      await expect(room(who)).rejects.toMatchObject({ status: 404 });
      expect([(await hold(who, body)).status, (await end(who, id, await ends())).status]).toEqual([404, 404]);
    }
    // A Checker holds, and lets nothing go.
    expect((await end("chip", id, await ends())).status).toBe(404);
    for (const [more, status] of [
      [{ production: true }, 404],
      [{ from: "https://other.test" }, 403],
    ] as const)
      expect([(await hold("noor", body, more)).status, (await end("noor", id, await ends(), more)).status]).toEqual([
        status,
        status,
      ]);
    await expect(reads("noor", "money_hold", access => holdsRoom(access), true)).rejects.toMatchObject({ status: 404 });
    expect([await db.moneyHold.count(), await state(id), (await waiting()).length]).toEqual([1, "held", 0]);
  });
});

describe("money that is partly a staff person's own", () => {
  it.each([
    ["whoever made the game", "maker"],
    ["whoever shares the money", "friend"],
  ] as const)(
    "says nothing of who is behind it to %s while somebody else can look, and they can't hold it",
    async (_, part) => {
      const { studio, month, game, one } = await finalMonth(
          db,
          part === "maker" ? { maker: idOf("ava") } : { friend: idOf("ava") },
        ),
        body = { studio, month, game, people: rowsOf({ month, game }, one), reason: "plays", note: NOTE, owed: 1175 };
      expect(await hold("ava", body)).toEqual({ status: 409, says: OWN });
      expect(await hold("chip", body)).toEqual({ status: 200, cents: 671 });
      expect((await end("noor", (await row()).id, await ends())).status).toBe(200);
      expect(await row("ava")).toMatchObject({
        cents: 671,
        says: "plays",
        own: true,
        note: null,
        accounts: [],
        ask: { seat: "first", held: { own: true, note: null, accounts: [] } },
      });
      expect(JSON.stringify([await room("ava"), await reads("ava", "every_job", deskRoom)])).not.toContain(NOTE);
      expect(await row("sam")).toMatchObject({
        own: false,
        note: NOTE,
        accounts: [{ cents: 671 }],
        ask: { held: { own: false, note: NOTE, accounts: [{ cents: 671 }] } },
      });
      // The plays behind it are for those who may open them.
      const plays = `/staff/money-held/plays?month=${month}&game=${game}`,
        link = async (who: Who) => (await row(who)).ask?.held?.plays;
      expect([await link("sam"), await link("noor"), await link("ava")]).toEqual([plays, plays, null]);
      // With nobody else at work they see it all.
      await only("ava");
      expect(await row("ava")).toMatchObject({ own: false, note: NOTE, accounts: [{ cents: 671 }] });
    },
  );

  /** Ava shares the studio, and was paid their 470 before anybody looked at it. */
  async function paidSharer() {
    const final = await finalMonth(db, { friend: idOf("ava") });
    await asRequest(db, () =>
      inLedger(async tx => {
        await postEntry(tx, {
          key: "payout:early:start",
          period: await openMonth(tx, monthOf(Date.now())),
          kind: "transfer",
          lines: [
            [`maker:${idOf("ava")}:payable`, 470n],
            ["coinflow:held", -470n],
          ],
        });
      }),
    );
    return {
      ...final,
      body: {
        studio: final.studio,
        month: final.month,
        game: final.game,
        people: rowsOf(final, final.one),
        reason: "plays",
        note: NOTE,
        owed: 705,
      },
    };
  }

  it("is also theirs when they were paid before it was held: they read nothing of it, can't hold it, and never say the yes", async () => {
    const { studio, body } = await paidSharer();
    expect(await hold("ava", body)).toEqual({ status: 409, says: OWN });
    // It takes only the studio's part, because the rest was sent.
    expect(await hold("chip", body)).toEqual({ status: 200, cents: 403 });
    const { id } = await row("chip");
    expect((await db.moneyHoldPart.findMany({ where: { holdId: id } })).map(({ userId }) => userId)).toEqual([studio]);
    expect(await row("ava")).toMatchObject({ cents: 403, own: true, note: null, accounts: [] });
    expect((await end("noor", id, await ends())).status).toBe(200);
    const ask = (await waiting())[0]!;
    expect(ask.payload).toEqual({ cents: 403, first: expect.arrayContaining([studio, idOf("ava")]) });
    expect((await row("ava")).ask).toMatchObject({
      seat: "first",
      held: { own: true, note: null, accounts: [], plays: null },
    });
    expect(JSON.stringify([await room("ava"), await reads("ava", "every_job", deskRoom)])).not.toContain(NOTE);
    expect(await row("sam")).toMatchObject({
      own: false,
      note: NOTE,
      ask: { seat: "second", held: { own: false, note: NOTE, accounts: [{ cents: 671 }] } },
    });
    expect((await answer("ava", ask.id, await yes())).status).toBe(404);
    expect((await answer("sam", ask.id, await yes())).status).toBe(200);
    expect(await state(id)).toBe("paid");
  });

  it("waits for somebody else when they ask themselves, and is one press once nobody else is at work", async () => {
    const { body } = await paidSharer();
    expect((await hold("chip", body)).status).toBe(200);
    const { id } = await row("chip");
    expect((await row("ava")).alone).toBe(false);
    expect(await end("ava", id, await ends("pay", { alone: true }))).toEqual({ status: 200, done: false });
    expect((await answer("ava", (await waiting())[0]!.id, { do: "take-back" })).status).toBe(200);
    await only("ava");
    expect(await row("ava")).toMatchObject({ alone: true, own: false, note: NOTE });
    expect(await end("ava", id, await ends("pay", { alone: true, code: await numbersNow(1) }))).toEqual({
      status: 200,
      done: true,
    });
    expect((await lines(id)).at(-1)).toEqual(["hold.pay", "ava", LOOKED, true, "money_held"]);
  });

  it("is also the part that stays held for someone who left, for whoever shared the studio with them", async () => {
    const { studio, month, sharer } = await finalMonth(db, { maker: idOf("ava") });
    expect((await hold("chip", { studio, month, reason: "plays", note: NOTE, owed: 1175 })).status).toBe(200);
    await db.user.update({ where: { id: sharer }, data: { status: "deleted" } });
    expect((await end("noor", (await row("chip")).id, await ends())).status).toBe(200);
    expect((await answer("sam", (await waiting())[0]!.id, await yes())).status).toBe(200);
    const rest = await row("chip");
    expect(rest).toMatchObject({ cents: 470, stays: 470, own: false, note: NOTE });
    expect(await row("ava")).toMatchObject({ id: rest.id, own: true, note: null });
    expect((await end("noor", rest.id, await ends("fake", { code: await numbersNow(1) }))).status).toBe(200);
    const ask = (await waiting())[0]!.id;
    expect((await answer("ava", ask, await yes())).status).toBe(404);
    expect((await answer("sam", ask, await yes(await numbersNow(1)))).status).toBe(200);
  });

  it("has no note in the record for them either, on the page, in more and in a saved file", async () => {
    const { body } = await paidSharer(),
      { GET, POST } = await import("../../../src/routes/api/staff/record/+server.ts");
    expect((await hold("chip", body)).status).toBe(200);
    const read = async (who: Who) => {
      const made = (await reads(who, "every_job", access => recordRoom(access, null))).lines.find(
        ({ action }) => action === "hold.make",
      )!;
      const more = (await asRequest(db, async () => (await GET(event(who, "GET", {}))).json())) as {
        lines: (typeof made)[];
      };
      const file = await asRequest(db, async () =>
        (await POST(event(who, "POST", {}, { first: made.id, last: made.id, count: 1 }))).text(),
      );
      // A file has no full stop after a why.
      return {
        made,
        whys: [made.why, more.lines.find(({ id }) => id === made.id)!.why],
        inFile: file.includes(NOTE.slice(0, -1)),
        said: file.trimEnd().split("\r\n").length,
      };
    };
    expect(await read("sam")).toMatchObject({ whys: [NOTE, NOTE], inFile: true, said: 2 });
    // The line itself is there, with what it says of the money.
    expect(await read("ava")).toMatchObject({
      made: { cents: 403, room: "money_held" },
      whys: [null, null],
      inFile: false,
      said: 2,
    });
    // The note itself is still kept, and whoever is truly alone reads it.
    await only("ava");
    expect(await read("ava")).toMatchObject({ whys: [NOTE, NOTE], inFile: true });
  });

  it("can be held by someone who is truly alone, and the record says so", async () => {
    const { studio, month } = await finalMonth(db, { maker: idOf("noor") });
    await only("noor");
    expect(await hold("noor", { studio, month, reason: "check", note: NOTE, owed: 1175 })).toEqual({
      status: 200,
      cents: 1175,
    });
    expect(await lines((await row()).id)).toEqual([["hold.make", "noor", NOTE, true, "money_held"]]);
  });
});

describe("what the room says", () => {
  it("has nothing in it when nothing is held", async () => {
    await finalMonth(db);
    expect(await room()).toMatchObject({ rows: [], can: true, two: true });
    expect([await line("noor"), await line("lena")]).toEqual([{ n: 0, cents: 0, ask: null }, null]);
  });

  it("shows a Checker that someone asked, and not what they said, and the second person which accounts it is about", async () => {
    const final = await finalMonth(db),
      { id } = await heldOne(final),
      ask = await asked(id),
      made = (await db.user.findUniqueOrThrow({ where: { id: final.one } })).createdAt.toISOString();
    expect(await room("chip")).toMatchObject({ can: false, rows: [{ id, ask: null, asked: true }] });
    expect(await row("noor")).toMatchObject({ asked: true, ask: { id: ask, seat: "own", mine: true } });
    expect(await row("ava")).toMatchObject({
      asked: true,
      ask: {
        id: ask,
        kind: "money_hold_paid",
        seat: "second",
        code: true,
        by: "noor",
        why: LOOKED,
        cents: 671,
        hold: id,
        held: {
          studio: final.studio,
          month: final.month,
          stays: 0,
          says: "plays",
          own: false,
          accounts: [{ made, seconds: 3 * 3600, cents: 671 }],
        },
      },
    });
    expect([await line("ava"), await line("noor")]).toEqual([
      { n: 1, cents: 671, ask: "yours" },
      { n: 1, cents: 671, ask: "asked" },
    ]);
    const asks = async (who: Who) => (await reads(who, "every_job", deskRoom)).asks.map(one => one.id);
    expect([await asks("ava"), await asks("noor"), await asks("chip")]).toEqual([[ask], [], []]);
  });

  it("says how long its maker is suspended, while that runs and ends", async () => {
    const { studio, month } = await finalMonth(db),
      now = Date.now(),
      until = new Date(now + 5 * 864e5);
    await heldOf(db, { studio, month });
    const holds = (when: Date | null) =>
      db.accountHold.create({
        data: {
          userId: studio,
          kind: when ? "days" : "for_good",
          reason: "other",
          madeById: idOf("ava"),
          fromAt: new Date(now - 864e5),
          until: when,
        },
      });
    await holds(until);
    expect((await row()).until).toBe(until.toISOString());
    await holds(null);
    expect((await row()).until).toBeNull();
    await db.$transaction([
      db.$executeRaw`SET LOCAL session_replication_role = replica`,
      db.$executeRaw`DELETE FROM "AccountHold" WHERE "userId" = ${studio}`,
    ]);
  });
});

describe("ending one", () => {
  it.each([
    ["pay", "paid", "hold.pay", 0],
    ["fake", "fake", "hold.fake", -1175],
  ] as const)("%s needs a second person and right numbers from both", async (how, ended, action, pool) => {
    const final = await finalMonth(db),
      { books, studio, sharer } = final,
      { id } = await heldOf(db, final),
      open = monthOf(Date.now());
    expect(await end("noor", id, await ends(how, { code: await wrongNumbers() }))).toEqual({
      status: 409,
      code: "wrong",
    });
    expect(await waiting()).toEqual([]);
    const ask = await asked(id, how);
    expect((await db.staffAsk.findUniqueOrThrow({ where: { id: ask } })).payload).toEqual({
      cents: 1175,
      first: expect.arrayContaining([studio, sharer]),
    });
    // Neither who asked nor a Checker says yes.
    expect([
      (await answer("noor", ask, await yes(await numbersNow(1)))).status,
      (await answer("chip", ask, await yes())).status,
    ]).toEqual([404, 404]);
    expect(await answer("ava", ask, await yes(await wrongNumbers()))).toMatchObject({ status: 409, code: "wrong" });
    expect(await state(id)).toBe("held");
    expect((await answer("ava", ask, await yes())).status).toBe(200);
    const accounts = await books.accounts(),
      had = (userId: string) => accounts[`maker:${userId}:payable`] ?? 0;
    expect([await state(id), accounts[`held:${id}`] ?? 0, had(studio), had(sharer)]).toEqual([
      ended,
      0,
      how === "pay" ? -705 : 0,
      how === "pay" ? -470 : 0,
    ]);
    expect((await books.accounts(`hold:${id}:${ended}`))[`pool:premium:${open}`] ?? 0).toBe(pool);
    expect(await lines(id)).toEqual([
      ["ask.make", "noor", LOOKED, false, "money_held"],
      [action, "ava", null, false, "money_held"],
    ]);
    expect(
      (await db.staffRecord.findMany({ where: { subjectId: id }, orderBy: { at: "asc" } })).map(({ detail }) => detail),
    ).toEqual([
      { cents: 1175, end: how },
      { cents: 1175, end: how },
    ]);
    expect(
      (await reads("ava", "every_job", access => recordRoom(access, null))).lines
        .filter(({ room }) => room === "money_held")
        .slice(0, 2),
    ).toMatchObject([
      { action, cents: 1175 },
      { action: "ask.make", cents: 1175, end: how },
    ]);
    expect((await room()).rows).toEqual([]);
    expect(await end("sam", id, await ends())).toEqual({ status: 409, says: MOVED });
  });

  it("stays held after a no, and after it is taken back", async () => {
    const { id } = await heldOf(db, await finalMonth(db));
    expect((await answer("ava", await asked(id), { do: "no", why: "Look once more." })).status).toBe(200);
    expect([await state(id), (await row()).asked]).toEqual(["held", false]);
    expect((await end("sam", id, await ends("fake"))).status).toBe(200);
    expect((await answer("sam", (await waiting())[0]!.id, { do: "take-back" })).status).toBe(200);
    expect([await state(id), (await row()).asked]).toEqual(["held", false]);
  });

  it.each([
    ["maker", 705, 470],
    ["sharer", 470, 705],
  ] as const)(
    "pays the others once its %s has closed their account, and keeps that part held with its note",
    async (who, stays, goes) => {
      const final = await finalMonth(db),
        { studio, month, books } = final;
      expect((await hold("chip", { studio, month, reason: "plays", note: NOTE, owed: 1175 })).status).toBe(200);
      const { id } = await row(),
        ask = await asked(id);
      await db.user.update({
        where: { id: final[who === "maker" ? "studio" : "sharer"] },
        data: { status: "deleted" },
      });
      // Both agreed to pay all of it, and it would be less by now. The card says so, and that it has to be asked again.
      expect((await row("ava")).ask).toMatchObject({ cents: 1175, held: { stays, moved: true } });
      expect(await answer("ava", ask, await yes())).toEqual({ status: 409, says: MOVED, standing: null });
      expect([await state(id), (await row()).stays, (await waiting()).length]).toEqual(["held", stays, 1]);
      expect((await answer("noor", ask, { do: "take-back" })).status).toBe(200);
      expect((await end("sam", id, await ends("pay"))).status).toBe(200);
      expect((await row("ava")).ask).toMatchObject({ cents: goes, held: { stays, moved: false } });
      expect((await answer("ava", (await waiting())[0]!.id, await yes(await numbersNow(1)))).status).toBe(200);
      // What nobody is left to take is a hold of its own, which can only be called fake.
      const rest = await row();
      expect([await state(id), rest]).toMatchObject([
        "paid",
        { cents: stays, stays, note: NOTE, says: "plays", by: "chip", asked: false },
      ]);
      expect((await books.accounts())[`held:${rest.id}`]).toBe(-stays);
      // The first press is refused, so its numbers aren't used up.
      expect(await end("noor", rest.id, await ends("pay", { code: await numbersNow(1) }))).toEqual({
        status: 409,
        says: GONE,
      });
      expect(await end("noor", rest.id, await ends("fake", { code: await numbersNow(1) }))).toEqual({
        status: 200,
        done: false,
      });
      expect(await state(rest.id)).toBe("held");
    },
  );

  it("has one ask at a time, whichever way it goes", async () => {
    const { id } = await heldOf(db, await finalMonth(db));
    await asked(id);
    for (const how of ["pay", "fake"] as const)
      expect(await end("sam", id, await ends(how))).toEqual({ status: 409, says: ALREADY });
    expect(await waiting()).toHaveLength(1);
  });

  it("is one ask when two people ask for different ends at once", async () => {
    const { id } = await heldOf(db, await finalMonth(db)),
      both = await Promise.all([end("noor", id, await ends("pay")), end("sam", id, await ends("fake"))]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await waiting()).toHaveLength(1);
  });

  it.each([
    ["whoever made the game", "maker"],
    ["whoever shares the money", "friend"],
  ] as const)("never takes the yes of %s while a Money person can give it", async (_, part) => {
    const { id } = await heldOf(
      db,
      await finalMonth(db, part === "maker" ? { maker: idOf("ava") } : { friend: idOf("ava") }),
    );
    expect((await end("sam", id, await ends())).status).toBe(200);
    const ask = (await waiting())[0]!.id;
    expect((await row("ava")).ask).toMatchObject({ seat: "first" });
    expect((await answer("ava", ask, await yes())).status).toBe(404);
    expect((await answer("noor", ask, await yes())).status).toBe(200);
  });

  it("is one press for someone alone, and an ask once somebody else is back", async () => {
    const first = await heldOf(db, await finalMonth(db));
    await only("noor");
    expect(await room()).toMatchObject({ two: false, rows: [{ alone: true }] });
    expect(await end("noor", first.id, await ends("pay", { alone: true }))).toEqual({ status: 200, done: true });
    expect([await state(first.id), await lines(first.id)]).toEqual([
      "paid",
      [
        ["ask.make", "noor", LOOKED, false, "money_held"],
        ["hold.pay", "noor", LOOKED, true, "money_held"],
      ],
    ]);
    const second = await heldOf(db, await finalMonth(db));
    here.ava = await atWork(db, idOf("ava"), "owner");
    expect(await end("noor", second.id, await ends("pay", { alone: true, code: await numbersNow(1) }))).toEqual({
      status: 200,
      done: false,
    });
    expect([await state(second.id), (await waiting()).length]).toEqual(["held", 1]);
  });

  it("lets a maker who is the only one on staff end their own", async () => {
    const { id } = await heldOf(db, await finalMonth(db, { maker: idOf("noor") }));
    // Ava can say yes, so it takes two.
    expect((await row()).alone).toBe(false);
    await only("noor");
    expect((await row()).alone).toBe(true);
    expect(await end("noor", id, await ends("fake", { alone: true }))).toEqual({ status: 200, done: true });
    expect((await lines(id)).at(-1)).toEqual(["hold.fake", "noor", LOOKED, true, "money_held"]);
  });

  it("refuses an order it can't read, and one about nothing that is held", async () => {
    const { id } = await heldOf(db, await finalMonth(db));
    for (const wrong of [
      { end: "keep" },
      { why: "" },
      { why: "a".repeat(501) },
      { code: "12345" },
      { alone: "yes" },
      { cents: 5 },
    ])
      expect((await end("noor", id, await ends("pay", wrong))).status, JSON.stringify(wrong)).toBe(400);
    expect(await end("noor", "nohold".padEnd(24, "0"), await ends())).toEqual({ status: 409, says: MOVED });
    expect(await waiting()).toEqual([]);
  });
});
