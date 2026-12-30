import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { FixRefused, addFix } from "../../../src/features/money/store/fixes.ts";
import { postPayments } from "../../../src/features/money/store/incoming.ts";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { GameError } from "../../../src/features/games/games.ts";
import { accessRows, askAboutMoney, askWith } from "../../../src/features/staff/repository.ts";
import { seal } from "../../../src/features/staff/seal.ts";
import { KINDS, staffLoad, staffPress, yesTo } from "../../../src/features/staff/staff.ts";
import { codeAt } from "../../../src/features/staff/totp.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { staffSealKey } from "../../../src/lib/server/keys.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// An ask about money: who is alone with it, and the six numbers a yes takes. No room asks one yet, so the kind here is the test's own. Its yes puts a real entry in the books.
const origin = "http://localhost:5173",
  secret = "test-secret-long-enough-for-better-auth",
  key = staffSealKey(secret),
  app = new TextEncoder().encode("a secret of 20 bytes");
const rootOf = (production: boolean) =>
  ({ auth: { baseURL: origin, secret, production }, staff: { sealKey: key } }) as unknown as App.Locals["root"];
const crew = { ava: "owner", sam: "lead", noor: "money", kai: "help", rae: "checker" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("money" + who).padEnd(24, "0");
const KIND = "money_test";
/** The cents a fix is of. A maker's fix of 0 is refused, so 0 is one whose yes can't be done. */
const fixOf = (cents: number) =>
  cents ? { cents } : { cents, makerUserId: idOf("kai"), about: "2027-01" as never, says: "Nothing." };

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
let here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
  Object.assign(KINDS, {
    [KIND]: {
      ask: "money_move",
      yes: "money_move",
      money: { code: true },
      room: "money",
      did: "switch.on",
      run: async (tx, ask, at) => {
        try {
          await addFix(tx, ask.id, fixOf(Number(ask.payload.cents)), at);
        } catch (error) {
          throw error instanceof FixRefused ? new GameError(error.problem, 409) : error;
        }
      },
    } satisfies (typeof KINDS)["refund"],
  });
  await books.clear();
  const maker = await books.person("moneymaker");
  await books.sale(await books.game(maker), maker, "2026-11-06T12:00:00Z");
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
  for (const who of people) await books.person(idOf(who));
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await db.staffCodeApp.deleteMany();
  await db.staffAsk.updateMany({
    where: { answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: idOf("ava") },
  });
  here = {} as typeof here;
  for (const who of people) {
    here[who] = await atWork(db, idOf(who), crew[who]);
    await db.staffCodeApp.create({
      data: { userId: idOf(who), ...(await seal(key, idOf(who), app)), confirmedAt: new Date(), madeAt: new Date() },
    });
  }
});
afterAll(async () => {
  Reflect.deleteProperty(KINDS, KIND);
  await database?.stop();
});

/** What the app shows, this many 30-second steps from now. The store takes one step either side, so a second good one is the next. */
const numbers = (steps = 0) => codeAt(app, Date.now() + steps * 30_000);
const wrong = async () => {
  const near = await Promise.all([-2, -1, 0, 1, 2].map(numbers));
  return ["000000", "111111", "222222", "333333", "444444", "555555"].find(typed => !near.includes(typed))!;
};
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(idOf) } }, data: { pausedAt: new Date() } });
const by = (who: Who) => ({
  staff: here[who],
  press: { actorId: idOf(who), job: crew[who], doneAlone: false, why: "It was short." },
});
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
/** Asks. With `alone`, their own yes goes with it when nobody else could give one. */
const ask = (
  who: Who,
  {
    typed,
    at = new Date(),
    alone = false,
    cents = 25,
    of = [],
  }: { typed?: string; at?: Date; alone?: boolean; cents?: number; of?: Who[] } = {},
) =>
  inside(() =>
    askAboutMoney(
      by(who),
      { kind: KIND, subject: null, why: "It was short.", room: "money" },
      async () => ({ cents, first: of.map(idOf) }),
      {
        ...(typed !== undefined && { code: { typed, at, key } }),
        ...(alone && {
          alone: made => yesTo({ staff: here[who], userId: idOf(who) }, made, KIND as never, rootOf(false)),
        }),
      },
    ),
  );
async function asked(who: Who, cents = 25, ...of: Who[]) {
  const said = await ask(who, { cents, of });
  if (said.no !== null) throw new Error(said.no);
  return said.id;
}
const event = (who: Who, params: object, body?: object, production = false) =>
  ({
    params,
    url: new URL(origin),
    locals: { root: rootOf(production), viewer: { userId: idOf(who), name: who }, staff: here[who] },
    request: new Request(origin, {
      method: "PUT",
      body: body && JSON.stringify(body),
      headers: { origin, "content-type": "application/json" },
    }),
  }) as never;
async function answer(who: Who, id: string, body: object, production = false) {
  const { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  const response = await inside(async () => PUT(event(who, { id }, body, production))),
    raw = await response.text();
  return { status: response.status, said: raw ? (JSON.parse(raw) as { code?: string; says?: string }) : null };
}
const yes = async (typed?: string) => ({ do: "yes", code: typed ?? (await numbers()) });
const state = async (id: string) => {
  const { answer, answeredById, doneAlone } = await db.staffAsk.findUniqueOrThrow({ where: { id } });
  return {
    answer,
    answeredById,
    doneAlone,
    posted: await db.journalEntry.count({ where: { idempotencyKey: "fix:" + id } }),
  };
};
const done = (who: Who, doneAlone = false) => ({
  answer: "yes" as const,
  answeredById: idOf(who),
  doneAlone,
  posted: 1,
});
const waits = { answer: null, answeredById: null, doneAlone: false, posted: 0 };
const wrongs = async (who: Who) =>
  (await db.rateLimit.findUnique({ where: { key: "staff:code:" + idOf(who) } }))?.count ?? 0;
const lines = async (who: Who) =>
  (
    await db.staffRecord.findMany({
      where: { actorId: idOf(who), action: { startsWith: "sign_in." }, at: { gte: new Date(started) } },
    })
  )
    .map(({ action }) => action)
    .sort();
let started = 0;
beforeEach(() => {
  started = Date.now();
});

it("lets someone answer their own only when nobody else at work could", async () => {
  // Who is at work beside the Owner, whether the Owner is alone then, and who else it waits for.
  for (const [others, alone, second] of [
    [[], true, null],
    [["kai", "rae"], true, null],
    [["sam"], false, "sam"],
    [["noor"], false, "noor"],
  ] as [Who[], boolean, Who | null][]) {
    await db.staffMember.updateMany({ data: { pausedAt: null } });
    await db.staffCodeApp.updateMany({ data: { lastStep: null } });
    await only("ava", ...others);
    const id = await asked("ava"),
      own = await answer("ava", id, await yes());
    expect(own.status, others.join()).toBe(alone ? 200 : 404);
    if (second) {
      expect(await state(id)).toEqual(waits);
      expect((await answer(second, id, await yes())).status).toBe(200);
    }
    expect(await state(id), others.join()).toEqual(done(second ?? "ava", alone));
  }
});

it("lets nobody say yes to their own money while somebody else can", async () => {
  await only("ava", "sam", "noor");
  const id = await asked("ava", 25, "noor");
  expect((await answer("noor", id, await yes())).status).toBe(404);
  expect(await state(id)).toEqual(waits);
  expect((await answer("sam", id, await yes())).status).toBe(200);
  expect(await state(id)).toEqual(done("sam"));
  // Whoever asked and whose money it is are all there are, so it says that nobody else could.
  await only("ava", "noor");
  const next = await asked("ava", 25, "noor");
  expect((await answer("noor", next, await yes())).status).toBe(200);
  expect(await state(next)).toEqual(done("noor", true));
});

it("counts someone with the money tick, and nobody who is paused", async () => {
  here.kai = await atWork(db, idOf("kai"), "help", ["money"]);
  await only("ava", "kai");
  const id = await asked("ava");
  expect((await answer("ava", id, await yes())).status).toBe(404);
  expect((await answer("kai", id, await yes())).status).toBe(200);
  expect(await state(id)).toEqual(done("kai"));

  // The only other one is paused after the Owner asked.
  const next = await asked("ava");
  await only("ava");
  expect((await answer("ava", next, await yes())).status).toBe(200);
  expect(await state(next)).toEqual(done("ava", true));
});

it("is found by nobody else: another job, or anyone at all with no provider", async () => {
  const id = await asked("ava");
  for (const who of ["kai", "rae"] as const) expect((await answer(who, id, await yes())).status, who).toBe(404);
  for (const body of [await yes(), { do: "no", why: "Not now." }, { do: "take-back" }])
    expect((await answer("sam", id, body, true)).status).toBe(404);
  // Every money address asks for one of these powers, so they are all shut there.
  for (const power of ["money_see", "money_hold", "money_move"] as const)
    for (const production of [true, false]) {
      const press = await inside(() =>
        staffPress(event("ava", {}, {}, production), power, async () => Response.json({})),
      );
      const page = await inside(() =>
        staffLoad(event("ava", {}, undefined, production), power, () => 200).catch(
          (error: { status: number }) => error.status,
        ),
      );
      expect([press.status, page], power).toEqual(production ? [404, 404] : [200, 200]);
    }
  expect(await state(id)).toEqual(waits);
});

it("takes the numbers with a yes and with nothing else", async () => {
  const id = await asked("ava");
  for (const body of [
    { do: "yes" },
    { do: "yes", code: "12345" },
    { do: "yes", code: 123456 },
    { do: "yes", code: "12345a" },
    { do: "no", why: "No.", code: "123456" },
    { do: "take-back", code: "123456" },
  ])
    expect((await answer("sam", id, body)).status, JSON.stringify(body)).toBe(400);
  expect([await state(id), await wrongs("sam")]).toEqual([waits, 0]);
  expect((await answer("sam", id, { do: "no", why: "Not now." })).status).toBe(200);
  expect(await state(id)).toEqual({ answer: "no", answeredById: idOf("sam"), doneAlone: false, posted: 0 });
});

it("says why the numbers didn't count, and keeps the ask", async () => {
  const id = await asked("ava"),
    right = await numbers();
  expect(await answer("sam", id, { do: "yes", code: await wrong() })).toEqual({ status: 409, said: { code: "wrong" } });
  // The press is refused and the count stays.
  expect([await wrongs("sam"), await lines("sam"), await state(id)]).toEqual([1, ["sign_in.wrong_code"], waits]);
  // They signed in with these, so they are gone.
  expect(
    (
      await inside(() =>
        accessRows(systemClock, db).signIn(idOf("sam"), here.sam.sessionId.replace("-staff", "-member"), right, key),
      )
    ).outcome,
  ).toBe("in");
  expect(await wrongs("sam")).toBe(0);
  expect(await answer("sam", id, { do: "yes", code: right })).toEqual({ status: 409, said: { code: "used" } });
  expect((await answer("sam", id, await yes(await numbers(1)))).status).toBe(200);
  expect(await state(id)).toEqual(done("sam"));
});

it("locks the press and the door together after five wrong ones", async () => {
  const id = await asked("ava"),
    bad = await wrong(),
    member = here.sam.sessionId.replace("-staff", "-member");
  const signIn = async (typed: string) =>
    (await inside(() => accessRows(systemClock, db).signIn(idOf("sam"), member, typed, key))).outcome;
  // Three at the press and one at the door, then the fifth.
  for (let i = 0; i < 3; i++)
    expect((await answer("sam", id, { do: "yes", code: bad })).said).toEqual({ code: "wrong" });
  expect(await signIn(bad)).toBe("wrong");
  expect((await answer("sam", id, { do: "yes", code: bad })).said).toEqual({ code: "locked" });
  expect(await signIn(await numbers())).toBe("locked");
  expect(await answer("sam", id, await yes())).toEqual({ status: 409, said: { code: "locked" } });
  expect([await lines("sam"), await state(id)]).toEqual([
    ["sign_in.locked", ...Array(4).fill("sign_in.wrong_code")],
    waits,
  ]);
  // Nobody else is locked.
  expect((await answer("noor", id, await yes())).status).toBe(200);

  // The other way round: the fifth at the door shuts the press.
  await db.rateLimit.deleteMany();
  const next = await asked("ava");
  for (let i = 0; i < 4; i++) expect(await signIn(bad)).toBe("wrong");
  expect(await signIn(bad)).toBe("locked");
  expect((await answer("sam", next, await yes())).said).toEqual({ code: "locked" });
});

it("doesn't make a press with wrong numbers wait for the ledger, and takes numbers that were right as they came in", async () => {
  const id = await asked("ava"),
    bad = await wrong();
  let go = () => {},
    begun = () => {};
  const free = new Promise<void>(done => {
      go = done;
    }),
    taken = new Promise<void>(done => {
      begun = done;
    });
  const busy = inside(() =>
    inLedger(async () => {
      begun();
      await free;
    }),
  );
  await taken;
  try {
    expect(await answer("sam", id, { do: "yes", code: bad })).toEqual({ status: 409, said: { code: "wrong" } });
    expect(await ask("sam", { typed: bad })).toEqual({ no: "waiting" });
  } finally {
    go();
  }
  await busy;
  expect([await wrongs("sam"), await state(id)]).toEqual([1, waits]);

  // They waited two minutes, so by now the app shows others.
  expect((await answer("ava", id, { do: "take-back" })).status).toBe(200);
  const typed = await numbers(-4);
  expect((await ask("sam", { typed })).no).toBe("wrong");
  expect((await ask("sam", { typed, at: new Date(Date.now() - 120_000) })).no).toBeNull();
});

it("uses up no numbers when nothing was done", async () => {
  // Its yes can't be done.
  const cant = await asked("ava", 0),
    right = await numbers();
  expect(await answer("sam", cant, { do: "yes", code: right })).toMatchObject({
    status: 409,
    said: { says: "nothing" },
  });
  expect(await state(cant)).toEqual(waits);
  expect((await answer("ava", cant, { do: "take-back" })).status).toBe(200);
  // Somebody answered it.
  const id = await asked("ava");
  expect((await answer("noor", id, await yes())).status).toBe(200);
  expect((await answer("sam", id, { do: "yes", code: right })).status).toBe(409);
  expect(await state(id)).toEqual(done("noor"));
  const next = await asked("ava");
  expect((await answer("sam", next, { do: "yes", code: right })).status).toBe(200);
});

it("two yeses at once are one, and the same numbers twice are one press", async () => {
  const id = await asked("ava"),
    said = await Promise.all([answer("sam", id, await yes()), answer("noor", id, await yes())]);
  expect(said.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect((await state(id)).posted).toBe(1);
  const [one, typed] = [await asked("ava"), await numbers(1)];
  const twice = await Promise.all([
    answer("sam", one, { do: "yes", code: typed }),
    answer("sam", one, { do: "yes", code: typed }),
  ]);
  expect(twice.map(({ status }) => status).sort()).toEqual([200, 409]);
});

it("keeps the ask and the yes of someone alone together, with one set of numbers", async () => {
  await only("ava");
  expect(await ask("ava", { typed: await wrong(), alone: true })).toEqual({ no: "wrong" });
  // The yes can't be done, so nothing was asked and the numbers are still good.
  const right = await numbers();
  await expect(ask("ava", { typed: right, alone: true, cents: 0 })).rejects.toThrow("nothing");
  expect(await db.staffAsk.count({ where: { kind: KIND, answer: null } })).toBe(0);
  const said = await ask("ava", { typed: right, alone: true });
  if (said.no !== null) throw new Error(said.no);
  expect([said.done, await state(said.id)]).toEqual([true, done("ava", true)]);
  expect((await inside(() => askWith(said.id)))?.answer).toBe("yes");
});

it("waits for the second person who came to work meanwhile", async () => {
  await only("ava", "noor");
  const said = await ask("ava", { typed: await numbers(), alone: true });
  if (said.no !== null) throw new Error(said.no);
  expect([said.done, await state(said.id)]).toEqual([false, waits]);
  // One waits already, so the same press again asks nothing and uses up no numbers.
  const next = await numbers(1);
  expect(await ask("ava", { typed: next, alone: true })).toEqual({ no: "waiting" });
  expect((await answer("ava", said.id, { do: "take-back" })).status).toBe(200);
  expect((await ask("ava", { typed: next })).no).toBeNull();
});

it("is never about an account", () =>
  expect(() =>
    askAboutMoney(
      by("ava"),
      { kind: KIND, subject: { kind: "account", id: idOf("kai") }, why: "", room: "money" },
      async () => ({ first: [] }),
    ),
  ).toThrow("never about an account"));
