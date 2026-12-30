import { afterAll, beforeAll, expect, it } from "bun:test";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import { createSearch } from "../../../src/features/feed/search.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const clock = new TestClock("2026-12-21T12:00:00Z");
beforeAll(async () => {
  database = await startTestDatabase();
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it(
  "bounds candidates, hides young pictures and counts only eligible reads",
  async () =>
    handle({
      event: {} as never,
      resolve: async () => {
        const db = database.prisma;
        const today = new Date("2026-12-21");
        const ids = ["viewer", "ruken-custodian", "hidden", "teen", "unknown", "adult"];
        for (const id of ids) {
          await db.user.create({
            data: {
              id,
              name: id,
              email: id + "@example.test",
              adultOn: id === "unknown" ? null : id === "teen" ? new Date("2026-12-22") : today,
              makerPage: {
                create: { name: "Green Leaf", handle: "leaf-" + id, listed: id !== "hidden", photoKey: id },
              },
            },
          });
        }
        await db.makerFollow.create({ data: { followerId: "viewer", makerId: "adult", followedAt: today } });
        const repo = feedRepository(clock);
        const search = createSearch({ ...repo, media: key => "/" + key });
        const find = (q: string) => search.find(q, null, "viewer");
        expect((await find(" é ")).memberState).toBe("none");
        expect((await search.find("leaf")).memberState).toBe("signed-out");
        expect(await db.rateLimit.count()).toBe(0);
        expect((await find("leaf")).members).toEqual([
          { name: "Green Leaf", handle: "leaf-adult", photo: "/adult", following: true },
        ]);
        for (const id of ["teen", "unknown"]) {
          for (const prefix of ["", "@"]) {
            expect((await find(prefix + "leaf-" + id)).members).toEqual([
              { name: "Green Leaf", handle: "leaf-" + id, photo: null, following: false },
            ]);
          }
        }
        for (const q of ["le%", "le_", "le\\"]) expect(await repo.members("viewer", q, q, [], [])).toEqual([]);
        for (let n = 8; n < 30; n++) expect((await find("green")).memberState).toBe("ready");
        expect((await find("green")).memberState).toBe("limited");

        const batch = Array.from({ length: 205 }, (_, i) => "batch-" + i);
        await db.user.createMany({
          data: batch.map(id => ({ id, name: id, email: id + "@example.test", adultOn: today })),
        });
        await db.makerPage.createMany({ data: batch.map(userId => ({ userId, name: userId, handle: userId })) });
        const candidates = await repo.members("adult", "batch", "batch", [], []);
        expect(candidates).toHaveLength(200);
        return new Response();
      },
    }),
  30000,
);
