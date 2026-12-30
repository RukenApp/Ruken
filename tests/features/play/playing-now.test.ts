import { expect, it } from "bun:test";
import {
  createPulse,
  PULSE_SINCE,
  pressedPulse,
  pulseCard,
  pulseOpen,
  pulseShows,
} from "../../../src/features/play/playing-now.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/make/[game]/playing-now/+server.ts";
import { TestClock } from "../../support/test-clock.ts";

const runInBackground = (task: () => Promise<void>) => {
  void task();
};
const preview = { auth: { production: false }, runInBackground },
  production = { auth: { production: true }, runInBackground };
const on = (...ids: string[]) => ids.map(id => ({ id, on: true }));
/** Lets a count that has been started come in. */
const settle = () =>
  new Promise(done => {
    setTimeout(done, 0);
  });

/** A server whose games are played by this many people. It keeps the times it was asked to count. */
function server(
  people: Record<string, number>,
  clock = new TestClock("2030-01-01T12:03:20Z"),
  since: string | null = null,
) {
  const asked: { from: string; to: string; least: number }[] = [],
    said: string[] = [];
  let broken = false;
  const pulse = createPulse({
    clock,
    since,
    log: line => {
      said.push(line);
    },
    count: async ({ from, to }, least) => {
      asked.push({ from: from.toISOString(), to: to.toISOString(), least });
      if (broken) throw new Error("the database is away");
      return Object.entries(people).map(([gameId, people]) => ({ gameId, people }));
    },
  });
  return {
    clock,
    asked,
    said,
    ...pulse,
    breaks(now: boolean) {
      broken = now;
    },
  };
}

it("rounds down to ten, and to a hundred from 1,000", () => {
  expect([10, 19, 20, 312, 999, 1000, 1099, 1100, 12_345].map(pulseShows)).toEqual([
    10, 10, 20, 310, 990, 1000, 1000, 1100, 12_300,
  ]);
});

it("is shut in production until the owner's day, and then nothing is counted and no page gets a number", async () => {
  const last = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    pulseOpen(production, null, first),
    pulseOpen(production, since, last),
    pulseOpen(production, since, first),
    pulseOpen(preview, null, last),
  ]).toEqual([false, false, true, true]);
  if (PULSE_SINCE !== null) expect(new Date(PULSE_SINCE).toISOString().slice(0, 10)).toBe(PULSE_SINCE);
  for (const [clock, day] of [
    [first, null],
    [last, since],
  ] as const) {
    const { playingNow, makersPulse, asked } = server({ orbit: 312 }, clock, day),
      take = playingNow(production);
    await settle();
    expect([
      take(on("orbit")).size,
      playingNow(production)(on("orbit")).size,
      await makersPulse(production, { id: "orbit", on: true }),
      asked.length,
    ]).toEqual([0, 0, "off", 0]);
  }
  const { playingNow } = server({ orbit: 312 }, first, since),
    take = playingNow(production);
  await settle();
  expect(take(on("orbit"))).toEqual(new Map([["orbit", 310]]));
});

it("counts the three minutes that end 10 seconds before the last five-minute mark, whatever the second it is asked", async () => {
  for (const at of ["2030-01-01T12:00:00Z", "2030-01-01T12:03:20.500Z", "2030-01-01T12:04:59.999Z"]) {
    const { makersPulse, asked } = server({ orbit: 312 }, new TestClock(at));
    expect(await makersPulse(preview, { id: "orbit", on: true })).toBe(310);
    expect(asked).toEqual([{ from: "2030-01-01T11:56:50.000Z", to: "2030-01-01T11:59:50.000Z", least: 10 }]);
  }
});

it("counts every game once for each mark, however many pages ask and whatever is on them", async () => {
  const people: Record<string, number> = { orbit: 312, moss: 40 },
    { playingNow, makersPulse, asked, clock } = server(people);
  const take = playingNow(preview);
  await settle();
  // A feed goes round and names a game again. One that is off and one with too few look the same.
  expect(take([...on("orbit", "tide", "orbit"), { id: "moss", on: false }])).toEqual(new Map([["orbit", 310]]));
  people.orbit = 900;
  for (let page = 0; page < 100; page++)
    expect(playingNow(preview)(on("orbit", "moss"))).toEqual(
      new Map([
        ["orbit", 310],
        ["moss", 40],
      ]),
    );
  expect(await makersPulse(preview, { id: "orbit", on: true })).toBe(310);
  expect(asked).toHaveLength(1);

  clock.set("2030-01-01T12:05:00Z");
  const next = playingNow(preview);
  await settle();
  expect(next(on("orbit"))).toEqual(new Map([["orbit", 900]]));
  expect([asked.length, asked[1]!.to]).toEqual([2, "2030-01-01T12:04:50.000Z"]);
});

it("never keeps the maker's switch: off is off on the very next page, and on is on", async () => {
  const { playingNow, makersPulse, asked } = server({ orbit: 312 }),
    page = (isOn: boolean) => playingNow(preview)([{ id: "orbit", on: isOn }]);
  page(false);
  await settle();
  expect([true, false, true, false].map(isOn => page(isOn).get("orbit") ?? null)).toEqual([310, null, 310, null]);
  expect(await makersPulse(preview, { id: "orbit", on: false })).toBe("off");
  expect(asked).toHaveLength(1);
});

it("never makes a page wait: one that is ready first goes without, and the next has it", async () => {
  const clock = new TestClock("2030-01-01T12:01:00Z"),
    lands: (() => void)[] = [];
  const { playingNow } = createPulse({
    clock,
    count: () =>
      new Promise(done => {
        lands.push(() => {
          done([{ gameId: "orbit", people: 20 + lands.length }]);
        });
      }),
  });
  // Every page here is answered in the same turn, while the count is still out.
  for (let page = 0; page < 20; page++) expect(playingNow(preview)(on("orbit")).size).toBe(0);
  expect(lands).toHaveLength(1);
  lands[0]!();
  await settle();
  expect(playingNow(preview)(on("orbit"))).toEqual(new Map([["orbit", 20]]));

  // A count can be cut off and never come in. Another page starts one after five seconds.
  clock.set("2030-01-01T12:05:00Z");
  playingNow(preview);
  clock.set("2030-01-01T12:05:04.999Z");
  playingNow(preview);
  expect(lands).toHaveLength(2);
  clock.set("2030-01-01T12:05:05Z");
  playingNow(preview);
  expect(lands).toHaveLength(3);
  // The last mark's count comes in after this mark, and changes nothing here.
  clock.set("2030-01-01T12:10:00Z");
  playingNow(preview);
  lands[1]!();
  await settle();
  expect(playingNow(preview)(on("orbit")).size).toBe(0);
  lands[3]!();
  await settle();
  expect(playingNow(preview)(on("orbit"))).toEqual(new Map([["orbit", 20]]));
});

it("keeps a newer mark's numbers when a request that is still before the mark asks", async () => {
  const before = new TestClock("2030-01-01T12:04:59.999Z"),
    after = new TestClock("2030-01-01T12:05:00Z"),
    asked: string[] = [];
  let clock = after;
  const { playingNow, makersPulse } = createPulse({
    clock: { now: () => clock.now(), epochMs: () => clock.epochMs() },
    count: async ({ to }) => {
      asked.push(to.toISOString());
      return [{ gameId: "orbit", people: 40 }];
    },
  });
  playingNow(preview);
  await settle();
  for (clock of [before, after]) {
    expect(playingNow(preview)(on("orbit"))).toEqual(new Map([["orbit", 40]]));
    expect(await makersPulse(preview, { id: "orbit", on: true })).toBe(40);
  }
  expect(asked).toEqual(["2030-01-01T12:04:50.000Z"]);
});

it("shows no number when the count fails, says so without a name, and tries again after five seconds", async () => {
  const { playingNow, makersPulse, breaks, said, asked, clock } = server({ orbit: 312 }),
    line = "play: the count of who plays now failed; no number shows.";
  breaks(true);
  for (let page = 0; page < 5; page++) {
    const take = playingNow(preview);
    await settle();
    expect(take(on("orbit")).size).toBe(0);
  }
  expect([said, asked.length]).toEqual([[line], 1]);
  expect(await makersPulse(preview, { id: "orbit", on: true })).toBeNull();
  breaks(false);
  clock.advance(5000);
  playingNow(preview);
  await settle();
  expect(playingNow(preview)(on("orbit"))).toEqual(new Map([["orbit", 310]]));
});

it("tells the maker whether it is off, has too few, or the number others see", async () => {
  const { makersPulse } = server({ orbit: 312 }),
    ask = (id: string, isOn = true) => makersPulse(preview, { id, on: isOn });
  expect([await ask("orbit"), await ask("tide"), await ask("orbit", false)]).toEqual([310, "few", "off"]);
});

it("has no card for the maker while it is shut, and doesn't look for their switch", async () => {
  if (PULSE_SINCE !== null) return;
  // Outside a request the database can't be reached, so looking would fail.
  expect(await pulseCard(production, "orbit")).toBeUndefined();
  await expect(pulseCard(preview, "orbit")).rejects.toThrow();
});

it("answers a press after a second when the count is slow, and at once when it isn't", async () => {
  const rings: { run: () => void; ms: number }[] = [];
  let cleared = 0;
  const timers = {
    setTimeout: (run: () => void, ms: number) => rings.push({ run, ms }),
    clearTimeout: () => {
      cleared++;
    },
  };
  for (const said of [310, "few", "off", null] as const)
    expect(await pressedPulse(Promise.resolve(said), timers)).toBe(said);
  const slow = pressedPulse(new Promise(() => {}), timers);
  expect([rings.length, rings[4]!.ms, cleared]).toEqual([5, 1000, 4]);
  rings[4]!.run();
  expect(await slow).toBeNull();
  expect(cleared).toBe(5);
});

it("counts anew when told to forget, which only a journey does", async () => {
  const people: Record<string, number> = { orbit: 312 },
    { makersPulse, forget, asked } = server(people),
    ask = () => makersPulse(preview, { id: "orbit", on: true });
  expect(await ask()).toBe(310);
  people.orbit = 40;
  expect(await ask()).toBe(310);
  forget();
  expect([await ask(), asked.length]).toEqual([40, 2]);
});

it("PUT playing-now looks at Origin, then at the gate, then at who asks, then for their own game, before anything they sent", async () => {
  const url = new URL("https://ruken.test/api/make/test/playing-now");
  const call = (origin: string | null, signedIn = true, root = preview) =>
    (PUT as (event: never) => Promise<Response>)({
      url,
      params: { game: "test" },
      locals: { viewer: signedIn ? { userId: "me" } : null, root },
      request: new Request(url, { method: "PUT", headers: origin ? { origin } : {}, body: "{}" }),
    } as never);
  // Outside a request the database can't be reached, so these ask it nothing.
  for (const [origin, signedIn, root, status] of [
    [null, true, preview, 403],
    ["https://other.test", true, preview, 403],
    [url.origin, false, preview, 401],
    ...(PULSE_SINCE === null
      ? ([
          [url.origin, true, production, 404],
          [url.origin, false, production, 404],
        ] as const)
      : []),
  ] as const) {
    const answer = await call(origin, signedIn, root);
    expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([status, "no-store", ""]);
  }
  const handle = databasePerRequest(
    () =>
      ({
        game: {
          findFirst({ where }: { where: object }) {
            expect(where).toMatchObject({ slug: "test", makerUserId: "me" });
            return null;
          },
        },
      }) as never,
    () => {},
  );
  const answer = await handle({ event: {} as never, resolve: async () => call(url.origin) });
  expect([answer.status, await answer.json()]).toEqual([404, { problem: "We can't find that game." }]);
});
