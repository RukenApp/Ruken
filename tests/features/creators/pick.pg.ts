import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { gamesToPost, mayPost } from "../../../src/features/creators/store/pick.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { creatorWorld } from "../../support/fan-clips.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"];
const viewer = { userId: "creator", ageBand: "adult" } as Viewer;
async function inside<T>(work: () => Promise<T>) {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db);
});
afterAll(async () => {
  await database?.stop();
});

it("a game can be found without playing, even with clips off, but never through a block or before release", async () => {
  const find = () => inside(() => gamesToPost(viewer, "mOsS"));
  expect(await inside(() => gamesToPost(viewer, ""))).toEqual([]);
  expect(await find()).toMatchObject([{ name: "Moss Runner", off: false }]);
  await db.game.create({
    data: { id: "bonus", publicId: "testbonus2", name: "100%_Bonus", slug: "bonus", makerUserId: "maker" },
  });
  await db.gamePull.create({
    data: {
      id: "bonus-pull",
      gameId: "bonus",
      commitSha: "b".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({
    where: { id: "bonus" },
    data: {
      state: "live",
      livePullId: "bonus-pull",
      oneLine: "Bonus.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/bonus",
      ageRating: "age_3",
    },
  });
  for (const query of ["%", "_"])
    expect((await inside(() => gamesToPost(viewer, query))).map(game => game.name)).toEqual(["100%_Bonus"]);
  await db.fanClipsOff.create({ data: { gameId: "game", at: new Date() } });
  expect(await find()).toMatchObject([{ name: "Moss Runner", off: true }]);
  await db.personLimit.create({ data: { userId: "creator", otherId: "maker", kind: "block", madeAt: new Date() } });
  expect(await find()).toEqual([]);
  expect(await inside(() => gamesToPost(viewer, "", "moss-runner"))).toEqual([]);
  await db.personLimit.deleteMany({ where: { userId: "creator" } });
  await db.game.update({ where: { id: "game" }, data: { releasedAt: new Date("2099-01-01") } });
  expect(await find()).toEqual([]);
});

it("a missing birthday always comes first, and the young gate applies to a known birthday", async () => {
  const teen: Viewer = { ...viewer, ageBand: "under16" };
  expect(await inside(() => mayPost(teen, false))).toBe("young");
  expect(await inside(() => mayPost(teen, true))).toBeNull();
  await db.user.update({ where: { id: viewer.userId }, data: { adultOn: null } });
  expect(await inside(() => mayPost(teen, true))).toBe("age");
});
