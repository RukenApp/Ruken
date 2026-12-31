import { afterAll, beforeAll, expect, it } from "bun:test";
import { noticesOf, playerNoticesOf } from "../../../src/features/notices/repository.ts";
import { stopAddress } from "../../../src/features/notices/stop.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { stopEmailsKey } from "../../../src/lib/server/keys.ts";
import { GET, POST } from "../../../src/routes/stop-emails/+server.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const key = stopEmailsKey("a secret for this test"),
  site = "https://ruken.io";
beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

let made = 0;
const person = async () =>
  (
    await database.prisma.user.create({
      data: { name: "Reader", email: `stop-${++made}@example.com`, emailVerified: true },
    })
  ).id;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const inside = async <T>(work: () => T | Promise<T>) => {
  let answer!: T;
  await handle({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer;
};
const event = (address: string) => ({ url: new URL(address), locals: { root: { stops: { key } } } }) as never;
const press = (address: string) => inside(async () => (await POST(event(address))).status);
const makerOn = async (id: string) => Object.values((await inside(() => noticesOf(id, { sells: true }))).on);
const playerOn = async (id: string) =>
  Object.values((await inside(() => playerNoticesOf(id, { follows: true, early: true })))!.on);

it("one press stops every email of that kind, and leaves the other kind on", async () => {
  const id = await person();
  expect(await press(stopAddress(site, key, "maker", id))).toBe(200);
  expect(new Set(await makerOn(id))).toEqual(new Set([false]));
  expect(new Set(await playerOn(id))).toEqual(new Set([true]));
  expect(await press(stopAddress(site, key, "player", id))).toBe(200);
  expect(new Set(await playerOn(id))).toEqual(new Set([false]));
  // Pressed twice, it says the same.
  expect(await press(stopAddress(site, key, "player", id))).toBe(200);
});

it("believes only an address Ruken made", async () => {
  const id = await person(),
    other = await person();
  const good = new URL(stopAddress(site, key, "maker", id));
  const changed = (name: string, value: string) => {
    const url = new URL(good);
    url.searchParams.set(name, value);
    return url.href;
  };
  for (const address of [
    changed("who", other),
    changed("list", "player"),
    changed("list", "all"),
    changed("ok", "nope"),
    changed("ok", ""),
    site + "/stop-emails",
    stopAddress(site, stopEmailsKey("another secret"), "maker", id),
  ])
    expect(await press(address), address).toBe(400);
  expect(await makerOn(id)).toContain(true);
  expect(await makerOn(other)).toContain(true);
});

it("answers for an account that is gone, and opening the address only leads to the choices", async () => {
  expect(await press(stopAddress(site, key, "maker", "nobody"))).toBe(200);
  const id = await person();
  const open = (list: "maker" | "player") => {
    try {
      return GET(event(stopAddress(site, key, list, id)));
    } catch (moved) {
      return (moved as { location: string }).location;
    }
  };
  expect([open("maker"), open("player")] as unknown[]).toEqual(["/studio/notices", "/settings/emails"]);
  expect(await makerOn(id)).toContain(true);
});
