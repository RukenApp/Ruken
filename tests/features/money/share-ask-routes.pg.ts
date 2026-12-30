import { afterAll, beforeAll, expect, it } from "bun:test";
import { answerShares, askForShares } from "../../../src/features/money/store/shares.ts";
import { PUT } from "../../../src/routes/api/money/shares/[ask=id]/+server.ts";
import { load } from "../../../src/routes/studio/money/shares/[ask=id]/+page.server.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Who the page of one ask is there for, and what its presses are answered (spec, 5.2). The rows themselves are in shares.pg.ts.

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
  const id = "asked" + String(++made).padStart(3, "0");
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
/** A maker who asks someone for 60 and 40. */
async function asked() {
  const studio = await person(),
    other = await person();
  const publicId = "askgames" + "abcdefghij"[made % 10] + "abcdefghij"[Math.floor(made / 10) % 10];
  await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId: studio,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  const answer = await asRequest(db, () =>
    askForShares(studio, [
      { handle: null, percent: 60 },
      { handle: other, percent: 40 },
    ]),
  );
  if (!("asked" in answer)) throw new Error(answer.problem);
  return { id: answer.asked, studio, other };
}
/** As if they had said no 8 days sooner, so they can be asked again. */
const longAgo = (askId: string) =>
  db.sharePart.updateMany({ where: { askId, answer: "no" }, data: { answeredAt: new Date(Date.now() - 9 * 864e5) } });
const locals = (userId: string | null, production: boolean) => ({
  viewer: userId && { userId },
  root: { auth: { production } },
});
/** What the page shows them, or the status or the address they get instead. */
const open = (ask: string, userId: string | null, production = true) =>
  asRequest<unknown>(db, () =>
    Promise.resolve()
      .then(() =>
        load({
          url: new URL("/studio/money/shares/" + ask, origin),
          request: new Request(origin),
          params: { ask },
          setHeaders: () => {},
          locals: locals(userId, production),
        } as never),
      )
      .catch((thrown: { status?: number; location?: string }) => thrown.location ?? thrown.status),
  );
async function press(ask: string, userId: string, answer: string, seen = ["yes", "no"]) {
  const url = new URL("/api/money/shares/" + ask, origin);
  const request = new Request(url, {
    method: "PUT",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ answer, ...(answer === "again" && { seen }) }),
  });
  const response = await asRequest(db, () =>
    Promise.resolve(PUT({ request, url, params: { ask }, locals: locals(userId, true) } as never)),
  );
  if (!response.ok) return response.status;
  const said = (await response.json()) as { outcome: string; ask: { id: string } };
  // Every answer brings the ask as it is now, so the page never has to load again.
  if (said.outcome !== "many") expect(said.ask).toMatchObject({ id: ask });
  return said.outcome;
}

it("has no page and takes no answer while nobody has asked, whoever comes", async () => {
  const someone = await person(),
    none = "a".repeat(24);
  expect(await db.shareAsk.count()).toBe(0);
  expect([await open(none, someone), await open(none, null), await press(none, someone, "yes")]).toEqual([
    404, 404, 404,
  ]);
  // `press` is where shares are shut, so it didn't even count.
  expect(await db.rateLimit.count()).toBe(0);
});

it("is there for those in the ask alone, and asks someone signed out to sign in", async () => {
  const { id, studio, other } = await asked(),
    stranger = await person();
  expect(await open(id, studio)).toMatchObject({ ask: { id, yours: true }, begun: false, paid: false });
  expect(await open(id, other, false)).toMatchObject({ ask: { id, yours: false }, paid: true });
  expect([await open(id, stranger), await open(id, null)]).toEqual([
    404,
    "/sign-in?next=" + encodeURIComponent("/studio/money/shares/" + id),
  ]);
  for (const answer of ["yes", "no", "again", "take_back"]) expect(await press(id, stranger, answer), answer).toBe(404);
  // Only who asked can ask again or take it back, and they can't say no to themselves.
  expect([await press(id, other, "again"), await press(id, other, "take_back"), await press(id, studio, "no")]).toEqual(
    [404, 404, 404],
  );
  expect(
    await db.shareAsk.findUnique({ where: { id }, include: { parts: { orderBy: { percent: "asc" } } } }),
  ).toMatchObject({ state: "open", parts: [{ answer: null }, { answer: "yes" }] });
});

it("takes one person's answers from two devices, and none once everyone said yes", async () => {
  const { id, studio, other } = await asked();
  expect([await press(id, other, "no"), await press(id, studio, "again")]).toEqual(["open", "wait"]);
  expect(await open(id, studio)).toMatchObject({
    ask: { again: expect.stringMatching(/^\d{4}-\d\d-\d\d$/), people: [{ says: "yes" }, { says: "no" }] },
  });
  await longAgo(id);
  expect(await open(id, studio)).toMatchObject({ ask: { again: null } });
  expect([await press(id, studio, "again"), await press(id, other, "yes")]).toEqual(["open", "agreed"]);
  // The other device still shows the question. The same answer is one answer, and another comes too late.
  expect([await press(id, other, "yes"), await press(id, other, "no"), await press(id, studio, "take_back")]).toEqual([
    "agreed",
    "over",
    "over",
  ]);
  expect(await db.splitVersion.count({ where: { askId: id } })).toBe(1);
  expect(await open(id, other)).toMatchObject({
    ask: {
      state: "agreed",
      people: [
        { had: 100, percent: 60 },
        { had: 0, percent: 40 },
      ],
    },
    begun: false,
  });
});

it("doesn't wipe an answer that whoever asks again never saw", async () => {
  const { id, studio, other } = await asked();
  expect(await press(id, other, "no")).toBe("open");
  await longAgo(id);
  expect(await press(id, studio, "again", ["yes", "waiting"])).toBe("changed");
  expect(await open(id, studio)).toMatchObject({ ask: { state: "open", people: [{ says: "yes" }, { says: "no" }] } });
  expect(await press(id, studio, "again", ["yes", "no"])).toBe("open");
  expect(await open(id, studio)).toMatchObject({ ask: { people: [{ says: "yes" }, { says: "waiting" }] } });
});

it("says of an ask from long ago that its shares count", async () => {
  const studio = await person(),
    other = await person(),
    then = new Date("2026-01-10T12:00:00Z");
  const { id } = await db.shareAsk.create({
    data: {
      studioUserId: studio,
      askedAt: then,
      parts: {
        create: [
          { userId: studio, percent: 60, answer: "yes", answeredAt: then },
          { userId: other, percent: 40 },
        ],
      },
    },
  });
  await asRequest(db, () => answerShares(id, other, "yes", new TestClock("2026-01-10T12:00:00Z")));
  expect(await open(id, other)).toMatchObject({ ask: { state: "agreed", from: "2026-02" }, begun: true });
});

it("is gone for everyone but who asked once it is taken back", async () => {
  const { id, studio, other } = await asked();
  expect([
    await press(id, studio, "take_back"),
    await press(id, studio, "take_back"),
    await press(id, other, "yes"),
  ]).toEqual(["taken_back", "taken_back", 404]);
  expect([await open(id, other), await open(id, studio)]).toMatchObject([
    404,
    { ask: { state: "taken_back", people: [] } },
  ]);
});

it("answers a yes that waited for a take-back as if there were no ask", async () => {
  const { id, studio, other } = await asked();
  const waiting = async () =>
    (
      await db.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`
    )[0]!.n;
  let late: Promise<unknown> = Promise.resolve();
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE id = ${id} FOR UPDATE`;
      late = press(id, other, "yes");
      for (const end = Date.now() + 5000; !(await waiting()); await Bun.sleep(5))
        if (Date.now() > end) throw new Error("Nobody waits");
      await tx.sharePart.deleteMany({ where: { askId: id } });
      await tx.shareAsk.update({ where: { id }, data: { state: "taken_back", endedAt: new Date() } });
    },
    { timeout: 20_000 },
  );
  expect(await late).toBe(404);
  expect(await db.shareAsk.findUnique({ where: { id } })).toMatchObject({ state: "taken_back", studioUserId: studio });
});

it("counts every press, and says when there were too many", async () => {
  const { id, other } = await asked(),
    said: unknown[] = [];
  for (let n = 0; n < 21; n++) said.push(await press(id, other, "no"));
  expect(said).toEqual([...Array<string>(20).fill("open"), "many"]);
});
