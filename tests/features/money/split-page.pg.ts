import { afterAll, beforeAll, expect, it } from "bun:test";
import { answerShares, askForShares } from "../../../src/features/money/store/shares.ts";
import { load } from "../../../src/routes/[handle=at]/money/+page.server.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Who may open the public split page, and what its data holds (spec, 4.4). Whose names it shows is in shares.pg.ts.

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

const ADULT = new Date("2000-01-01"),
  YOUNG = new Date("2090-01-01"),
  then = () => new TestClock("2026-01-10T12:00:00Z");
async function person(adultOn = ADULT) {
  const id = "split" + String(++made).padStart(3, "0");
  await db.user.create({
    data: {
      id,
      name: "Private name",
      email: id + "@test.ruken.invalid",
      adultOn,
      makerPage: { create: { handle: id, name: "Page of " + id, listed: true } },
    },
  });
  return id;
}
/** Someone with a game, which is out unless it says otherwise. */
async function maker({ out = true, adultOn = ADULT, releasedAt = null as Date | null } = {}) {
  const makerUserId = await person(adultOn),
    publicId = "splitpage" + "abcdefghijklmnop"[made % 16];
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
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id, releasedAt } });
  }
  return makerUserId;
}
/** What the page gets, or the status they get instead. */
async function open(handle: string, viewer: string | null = null, production = false) {
  const headers: Record<string, string> = {},
    locals = { viewer: viewer && { userId: viewer, ageBand: "adult" }, root: { auth: { production } } };
  const got = await asRequest<unknown>(db, () =>
    Promise.resolve()
      .then(() =>
        load({
          params: { handle: "@" + handle },
          locals,
          parent: () => Promise.resolve({ languages: ["en"] }),
          setHeaders: (set: object) => Object.assign(headers, set),
        } as never),
      )
      .catch((thrown: { status?: number }) => {
        if (!thrown.status) throw thrown;
        return thrown.status;
      }),
  );
  expect(headers).toEqual({ "cache-control": "no-store", "x-robots-tag": "noindex" });
  return got;
}

it("shows anyone the shares, and holds nothing else about anyone", async () => {
  const studio = await maker(),
    other = await person();
  const said = await asRequest(db, () =>
    askForShares(
      studio,
      [
        { handle: null, percent: 60 },
        { handle: other, percent: 40 },
      ],
      then(),
    ),
  );
  if (!("asked" in said)) throw new Error(said.problem);
  expect(await asRequest(db, () => answerShares(said.asked, other, "yes", then()))).toBe("agreed");
  // The whole of it, so an amount, an id or a sharer's address could not slip in.
  const page = {
    handle: studio,
    split: {
      studio: "Page of " + studio,
      friends: false,
      shares: [
        { name: "Page of " + studio, percent: 60 },
        { name: "Page of " + other, percent: 40 },
      ],
    },
    extraPercent: 70,
    paid: true,
    fans: true,
    title: "Money",
    backTo: "/@" + studio,
  };
  for (const viewer of [null, studio, other]) expect(await open(studio, viewer)).toEqual(page);
});

it("is all the maker's when nobody shares it", async () => {
  const studio = await maker();
  expect(await open(studio)).toMatchObject({ split: { shares: [{ name: "Page of " + studio, percent: 100 }] } });
});

it("isn't there without a game out, for a page that is down, or while the gate is shut", async () => {
  const studio = await maker(),
    down = await maker();
  await db.makerPage.update({ where: { userId: down }, data: { listed: false } });
  expect([
    await open("nobody-here"),
    await open(await person()),
    await open(await maker({ out: false })),
    await open(await maker({ releasedAt: new Date("2099-01-01") })),
    await open(down),
    await open(down, down),
  ]).toEqual([404, 404, 404, 404, 404, 404]);
  expect([await open(studio, null, true), await open(studio, studio, true)]).toEqual([404, 404]);
});

it("follows the profile's own rules for who sees whom", async () => {
  const [studio, young] = [await maker(), await maker({ adultOn: YOUNG })],
    reader = await person();
  await db.personLimit.create({ data: { userId: reader, otherId: studio, kind: "block", madeAt: new Date() } });
  expect([await open(studio, reader), await open(studio)]).toEqual([404, expect.objectContaining({ handle: studio })]);
  // The page of someone under 18 is for their friends and themselves.
  expect([await open(young), await open(young, reader)]).toEqual([404, 404]);
  expect(await open(young, young)).toMatchObject({ handle: young, split: { friends: true } });
});
