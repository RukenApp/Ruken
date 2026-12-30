import * as sentry from "@sentry/sveltekit";
import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { GAMES, MEMBERS, seed, STORE_GAMES } from "../../../scripts/seed-preview.ts";
import { gamePage, gamesRepository, ownGameOr404 } from "../../../src/features/games/games.ts";
import {
  COVERED_SINCE,
  eventsMark,
  forgetEvents,
  FORGET_MS,
  makingSignals,
  reportedNumbers,
  REPORTS_A_MINUTE,
  SIGNALS_MAX,
  takeReport,
  type Report,
} from "../../../src/features/kit/kit.ts";
import type { PlayBasis } from "../../../src/features/play/play.ts";
import { consentValue, readConsent } from "../../../src/features/shell/consent.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { DELETE } from "../../../src/routes/api/me/events/+server.ts";
import { POST } from "../../../src/routes/api/play/report/+server.ts";
import { load } from "../../../src/routes/make/[game]/numbers/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { beginPlay, token } from "./begin-play.ts";

let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const inside = async (work: () => Promise<void>) => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

// The seed gives neither game a stat or an event, and the first one no plays.
const game = GAMES[3],
  other = GAMES[1],
  ours = { in: [game.id, other.id] };
const [one, two] = [MEMBERS[0].id, MEMBERS[1].id];
// New Year's Eve in Chicago, and already the new year in UTC.
const START = "2030-01-01T00:00:00Z",
  EVE = "2029-12-31",
  NEW_YEAR = "2030-01-01";
let clock: TestClock;
beforeEach(async () => {
  clock = new TestClock(START);
  await database.prisma.playerStat.deleteMany({ where: { signal: { gameId: ours } } });
  await database.prisma.playerEvent.deleteMany({ where: { signal: { gameId: ours } } });
  await database.prisma.gameSignal.deleteMany({ where: { gameId: ours } });
  await database.prisma.rateLimit.deleteMany({ where: { key: { startsWith: "api:events-forgotten:" } } });
  await database.prisma.playerAchievement.deleteMany({ where: { achievement: { gameId: game.id } } });
});

const own = ({ slug, makerUserId }: { slug: string; makerUserId: string }) =>
  ownGameOr404(gamesRepository(), slug, makerUserId);
const making = async (of: { slug: string; makerUserId: string } = game, open = true) =>
  makingSignals(await own(of), open);
const TIME = { kind: "stat", code: "best-time", name: "Best time", lowerIsBetter: true };
const SCORE = { kind: "stat", code: "best-score", name: "Best score" };
const DONE = { kind: "event", code: "level-3-done", name: "Level 3 done" };

const play = (userId: string, basis: PlayBasis = "member") =>
  beginPlay(database.prisma, { userId, gameId: game.id, pullId: game.pullId }, basis, new Date(clock.epochMs()));
/** What a page sends of it: a stat as its lowest and highest value, and an event as how many times. */
interface Said {
  stats?: Record<string, [number, number]>;
  events?: Record<string, number>;
}
const report = (session: string, { stats = {}, events = {} }: Said, said = token): Report => ({
  session,
  token: said,
  kind: "signals",
  stats: new Map(Object.entries(stats)),
  events: new Map(Object.entries(events)),
});
/** What a game says in a play, by someone who said yes to events. */
const say = (userId: string, session: string, said: Said) =>
  takeReport({ userId, events: true }, report(session, said), clock);
const time = (low: number, high = low): Said => ({ stats: { [TIME.code]: [low, high] } });
const score = (low: number, high = low): Said => ({ stats: { [SCORE.code]: [low, high] } });
const done: Said = { events: { [DONE.code]: 1 } };

const bests = async () =>
  (await database.prisma.playerStat.findMany({ where: { signal: { gameId: ours } }, include: { signal: true } })).map(
    ({ userId, best, at, signal }) => ({ userId, code: signal.code, best, at: at.toISOString() }),
  );
const events = async () =>
  (
    await database.prisma.playerEvent.findMany({
      where: { signal: { gameId: ours } },
      orderBy: [{ userId: "asc" }, { day: "asc" }],
    })
  ).map(({ userId, day, times }) => ({ userId, day: day.toISOString().slice(0, 10), times }));

let made = 0;
async function people(count: number) {
  const ids = Array.from({ length: count }, () => "signal-player-" + ++made);
  await database.prisma.user.createMany({ data: ids.map(id => ({ id, name: id, email: id + "@test.ruken.invalid" })) });
  return ids;
}

it("keeps each person's best value, whichever way is better, and when it was", () =>
  inside(async () => {
    const signals = await making();
    await signals.add(TIME);
    await signals.add(SCORE);
    const session = await play(one);
    for (const value of [50, 40, 45, 40]) {
      expect(await say(one, session, time(value))).toBe(204);
      expect(await say(one, session, score(value))).toBe(204);
      clock.advance(1000);
    }
    // Only the server knows which end of a range is better.
    await say(two, await play(two), { stats: { [TIME.code]: [39, 60], [SCORE.code]: [-9, -7] } });
    const sorted = (rows: Awaited<ReturnType<typeof bests>>) =>
      rows.sort((a, b) => (a.userId + a.code).localeCompare(b.userId + b.code));
    expect(sorted(await bests())).toEqual(
      sorted([
        { userId: one, code: SCORE.code, best: 50, at: "2030-01-01T00:00:00.000Z" },
        { userId: one, code: TIME.code, best: 40, at: "2030-01-01T00:00:01.000Z" },
        { userId: two, code: SCORE.code, best: -7, at: "2030-01-01T00:00:04.000Z" },
        { userId: two, code: TIME.code, best: 39, at: "2030-01-01T00:00:04.000Z" },
      ]),
    );
  }));

it("keeps the best of many values sent at once, and counts every event sent at once", () =>
  inside(async () => {
    const signals = await making();
    for (const signal of [TIME, SCORE, DONE]) await signals.add(signal);
    const sessions = [await play(one), await play(one)],
      values = [30, 12, 99, 45, 7, 81, 23, 64];
    await Promise.all(
      values.flatMap((value, i) => [time(value), score(value), done].map(said => say(one, sessions[i % 2]!, said))),
    );
    expect((await bests()).map(({ code, best }) => [code, best]).sort()).toEqual([
      [SCORE.code, 99],
      [TIME.code, 7],
    ]);
    expect(await events()).toEqual([{ userId: one, day: EVE, times: values.length }]);
  }));

it("counts an event by person and Chicago day", () =>
  inside(async () => {
    await (await making()).add(DONE);
    const session = await play(one);
    await say(one, session, { events: { [DONE.code]: 2 } });
    await say(one, session, done);
    await say(two, await play(two), done);
    clock.advance({ hours: 6 });
    await say(one, session, done);
    expect(await events()).toEqual([
      { userId: one, day: EVE, times: 3 },
      { userId: one, day: NEW_YEAR, times: 1 },
      { userId: two, day: EVE, times: 1 },
    ]);
  }));

it("counts an event no more than 10,000 times for a person's day, also when many reports come at once", () =>
  inside(async () => {
    await (await making()).add(DONE);
    const session = await play(one),
      many: Said = { events: { [DONE.code]: 1000 } };
    await Promise.all(Array.from({ length: 12 }, () => say(one, session, many)));
    expect(await events()).toEqual([{ userId: one, day: EVE, times: 10_000 }]);
    expect(await say(one, session, done)).toBe(204);
    clock.advance({ hours: 6 });
    await say(one, session, done);
    expect(await events()).toEqual([
      { userId: one, day: EVE, times: 10_000 },
      { userId: one, day: NEW_YEAR, times: 1 },
    ]);
  }));

it("keeps nothing its maker didn't list, stopped, or listed for another game or as the other kind", () =>
  inside(async () => {
    const signals = await making(),
      session = await play(one);
    const nothing = async (why: string) => {
      for (const said of [time(9), done]) expect(await say(one, session, said), why).toBe(204);
      expect(await bests(), why).toEqual([]);
      expect(await events(), why).toEqual([]);
    };
    await nothing("never listed");
    const theirs = await making(other);
    await theirs.add(TIME);
    await theirs.add(DONE);
    await nothing("another game's");
    await signals.add({ ...DONE, code: TIME.code });
    await signals.add({ ...SCORE, code: DONE.code });
    await nothing("the other kind");
    for (const signal of [TIME, DONE]) await signals.stop({ id: (await signals.add(signal)).id });
    await nothing("stopped");
  }));

/** A yes to both switches as Ruken saves it now, so it is one to events also once `COVERED_SINCE` is set. */
const YES = consentValue({ errors: true, analytics: true }, new Date());

/** What the address answers in a play that begins now, because it reads the real time. */
async function address(production: boolean) {
  clock = new TestClock(new Date().toISOString());
  const session = await play(one),
    url = new URL("https://app.test/api/play/report");
  return async (cookie: string | undefined, said: object) =>
    (
      await POST({
        url,
        locals: { viewer: { userId: one }, consent: readConsent(cookie), root: { auth: { production } } },
        request: new Request(url, {
          method: "POST",
          headers: { origin: url.origin, "content-type": "application/json" },
          body: JSON.stringify({ session, token, kind: "signals", stats: {}, events: {}, ...said }),
        }),
      } as never)
    ).status;
}

it("keeps an event only with the person's own yes, which the server reads from their cookie", () =>
  inside(async () => {
    const signals = await making();
    await signals.add(TIME);
    await signals.add(DONE);
    const post = await address(false);
    // No choice yet, V1's yes, a no, a yes to error reports alone, and a broken one.
    for (const cookie of [undefined, "v1.2026-12-01", "v2.2026-12-01.00", "v2.2026-12-01.10", "yes"])
      expect(await post(cookie, done), String(cookie)).toBe(204);
    expect(await post(undefined, { ...done, analytics: true })).toBe(400);
    expect(await events()).toEqual([]);
    // A best value is part of the person's account, so it needs no such yes.
    expect(await post(undefined, time(12))).toBe(204);
    expect(await bests()).toMatchObject([{ userId: one, best: 12 }]);
    expect(await post(YES, done)).toBe(204);
    expect(await events()).toMatchObject([{ userId: one, times: 1 }]);
  }));

it("deletes a person's events in every game on a no, and nothing else", () =>
  inside(async () => {
    const signals = await making(),
      { id: theirs } = await (await making(other)).add(DONE);
    await signals.add(SCORE);
    await signals.add(DONE);
    const session = await play(one);
    for (const said of [score(12), done]) await say(one, session, said);
    await say(two, await play(two), done);
    await database.prisma.playerEvent.create({ data: { signalId: theirs, userId: one, day: new Date(EVE), times: 4 } });
    const award = await database.prisma.gameAchievement.findFirstOrThrow({ where: { gameId: game.id } });
    await database.prisma.playerAchievement.create({ data: { achievementId: award.id, userId: one } });

    clock.advance(1000);
    // Pressed twice, and once more later.
    await Promise.all([forgetEvents(one, clock), forgetEvents(one, clock)]);
    await forgetEvents(one, clock);
    expect(await events()).toEqual([{ userId: two, day: EVE, times: 1 }]);
    expect(await bests()).toMatchObject([{ userId: one, best: 12 }]);
    expect(await database.prisma.playerAchievement.count({ where: { userId: one, achievementId: award.id } })).toBe(1);
  }));

it("keeps no event of a report that was on its way when the person said no", () =>
  inside(async () => {
    const signals = await making();
    await signals.add(SCORE);
    await signals.add(DONE);
    const session = await play(one),
      before = new TestClock(START),
      late = report(session, { ...score(5), ...done });
    await Promise.all([
      ...Array.from({ length: 6 }, () => say(one, session, done)),
      forgetEvents(one, clock),
      ...Array.from({ length: 6 }, () => say(one, session, done)),
    ]);
    expect(await events()).toEqual([]);
    // One that began before the no and is only now written, and one that comes a little after it. Its best value counts.
    clock.advance(FORGET_MS - 1);
    await forgetEvents(one, clock);
    for (const at of [before, clock]) expect(await takeReport({ userId: one, events: true }, late, at)).toBe(204);
    expect(await events()).toEqual([]);
    expect(await bests()).toMatchObject([{ userId: one, best: 5 }]);
    // Another person's are kept meanwhile, and this person's again after a new yes.
    await say(two, await play(two), done);
    clock.advance(FORGET_MS);
    await say(one, session, done);
    expect((await events()).map(({ userId }) => userId).sort()).toEqual([one, two].sort());
  }));

it("deletes up to the day of a no that comes late, so what a newer yes allowed stays, and takes one from the future as one from now", () =>
  inside(async () => {
    await (await making()).add(DONE);
    await say(one, await play(one), done);
    // They say no that evening, and the page can't reach the server. The next day they say yes, and play.
    clock.advance({ hours: 24 });
    const session = await play(one);
    await say(one, session, done);
    await forgetEvents(one, clock, 23 * 3_600_000);
    expect(await events()).toEqual([{ userId: one, day: NEW_YEAR, times: 1 }]);
    // Nothing is still on its way after so long, so the next one counts at once.
    await say(one, session, done);
    expect(await events()).toEqual([{ userId: one, day: NEW_YEAR, times: 2 }]);
    await forgetEvents(one, clock, -48 * 3_600_000);
    await say(one, session, done);
    expect(await events()).toEqual([]);
  }));

it("deletes at its address only for whoever is signed in and the page was opened for", () =>
  inside(async () => {
    const { id } = await (await making()).add(DONE),
      url = new URL("https://app.test/api/me/events");
    const ask = async (
      locals: object,
      whose: string | undefined = eventsMark(one),
      origin = url.origin,
      ago?: unknown,
    ) => {
      await database.prisma.playerEvent.deleteMany({ where: { signalId: id } });
      await database.prisma.playerEvent.create({ data: { signalId: id, userId: one, day: new Date(EVE), times: 1 } });
      const { status } = await DELETE({
        url,
        locals: { choiceOf: null, ...locals },
        request: new Request(url, { method: "DELETE", headers: { origin }, body: JSON.stringify({ whose, ago }) }),
      } as never);
      return [status, (await events()).length];
    };
    expect(await ask({ choiceOf: one }, eventsMark(one), "https://evil.test")).toEqual([403, 1]);
    expect(await ask({})).toEqual([401, 1]);
    expect(await ask({ choiceOf: two }, eventsMark(two))).toEqual([204, 1]);
    // Somebody else signed in since the page was opened, or it doesn't say whose.
    for (const whose of [eventsMark(two), one, ""])
      expect(await ask({ choiceOf: one }, whose), whose).toEqual([401, 1]);
    expect(await ask({ choiceOf: one })).toEqual([204, 0]);
    // The event is from a later day than a no of two days ago, or of any time before. What isn't a time counts as now.
    for (const [ago, left] of [
      [2 * 86_400_000, 1],
      [Number.MAX_SAFE_INTEGER, 1],
      [0, 0],
      [-86_400_000, 0],
      ["2", 0],
      [null, 0],
      [1.5, 0],
    ] as const)
      expect(await ask({ choiceOf: one }, eventsMark(one), url.origin, ago), String(ago)).toEqual([204, left]);
  }));

it("keeps nothing in production, and lets no maker add one, until Privacy covers it", () =>
  inside(async () => {
    const signals = await making();
    const { id } = await signals.add(TIME);
    await signals.add(DONE);
    const post = await address(true),
      open = COVERED_SINCE !== null;
    const award = { kind: "achievement", code: "first", stats: undefined, events: undefined };
    // An achievement answers like a code nobody listed, so the page shows no note.
    expect(await post(YES, award)).toBe(open ? 200 : 204);
    for (const said of [time(12), done]) expect(await post(YES, said)).toBe(204);
    expect(await bests()).toHaveLength(open ? 1 : 0);
    expect(await events()).toHaveLength(open ? 1 : 0);
    expect(
      await database.prisma.playerAchievement.count({ where: { userId: one, achievement: { gameId: game.id } } }),
    ).toBe(open ? 1 : 0);

    const closed = await making(game, false),
      notYet = { status: 409, message: "You can't add stats and events yet." };
    await expect(closed.add(SCORE)).rejects.toMatchObject(notYet);
    await closed.stop({ id });
    await expect(closed.add(TIME)).rejects.toMatchObject(notYet);
    expect((await closed.list()).map(({ code, stopped }) => [code, stopped])).toEqual([
      [TIME.code, true],
      [DONE.code, false],
    ]);
  }));

it("writes nothing for a test play, another person's play, a wrong token or a play that ended", () =>
  inside(async () => {
    const signals = await making();
    await signals.add(TIME);
    await signals.add(DONE);
    for (const basis of ["own_game", "staff", "playtest"] as const) {
      const session = await play(one, basis);
      for (const said of [time(9), done]) expect(await say(one, session, said), basis).toBe(204);
    }
    const session = await play(one);
    for (const said of [time(9), done]) {
      expect(await say(two, session, said)).toBe(404);
      expect(await takeReport({ userId: one, events: true }, report(session, said, "wrong"), clock)).toBe(404);
    }
    clock.advance({ hours: 25 });
    for (const said of [time(9), done]) expect(await say(one, session, said)).toBe(410);
    expect(await bests()).toEqual([]);
    expect(await events()).toEqual([]);
    // The same two are kept in a play that counts.
    const free = await play(one, "free_game");
    for (const said of [time(9), done]) expect(await say(one, free, said)).toBe(204);
    expect(await bests()).toHaveLength(1);
    expect(await events()).toHaveLength(1);
  }));

it("takes 60 reports of stats and events a minute from one play", () =>
  inside(async () => {
    const signals = await making(),
      session = await play(one);
    await signals.add(TIME);
    await signals.add(DONE);
    for (let i = 0; i < REPORTS_A_MINUTE.max; i++)
      expect(await say(one, session, { ...time(100 - i), ...done })).toBe(204);
    // One that is refused keeps nothing, so a page may send all of it again.
    expect(await say(one, session, { ...time(1), ...done })).toEqual({ limited: 60 });
    expect(await bests()).toMatchObject([{ best: 41 }]);
    expect(await events()).toMatchObject([{ times: 60 }]);
  }));

it("lets a maker list, stop and start again what their own game reports", () =>
  inside(async () => {
    const signals = await making();
    const best = await signals.add({ kind: "stat", name: "  Best   time ", lowerIsBetter: true });
    expect(best).toEqual({
      id: best.id,
      kind: "stat",
      code: "best-time",
      name: "Best time",
      lowerIsBetter: true,
      stopped: false,
    });
    // One of each kind may share a code, and two at once with one code make one.
    const both = await Promise.allSettled([1, 2].map(() => signals.add({ kind: "event", name: "Best time" })));
    expect(both.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    const used = { status: 409, message: "Your game already uses that code. Pick another name or code." };
    await expect(signals.add(TIME)).rejects.toMatchObject(used);

    expect(await signals.stop({ kind: "stat", code: "best-time" })).toEqual({ ...best, stopped: true });
    expect(await signals.stop({ id: best.id })).toEqual({ ...best, stopped: true });
    expect((await signals.list()).map(({ kind, stopped }) => [kind, stopped])).toEqual([
      ["stat", true],
      ["event", false],
    ]);
    // The other way round, its old numbers would be wrong.
    await expect(signals.add({ ...TIME, lowerIsBetter: false })).rejects.toMatchObject(used);
    expect(await signals.add({ ...TIME, name: "Fastest lap" })).toEqual({ ...best, name: "Fastest lap" });

    const theirs = await making(other);
    for (const which of [{ id: best.id }, { kind: "stat", code: "best-time" }] as const)
      await expect(theirs.stop(which)).rejects.toMatchObject({ status: 404 });
    expect(await theirs.list()).toEqual([]);
  }));

it("holds 20 stats and events a game, also when two come at once, and the stopped ones too", () =>
  inside(async () => {
    const signals = await making(),
      full = { status: 400, message: "A game can have 20 stats and events, with the ones you stopped." };
    const { id } = await signals.add(TIME);
    for (let n = 2; n < SIGNALS_MAX; n++) await signals.add({ ...(n % 2 ? SCORE : DONE), code: "number-" + n });
    const both = await Promise.allSettled([SCORE, DONE].map(signal => signals.add(signal)));
    expect(both.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(both.find(({ status }) => status === "rejected")).toMatchObject({ reason: full });
    await signals.stop({ id });
    await expect(signals.add({ ...DONE, code: "one-more" })).rejects.toMatchObject(full);
    // One that is there already needs no more room.
    expect(await signals.add(TIME)).toMatchObject({ id, stopped: false });
    expect(await signals.list()).toHaveLength(SIGNALS_MAX);
    expect(await (await making(other)).add(DONE)).toMatchObject({ code: DONE.code });
  }));

it("refuses a stat or an event Ruken didn't ask for", () =>
  inside(async () => {
    const signals = await making(),
      failed = "That didn't work. Try again.",
      name = "Give it a name of 1 to 40 letters.";
    for (const [input, message] of [
      [{ ...DONE, kind: "achievement" }, failed],
      [{ ...DONE, kind: undefined }, failed],
      [{ ...DONE, stopped: true }, failed],
      [{ ...DONE, lowerIsBetter: true }, failed],
      [{ ...TIME, lowerIsBetter: "yes" }, failed],
      [{ ...DONE, name: undefined }, name],
      [{ ...DONE, name: "a".repeat(41) }, name],
      [{ ...DONE, code: "Level 3" }, "A code has small letters, numbers and dashes, up to 40."],
      [
        { kind: "event", name: "カエル" },
        "This name has no letter from A to Z and no number to make a code from. Give it a code yourself, like frog-island.",
      ],
    ] as const)
      await expect(signals.add(input), JSON.stringify(input)).rejects.toMatchObject({ status: 400, message });
    expect(await signals.list()).toEqual([]);
  }));

it("says fewer than 10 for 9 people and a number for 10, and never a group's own values", () =>
  inside(async () => {
    const signals = await making(),
      owner = await own(game),
      db = database.prisma;
    const { id: stat } = await signals.add(TIME),
      { id: event } = await signals.add(DONE);
    await signals.add(SCORE);
    const ids = await people(11),
      at = new Date(START);
    const add = async (userId: string, i: number) => {
      await db.playerStat.create({ data: { signalId: stat, userId, best: 10 * (i + 1), at } });
      // Two days each, so ten people are not ten rows.
      await db.playerEvent.createMany({
        data: [EVE, "2029-12-30"].map(day => ({ signalId: event, userId, day: new Date(day), times: 2 })),
      });
    };
    const few = "Fewer than 10";
    const none = {
      id: expect.any(String),
      code: SCORE.code,
      name: SCORE.name,
      lowerIsBetter: false,
      stopped: false,
      people: few,
      middle: null,
    };
    const shown = async () => {
      const { stats, events } = await reportedNumbers(owner, "7d", clock);
      return { stats, events };
    };
    const totals = (people: number | string, middle: number | null, times: number | null) => ({
      stats: [
        { id: stat, code: TIME.code, name: TIME.name, lowerIsBetter: true, stopped: false, people, middle },
        none,
      ],
      events: [{ id: event, code: DONE.code, name: DONE.name, stopped: false, people, times }],
    });
    // Nobody at all reads the same.
    expect(await shown()).toEqual(totals(few, null, null));
    for (const [i, id] of ids.slice(0, 9).entries()) await add(id, i);
    expect(await shown()).toEqual(totals(few, null, null));
    await add(ids[9]!, 9);
    expect(await shown()).toEqual(totals(10, 50, 40));
    await add(ids[10]!, 10);
    expect(await shown()).toEqual(totals(10, 60, 40));
    // Stopping one keeps what it counted.
    await signals.stop({ id: event });
    expect((await shown()).events).toMatchObject([{ stopped: true, people: 10, times: 40 }]);
  }));

it("counts the events of the period, today included, and the best values of all time", () =>
  inside(async () => {
    const signals = await making(),
      owner = await own(game),
      db = database.prisma;
    const { id: stat } = await signals.add(TIME),
      { id: event } = await signals.add(DONE),
      ids = await people(10);
    await db.playerStat.createMany({
      data: ids.map(userId => ({ signalId: stat, userId, best: 5, at: new Date("2028-01-01") })),
    });
    // The first and the last day of a week that ends on New Year's Eve, and the day before it.
    for (const [day, times] of [
      ["2029-12-31", 1],
      ["2029-12-25", 2],
      ["2029-12-24", 4],
      ["2028-06-01", 8],
    ] as const)
      await db.playerEvent.createMany({
        data: ids.map(userId => ({ signalId: event, userId, day: new Date(day), times })),
      });
    for (const [period, times] of [
      ["7d", 30],
      ["28d", 70],
      ["12m", 70],
      ["all", 150],
    ] as const) {
      const numbers = await reportedNumbers(owner, period, clock);
      expect(numbers.events, period).toMatchObject([{ people: 10, times }]);
      expect(numbers.stats, period).toMatchObject([{ people: 10, middle: 5 }]);
    }
  }));

it(
  "names the achievement most players earned and the rarest once ten people have it, with the game page's percent from the 50th player on",
  () =>
    inside(async () => {
      const owner = await own(game),
        db = database.prisma,
        at = new Date(START);
      const awards = await db.gameAchievement.findMany({ where: { gameId: game.id }, orderBy: { position: "asc" } });
      const [first, five, ten] = awards.map(({ id }) => id) as [string, string, string];
      const earn = (achievementId: string, ids: string[]) =>
        db.playerAchievement.createMany({ data: ids.map(userId => ({ achievementId, userId, earnedAt: at })) });
      const award = async () => {
        const { most, rarest } = await reportedNumbers(owner, "7d", clock);
        return { most, rarest };
      };
      // Earlier tests left plays of this game, and nobody can delete a play.
      const before = await db.playSession.findMany({
        where: { gameId: game.id, basis: { in: ["member", "free_game"] } },
        distinct: ["userId"],
      });
      const players = await people(100 - before.length);
      for (const id of players.slice(0, 40)) await play(id);
      // Until somebody earns one, neither is named.
      expect(await award()).toEqual({ most: null, rarest: null });
      await earn(ten, players.slice(0, 9));
      expect(await award()).toEqual({ most: "Fewer than 10", rarest: "Fewer than 10" });
      await earn(five, players.slice(0, 30));
      await earn(first, players.slice(0, 20));
      // Too few players for a percent, as on the game's page.
      expect(await award()).toEqual({ most: { name: "A handful", percent: null }, rarest: "Fewer than 10" });
      for (const id of players.slice(40)) await play(id);
      expect(await award()).toEqual({ most: { name: "A handful", percent: 30 }, rarest: "Fewer than 10" });
      const page = await gamePage(game.slug, null);
      if (page.state !== "ready") throw new Error("Missing game");
      expect(page.achievements.find(({ title }) => title === "Constellation")?.percent).toBe("few");
      await earn(ten, players.slice(9, 10));
      expect(await award()).toEqual({
        most: { name: "A handful", percent: 30 },
        rarest: { name: "Constellation", percent: 10 },
      });
      await db.gameAchievement.updateMany({ where: { id: { in: [five, ten] } }, data: { retired: true } });
      try {
        expect(await award()).toEqual({ most: { name: "First light", percent: 20 }, rarest: null });
      } finally {
        await db.gameAchievement.updateMany({ where: { id: { in: [five, ten] } }, data: { retired: false } });
      }
    }),
  30_000,
);

it("gives Numbers what the game reported for the period it shows, and in production nothing until Privacy covers it", () =>
  inside(async () => {
    const { id } = await (await making()).add(DONE),
      today = Date.now(),
      ids = await people(10);
    for (const [days, times] of [
      [0, 1],
      [20, 2],
    ] as const)
      await database.prisma.playerEvent.createMany({
        data: ids.map(userId => ({ signalId: id, userId, day: new Date(today - days * 86_400_000), times })),
      });
    const page = async (production: boolean, period = "") => {
      const url = new URL("https://app.test/make/" + game.slug + "/numbers" + period);
      return (await load({
        url,
        request: new Request(url),
        params: { game: game.slug },
        setHeaders() {},
        locals: { viewer: { userId: game.makerUserId }, root: { auth: { production } } },
      } as never)) as { figures: { period: string }; reported: { events: unknown[] } | null };
    };
    for (const [asked, period, times] of [
      ["", "7d", 10],
      ["?period=28d", "28d", 30],
      ["?period=never", "7d", 10],
    ] as const) {
      const { figures, reported } = await page(false, asked);
      expect(figures.period).toBe(period);
      expect(reported?.events).toMatchObject([{ name: DONE.name, people: 10, times }]);
    }
    expect((await page(true)).reported === null).toBe(COVERED_SINCE === null);
    // The other numbers still show when these can't be read, and Ruken hears of it.
    const heard = spyOn(sentry, "captureException").mockImplementation(() => "");
    await database.prisma.$executeRawUnsafe('ALTER TABLE "GameSignal" RENAME TO "Away"');
    try {
      expect(await page(false)).toMatchObject({ figures: { period: "7d" }, reported: "failed" });
      expect(heard).toHaveBeenCalledTimes(1);
    } finally {
      await database.prisma.$executeRawUnsafe('ALTER TABLE "Away" RENAME TO "GameSignal"');
      heard.mockRestore();
    }
  }));

it("shows the seed's twelve people to the nearest 10", () =>
  inside(async () => {
    const numbers = await reportedNumbers(await own(STORE_GAMES[0]!), "all", clock);
    expect(numbers.stats).toMatchObject([{ name: "Best time", people: 10, middle: 55 }]);
    expect(numbers.events).toMatchObject([{ name: "Level 3 done", people: 10, times: 20 }]);
  }));
