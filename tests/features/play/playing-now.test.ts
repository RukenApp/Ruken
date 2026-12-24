import { expect, it } from "bun:test";
import { createPulse, pulseShows } from "../../../src/features/play/playing-now.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/make/[game]/playing-now/+server.ts";
import { TestClock } from "../../support/test-clock.ts";

/** A server whose games are played by this many people, null for one with too few. It keeps what it was asked to count. */
function server(people: Record<string, number | null>, clock = new TestClock("2030-01-01T12:03:20Z")) {
  const asked: { ids: string[]; from: string; to: string; least: number }[] = [], said: string[] = [];
  let broken = false;
  const pulse = createPulse({ clock, log: line => { said.push(line); }, count: (async (ids: readonly string[], { from, to }: { from: Date; to: Date }, least: number) => {
    asked.push({ ids: [...ids], from: from.toISOString(), to: to.toISOString(), least });
    if (broken) throw new Error("the database is away");
    return ids.flatMap(gameId => gameId in people ? [{ gameId, people: people[gameId]! }] : []);
  }) as never });
  return { clock, asked, said, ...pulse, breaks(now: boolean) { broken = now; } };
}

it("rounds down to ten, and to a hundred from 1,000", () => {
  expect([10, 19, 20, 312, 999, 1000, 1099, 1100, 12_345].map(pulseShows)).toEqual([10, 10, 20, 310, 990, 1000, 1000, 1100, 12_300]);
});

it("counts the three minutes that end 10 seconds before the last five-minute mark, whatever the second it is asked", async () => {
  for (const at of ["2030-01-01T12:00:00Z", "2030-01-01T12:03:20.500Z", "2030-01-01T12:04:59.999Z"]) {
    const { playingNow, asked } = server({ orbit: 312 }, new TestClock(at));
    expect(await playingNow(["orbit"])).toEqual(new Map([["orbit", 310]]));
    expect(asked).toEqual([{ ids: ["orbit"], from: "2030-01-01T11:56:50.000Z", to: "2030-01-01T11:59:50.000Z", least: 10 }]);
  }
});

it("asks the database once for a page's games, and not again before the next mark but for games it hasn't met", async () => {
  const people: Record<string, number | null> = { orbit: 312, moss: 40, tide: null };
  const { playingNow, asked, clock } = server(people), first = new Map([["orbit", 310], ["moss", 40]]);
  expect(await playingNow([])).toEqual(new Map());
  expect(asked).toEqual([]);
  // A feed goes round and names a game again. One with too few and one that is off look the same.
  expect(await playingNow(["orbit", "moss", "tide", "off", "orbit"])).toEqual(first);
  expect(asked.map(({ ids }) => ids)).toEqual([["orbit", "moss", "tide", "off"]]);

  Object.assign(people, { orbit: 900, moss: null, bloom: 20 });
  for (let page = 0; page < 100; page++) expect(await playingNow(["orbit", "moss", "tide", "off"])).toEqual(first);
  expect(asked).toHaveLength(1);
  expect(await playingNow(["bloom", "orbit"])).toEqual(new Map([["bloom", 20], ["orbit", 310]]));
  expect(asked.map(({ ids }) => ids)[1]).toEqual(["bloom"]);

  clock.set("2030-01-01T12:05:00Z");
  expect(await playingNow(["orbit", "moss"])).toEqual(new Map([["orbit", 900]]));
  expect([asked.length, asked[2]!.to]).toEqual([3, "2030-01-01T12:04:50.000Z"]);
});

it("keeps an answer that comes after the next mark out of that mark's numbers", async () => {
  const clock = new TestClock("2030-01-01T12:04:59Z"), waiting: (() => void)[] = [];
  let people = 20;
  const { playingNow } = createPulse({ clock, count: (async () => {
    const now = people;
    if (waiting.length === 0) await new Promise<void>(go => { waiting.push(go); });
    return [{ gameId: "orbit", people: now }];
  }) as never });
  const early = playingNow(["orbit"]);
  clock.set("2030-01-01T12:05:01Z");
  people = 50;
  expect(await playingNow(["orbit"])).toEqual(new Map([["orbit", 50]]));
  waiting[0]!();
  expect(await early).toEqual(new Map([["orbit", 20]]));
  expect(await playingNow(["orbit"])).toEqual(new Map([["orbit", 50]]));
});

it("shows no number when the count fails, says so without a name, and asks again for the next page", async () => {
  const { playingNow, breaks, said, asked } = server({ orbit: 312 });
  breaks(true);
  expect(await playingNow(["orbit"])).toEqual(new Map());
  expect(said).toEqual(["play: the count of who plays now failed; no number shows."]);
  breaks(false);
  expect(await playingNow(["orbit"])).toEqual(new Map([["orbit", 310]]));
  expect(asked).toHaveLength(2);
});

it("tells the maker whether it is off, has too few, or the number others see", async () => {
  const { makersPulse } = server({ orbit: 312, tide: null });
  expect([await makersPulse("orbit"), await makersPulse("tide"), await makersPulse("off")]).toEqual([310, "few", "off"]);
});

it("PUT playing-now looks at Origin, then at who asks, then for their own game, before anything they sent", async () => {
  const url = new URL("https://ruken.test/api/make/test/playing-now");
  const call = (origin: string | null, signedIn = true) => (PUT as (event: never) => Promise<Response>)({
    url, params: { game: "test" }, locals: { viewer: signedIn ? { userId: "me" } : null },
    request: new Request(url, { method: "PUT", headers: origin ? { origin } : {}, body: "{}" }),
  } as never);
  for (const [origin, signedIn, status] of [[null, true, 403], ["https://other.test", true, 403], [url.origin, false, 401]] as const) {
    const answer = await call(origin, signedIn);
    expect([answer.status, answer.headers.get("cache-control")]).toEqual([status, "no-store"]);
  }
  const handle = databasePerRequest(() => ({ game: { findFirst({ where }: { where: object }) {
    expect(where).toMatchObject({ slug: "test", makerUserId: "me" });
    return null;
  } } }) as never, () => {});
  const answer = await handle({ event: {} as never, resolve: async () => call(url.origin) });
  expect([answer.status, await answer.json()]).toEqual([404, { problem: "We can't find that game." }]);
});
