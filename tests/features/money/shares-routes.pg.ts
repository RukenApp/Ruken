import { afterAll, beforeAll, expect, it } from "bun:test";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { answerShares, sharesOnMoney } from "../../../src/features/money/store/shares.ts";
import { POST } from "../../../src/routes/api/money/shares/+server.ts";
import { load } from "../../../src/routes/studio/money/shares/+page.server.ts";
import { load as loadAsk } from "../../../src/routes/studio/money/shares/[ask=id]/+page.server.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Asking for new shares, and the rows about them on Money (spec, 5.1 and 5.2). The rows themselves are in shares.pg.ts.

let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const origin = "https://test.ruken.invalid";
async function person() {
  const id = "asks" + String(++made).padStart(3, "0");
  await db.user.create({
    data: {
      id,
      name: "Private name",
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2015-01-01"),
      makerPage: { create: { handle: id, name: "Page of " + id, listed: true } },
    },
  });
  return id;
}
async function maker({ out = false } = {}) {
  const makerUserId = await person(),
    publicId = "askforms" + "abcdefghij"[made % 10] + "abcdefghij"[Math.floor(made / 10) % 10];
  const { id: gameId } = await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  if (out) {
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: new Date("2026-01-01"),
      },
    });
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id } });
  }
  return makerUserId;
}
const locals = (userId: string | null) => ({
  viewer: userId && { userId },
  held: null,
  root: { auth: { production: false } },
});
type Lines = [handle: string | null, percent: number][];
async function ask(userId: string, lines: Lines, instead: string | null = null, agreed: string | null = null) {
  const url = new URL("/api/money/shares", origin),
    people = lines.map(([handle, percent]) => ({ handle, percent }));
  const request = new Request(url, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ people, instead, agreed }),
  });
  const response = await asRequest(db, () => Promise.resolve(POST({ request, url, locals: locals(userId) } as never)));
  return response.ok
    ? ((await response.json()) as { outcome: string; id?: string | null })
    : { outcome: String(response.status) };
}
async function asked(...how: Parameters<typeof ask>) {
  const { outcome, id } = await ask(...how);
  if (outcome !== "asked" || !id) throw new Error(outcome);
  return id;
}
/** What the form starts from, or the status or the address they get instead. */
const open = (userId: string | null) =>
  asRequest<unknown>(db, () =>
    Promise.resolve()
      .then(() =>
        load({
          url: new URL("/studio/money/shares", origin),
          request: new Request(origin),
          setHeaders: () => {},
          locals: locals(userId),
        } as never),
      )
      .catch((thrown: { status?: number; location?: string }) => thrown.location ?? thrown.status),
  );
/** The page of one ask, or the status they get instead. */
const askPage = (ask: string, userId: string) =>
  asRequest<unknown>(db, () =>
    Promise.resolve()
      .then(() =>
        loadAsk({
          url: new URL("/studio/money/shares/" + ask, origin),
          request: new Request(origin),
          params: { ask },
          setHeaders: () => {},
          locals: locals(userId),
        } as never),
      )
      .catch((thrown: { status?: number }) => thrown.status),
  );
const says = (id: string, who: string, reply: "yes" | "no" | "take_back", clock?: TestClock) =>
  asRequest(db, () => answerShares(id, who, reply, clock));
/** As if they had said no 8 days sooner, so they can be asked again. */
const longAgo = (askId: string) =>
  db.sharePart.updateMany({ where: { askId, answer: "no" }, data: { answeredAt: new Date(Date.now() - 9 * 864e5) } });
/** What a page is given of it. */
async function money(who: string, gate = true, clock?: TestClock) {
  const { asks, studios } = await asRequest(db, () => sharesOnMoney(who, gate, clock));
  return { asks, studios };
}

it("has a form for whoever makes games, and for nobody else", async () => {
  const studio = await maker(),
    other = await person();
  expect(await open(studio)).toMatchObject({
    form: {
      studio: "Page of " + studio,
      lines: [{ handle: null, name: "Page of " + studio, had: 100, percent: 100 }],
      seen: { out: false, friends: false },
      instead: null,
      agreed: null,
    },
    paid: true,
  });
  expect([await open(other), await open(null), (await ask(other, [[null, 100]])).outcome]).toEqual([
    404,
    "/sign-in?next=" + encodeURIComponent("/studio/money/shares"),
    "404",
  ]);
});

it("asks, or says what is wrong with the shares and asks nobody", async () => {
  const studio = await maker(),
    other = await person();
  for (const [lines, outcome] of [
    [
      [
        [null, 60],
        ["nobody-here", 40],
      ],
      "person",
    ],
    [
      [
        [null, 60],
        [other, 41],
      ],
      "sum",
    ],
    [
      [
        [null, 60],
        [other, 20],
        [other, 20],
      ],
      "twice",
    ],
    [
      [
        [null, 60.5],
        [other, 39.5],
      ],
      "percent",
    ],
    [[[null, 100]], "same"],
    [[], "nobody"],
    [Array.from({ length: 11 }, () => [other, 9]), "too-many"],
  ] as [Lines, string][])
    expect((await ask(studio, lines)).outcome).toBe(outcome);
  expect(await db.shareAsk.count({ where: { studioUserId: studio } })).toBe(0);
  const id = await asked(studio, [
    [null, 60],
    ["@" + other.toUpperCase(), 40],
  ]);
  expect(
    await db.sharePart.findMany({
      where: { askId: id },
      orderBy: { percent: "desc" },
      select: { userId: true, percent: true, answer: true },
    }),
  ).toEqual([
    { userId: studio, percent: 60, answer: "yes" },
    { userId: other, percent: 40, answer: null },
  ]);
});

it("changes the percents after a no, and never leaves two asks or none", async () => {
  const studio = await maker(),
    other = await person(),
    first = await asked(studio, [
      [null, 60],
      [other, 40],
    ]);
  await says(first, other, "no");
  // The form starts from what they asked for.
  expect(await open(studio)).toMatchObject({
    form: {
      instead: first,
      lines: [
        { handle: null, had: 100, percent: 60 },
        { handle: other, had: 0, percent: 40 },
      ],
    },
  });
  // A mistake in the new one leaves the old one open, with its answer.
  expect(
    (
      await ask(
        studio,
        [
          [null, 60],
          ["nobody-here", 40],
        ],
        first,
      )
    ).outcome,
  ).toBe("person");
  expect(
    await db.shareAsk.findUnique({ where: { id: first }, include: { parts: { where: { userId: other } } } }),
  ).toMatchObject({ state: "open", parts: [{ answer: "no" }] });
  // Nor can the maker ask them for 7 days, and the first ask stays too.
  expect(
    await ask(
      studio,
      [
        [null, 50],
        [other, 50],
      ],
      first,
    ),
  ).toEqual({
    outcome: "wait",
    names: ["Page of " + other],
    from: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
  } as never);
  await longAgo(first);
  const second = await asked(
    studio,
    [
      [null, 50],
      [other, 50],
    ],
    first,
  );
  expect(await db.shareAsk.findUnique({ where: { id: first } })).toMatchObject({ state: "taken_back" });
  expect((await money(other)).asks).toEqual([{ id: second, asker: "Page of " + studio, handle: studio, answer: null }]);
  // Another device knows of no ask, or of the one before.
  for (const instead of [null, first])
    expect(
      await ask(
        studio,
        [
          [null, 70],
          [other, 30],
        ],
        instead,
      ),
    ).toEqual({ outcome: "open", id: second });
  // Everyone said yes to it meanwhile, so what they typed no longer starts from the shares there are.
  expect(await says(second, other, "yes")).toBe("agreed");
  expect(
    await ask(
      studio,
      [
        [null, 70],
        [other, 30],
      ],
      second,
    ),
  ).toEqual({ outcome: "open", id: second });
  // Nor from a page of before any ask, which knows of no agreed shares.
  expect(
    await ask(studio, [
      [null, 70],
      [other, 30],
    ]),
  ).toEqual({ outcome: "open", id: second });
  expect(await db.shareAsk.count({ where: { studioUserId: studio } })).toBe(2);
  const { form } = (await open(studio)) as { form: { instead: string | null; agreed: string | null } };
  expect(form).toMatchObject({ instead: null, agreed: second });
  await asked(
    studio,
    [
      [null, 70],
      [other, 30],
    ],
    form.instead,
    form.agreed,
  );
});

it("keeps someone who said no to losing their share in the form, with the share they have", async () => {
  const studio = await maker(),
    [stays, goes] = [await person(), await person()],
    first = await asked(studio, [
      [null, 50],
      [stays, 30],
      [goes, 20],
    ]);
  await says(first, stays, "yes");
  await says(first, goes, "yes");
  const second = await asked(
      studio,
      [
        [null, 60],
        [stays, 40],
      ],
      null,
      first,
    ),
    lines = async () =>
      ((await open(studio)) as { form: { lines: { handle: string | null; percent: number }[] } }).form.lines.map(
        ({ handle, percent }) => [handle, percent],
      );
  expect(await lines()).toEqual([
    [null, 60],
    [stays, 40],
  ]);
  await says(second, goes, "no");
  expect(await lines()).toEqual([
    [null, 60],
    [stays, 40],
    [goes, 20],
  ]);
});

it("says that a maker under 18 has a page only their friends can see", async () => {
  const studio = await maker({ out: true }),
    other = await person(),
    teen = { adultOn: new Date(Date.now() + 365 * 864e5) };
  await says(
    await asked(studio, [
      [null, 60],
      [other, 40],
    ]),
    other,
    "yes",
  );
  const page = async () => (await money(other)).studios.map(({ page, friends }) => ({ page, friends }));
  expect(await page()).toEqual([{ page: "/@" + studio + "/money", friends: false }]);
  await db.user.update({ where: { id: studio }, data: teen });
  expect(await page()).toEqual([{ page: null, friends: true }]);
  expect(await open(studio)).toMatchObject({ form: { seen: { out: true, friends: true } } });
  await db.makerFollow.createMany({
    data: [
      [studio, other],
      [other, studio],
    ].map(([followerId, makerId]) => ({ followerId: followerId!, makerId: makerId!, followedAt: new Date() })),
  });
  expect(await page()).toEqual([{ page: "/@" + studio + "/money", friends: true }]);
});

it("lets a yes that got there first stand when the maker changes the ask", async () => {
  const studio = await maker(),
    other = await person(),
    id = await asked(studio, [
      [null, 60],
      [other, 40],
    ]);
  const waiting = async () =>
    (
      await db.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
    )[0]!.n;
  let change: Promise<unknown> = Promise.resolve(),
    yes: Promise<unknown> = Promise.resolve();
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE id = ${id} FOR UPDATE`;
      const until = async (count: number) => {
        for (const end = Date.now() + 5000; (await waiting()) < count; await Bun.sleep(5))
          if (Date.now() > end) throw new Error("Nobody waits");
      };
      yes = says(id, other, "yes");
      await until(1);
      change = ask(
        studio,
        [
          [null, 50],
          [other, 50],
        ],
        id,
      );
      await until(2);
    },
    { timeout: 20_000 },
  );
  expect([await yes, await change]).toEqual(["agreed", { outcome: "open", id }]);
  expect(await db.shareAsk.count({ where: { studioUserId: studio } })).toBe(1);
});

it("puts the asks that wait for someone first on their Money, also when they never made a game", async () => {
  const [one, two, three] = [await maker(), await maker(), await maker()],
    other = await person(),
    asks: string[] = [];
  for (const studio of [one, two, three])
    asks.push(
      await asked(studio, [
        [null, 60],
        [other, 40],
      ]),
    );
  await says(asks[0]!, other, "no");
  expect(await money(other)).toEqual({
    studios: [],
    asks: [
      [1, null],
      [2, null],
      [0, "no"],
    ].map(([at, answer]) => ({
      id: asks[at as number],
      asker: "Page of " + [one, two, three][at as number],
      handle: [one, two, three][at as number],
      answer,
    })) as never,
  });
});

it("shows each studio someone shares, their own first, and its public page only once a game is out and the gate is open", async () => {
  const studio = await maker({ out: true }),
    other = await maker(),
    id = await asked(studio, [
      [null, 60],
      [other, 40],
    ]);
  const own = {
    handle: other,
    yours: true,
    page: null,
    from: null,
    ask: null,
    ended: false,
    people: [{ you: true, percent: 100, next: 100 }],
  };
  expect(await money(studio)).toMatchObject({
    studios: [
      {
        handle: studio,
        yours: true,
        page: "/@" + studio + "/money",
        from: null,
        ask: { id, waitsFor: ["Page of " + other] },
      },
    ],
  });
  expect((await money(studio, false)).studios).toMatchObject([{ handle: studio, page: null }]);
  expect((await money(other)).studios).toMatchObject([own]);
  await says(id, other, "yes");
  const { studios } = await money(other);
  expect(studios).toMatchObject([
    own,
    {
      handle: studio,
      name: "Page of " + studio,
      yours: false,
      ask: null,
      people: [
        { you: false, percent: 100, next: 60 },
        { you: true, percent: 0, next: 40 },
      ],
    },
  ]);
  expect(studios[1]!.from).toMatch(/^\d{4}-\d\d$/);
  // An address is on their page. An account's id is nowhere, so it isn't here.
  for (const one of studios) expect(Object.keys(one).filter(key => /id$/i.test(key))).toEqual([]);
});

it("ends an ask when someone in it closes their account, and tells the maker and nobody else, until they ask again or a month has gone", async () => {
  const studio = await maker(),
    other = await person(),
    third = await person(),
    none = { asks: [], studios: [] },
    clock = new TestClock(new Date().toISOString());
  const ended = async (at?: TestClock) => (await money(studio, true, at)).studios.map(one => one.ended);
  const first = await asked(studio, [
    [null, 50],
    [other, 40],
    [third, 10],
  ]);
  await says(first, third, "yes");
  expect(await ended()).toEqual([false]);
  const { closeMoney } = leavers(true, undefined, db);
  expect(await db.$transaction(tx => closeMoney(tx, other))).toBe(true);
  expect(await db.shareAsk.findUnique({ where: { id: first }, include: { parts: true } })).toMatchObject({
    state: "taken_back",
    parts: [
      { userId: studio, answer: "yes" },
      { userId: third, answer: "yes" },
    ],
  });
  expect([await ended(), await money(other), await money(third)]).toEqual([[true], none, none]);
  expect([await askPage(first, other), await askPage(first, third)]).toEqual([404, 404]);
  expect(await askPage(first, studio)).toMatchObject({ ask: { state: "taken_back", people: [] } });
  clock.advance({ hours: 31 * 24 });
  expect(await ended(clock)).toEqual([false]);
  await asked(studio, [
    [null, 70],
    [other, 30],
  ]);
  expect(await ended()).toEqual([false]);
});

it("counts every try, and says when there were too many", async () => {
  const studio = await maker(),
    said: string[] = [];
  for (let n = 0; n < 21; n++) said.push((await ask(studio, [[null, 100]])).outcome);
  expect(said).toEqual([...Array<string>(20).fill("same"), "many"]);
});
