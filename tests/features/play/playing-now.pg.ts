import { afterAll, beforeAll, expect, it } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { createPulse, pulseCard, setPlayingNow, type PulseGame } from "../../../src/features/play/playing-now.ts";
import type { PlayBasis } from "../../../src/features/play/play.ts";
import {
  createSharedClient,
  databasePerRequest,
  poolOptions,
  prisma,
  type PrismaClient,
} from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/make/[game]/playing-now/+server.ts";
import { asRequest } from "../../support/books.ts";
import { PrismaClient as Client } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const inside = <T>(work: () => Promise<T>, client = db) => asRequest(client, work);

const root = {
  auth: { production: false },
  runInBackground: (task: () => Promise<void>) => {
    void task();
  },
};
let made = 0;
async function newGame() {
  const makerUserId = await createUser(db),
    code = String.fromCharCode(97 + made / 26, 97 + (made % 26)),
    slug = "pulse-" + code;
  made++;
  const { id } = await db.game.create({
    data: { publicId: "pulsegam" + code, slug, makerUserId, name: "Pulse " + code },
  });
  return { id, slug, makerUserId };
}
async function people(count: number) {
  const ids = Array.from({ length: count }, () => crypto.randomUUID());
  await db.user.createMany({ data: ids.map(id => ({ id, name: "Player", email: id + "@test.ruken.invalid" })) });
  return ids;
}
const beat = (sessionId: string, at: string, attentive = true) =>
  db.playBeat.create({ data: { sessionId, receivedAt: new Date(`2030-01-01T${at}Z`), attentive } });
/** One play with its beats, each on 1 January 2030. Its files and its pass aren't looked at here, so the database doesn't ask for them. */
async function play(
  gameId: string,
  userId: string | null,
  beats: string[],
  { basis = "member" as PlayBasis, attentive = true, began = "2030-01-01T11:50:00Z" } = {},
) {
  const id = crypto.randomUUID();
  await db.$transaction([
    db.$executeRaw`SET LOCAL session_replication_role = replica`,
    db.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      VALUES (${id}, ${gameId}, 'pull', 'pass', ${userId}, ${basis}::"PlayBasis", repeat('a', 64), ${new Date(began)})`,
  ]);
  for (const at of beats) await beat(id, at, attentive);
  return id;
}
const playing = async (gameId: string, count: number) => {
  for (const id of await people(count)) await play(gameId, id, ["11:59:00"]);
};
const server = (at = "12:03:20") => createPulse({ clock: new TestClock(`2030-01-01T${at}Z`) });
/** What a new server says at a time, to the maker and to everyone, of a game that is on. */
const ask = (id: string, at?: string) =>
  inside(async () => {
    const pulse = server(at),
      games = [{ id, on: true }],
      maker = await pulse.makersPulse(root, games[0]!);
    return [pulse.playingNow(root)(games).get(id) ?? null, maker] as const;
  });

it("shows nothing at 9 people, 10 at 10 and at 19, and 20 at 20", async () => {
  const { id } = await newGame();
  expect(await ask(id)).toEqual([null, "few"]);
  for (const [more, shows] of [
    [9, [null, "few"]],
    [1, [10, 10]],
    [9, [10, 10]],
    [1, [20, 20]],
  ] as const) {
    await playing(id, more);
    expect(await ask(id)).toEqual(shows);
  }
});

it("counts a person once, and only someone who is there and plays as a member or for free", async () => {
  const { id, makerUserId } = await newGame(),
    [tabs, free, long, ...others] = await people(16);
  await playing(id, 6);
  // Someone with two pages open, a free play, and a page that has been open for nearly a day: nine with the six above.
  for (const attentive of [true, true, false]) await play(id, tabs!, ["11:58:00"], { attentive });
  await play(id, free!, ["11:58:30"], { basis: "free_game" });
  await play(id, long!, ["11:59:50"], { began: "2029-12-31T12:10:00Z" });
  // None of these is one more.
  await play(id, makerUserId, ["11:59:00"], { basis: "own_game" });
  await play(id, others[0]!, ["11:59:00"], { basis: "staff" });
  await play(id, others[1]!, ["11:59:00"], { basis: "playtest" });
  await play(id, others[2]!, ["11:58:00", "11:59:00"], { attentive: false });
  await play(id, others[3]!, ["11:56:50"]);
  await play(id, others[4]!, ["11:59:51"]);
  await play(id, others[5]!, []);
  await play(id, null, ["11:59:00"], { basis: "free_game" });
  await play((await newGame()).id, others[6]!, ["11:59:00"]);
  expect(await ask(id)).toEqual([null, "few"]);
  // Someone who was there and then looked away is.
  const back = await play(id, others[7]!, ["11:57:00"]);
  await beat(back, "11:59:00", false);
  expect(await ask(id)).toEqual([10, 10]);
  // A beat that was slow to be written has a later number than the ones it came before, and hides none of them.
  await play(id, others[8]!, ["11:56:00"]);
  expect(await ask(id)).toEqual([10, 10]);
});

it("doesn't count the testers of a free game that isn't out yet", async () => {
  const { id } = await newGame(),
    out = (releasedAt: string | null) => db.game.update({ where: { id }, data: { freeToPlay: true, releasedAt } });
  const free = async (count: number, began: string) => {
    for (const person of await people(count)) await play(id, person, ["11:59:00"], { basis: "free_game", began });
  };
  await free(12, "2030-01-01T11:50:00Z");
  await out("2030-02-01T00:00:00Z");
  expect(await ask(id)).toEqual([null, "few"]);
  // It comes out while they play, and nine others begin. They are too few until there is a tenth.
  await out("2030-01-01T11:58:00Z");
  await free(9, "2030-01-01T11:58:00Z");
  expect(await ask(id)).toEqual([null, "few"]);
  await free(1, "2030-01-01T11:58:30Z");
  expect(await ask(id)).toEqual([10, 10]);
  // A game with no date was out as soon as it was live, so all 22 count.
  await out(null);
  expect(await ask(id)).toEqual([20, 20]);
});

it("counts on a connection of its own, and goes on when the page answers and closes its own first", async () => {
  const { id } = await newGame();
  await playing(id, 12);
  // What each connection was asked, and a database too slow to answer about beats before the page is gone.
  const asked: string[][] = [],
    isCount = (sql: string) => sql.includes('"PlayBeat"');
  let answers!: () => void;
  const slow = new Promise<void>(done => {
    answers = done;
  });
  const client = createSharedClient(async () => {
    const connection = await new PrismaPg(poolOptions(database.url)).connect(),
      queryRaw = connection.queryRaw.bind(connection),
      mine: string[] = [];
    asked.push(mine);
    connection.queryRaw = async query => {
      mine.push(query.sql);
      const found = await queryRaw(query);
      if (isCount(query.sql)) await slow;
      return found;
    };
    return connection;
  }, Client as never);
  // As hooks.server.ts puts them together: what runs in the background has a connection apart from the page's.
  const closes: Promise<unknown>[] = [],
    background: Promise<unknown>[] = [];
  const handle = databasePerRequest(
    () => client,
    work => {
      closes.push(work);
    },
  );
  const scope = (work: () => Promise<void>) =>
    handle({
      event: {} as never,
      resolve: async () => {
        await work();
        return new Response();
      },
    });
  const pulse = server(),
    here = {
      ...root,
      runInBackground: (task: () => Promise<void>) => {
        background.push(Promise.resolve(scope(task)));
      },
    };
  const page = async () => {
    let numbers = new Map<string, number>();
    await scope(async () => {
      const take = pulse.playingNow(here),
        games = await prisma().game.findMany({ where: { id }, select: { id: true } });
      numbers = take(games.map(({ id }) => ({ id, on: true })));
    });
    return numbers;
  };
  expect(await page()).toEqual(new Map());
  // The page has answered and its connection is closed, and the count's first query hasn't come back.
  expect(closes).toHaveLength(1);
  await closes[0];
  answers();
  await Promise.all(background);
  expect(await page()).toEqual(new Map([[id, 10]]));
  await Promise.all(closes);
  // Two pages with one read each, and the count's two queries on a connection no page used.
  expect(asked.map(mine => [mine.length, mine.filter(isCount).length]).sort()).toEqual([
    [1, 0],
    [1, 0],
    [2, 2],
  ]);
});

it("gives one answer from every server until the next mark, whoever comes or goes meanwhile", async () => {
  const { id } = await newGame();
  await playing(id, 19);
  expect(await ask(id, "12:00:00")).toEqual([10, 10]);
  // More people come after the last beat that counts, in the ten seconds before the mark and after it. Beats go in as time goes on.
  const later: string[] = [];
  for (const person of await people(15)) later.push(await play(id, person, []));
  for (const at of ["11:59:55", "12:00:25", "12:04:40"]) for (const session of later) await beat(session, at);
  for (const at of ["12:00:01", "12:02:30", "12:04:59"]) expect(await ask(id, at), at).toEqual([10, 10]);
  // At the next mark the first 19 have gone, and the 15 are there.
  expect(await ask(id, "12:05:00")).toEqual([10, 10]);
  for (const person of await people(5)) await play(id, person, ["12:04:30"]);
  expect(await ask(id, "12:09:59")).toEqual([20, 20]);
});

it("a maker's press is on every server's next page, with nothing counted again", async () => {
  const game = await newGame(),
    other = await newGame();
  for (const { id } of [game, other]) await playing(id, 12);
  /** As a page reads its games: the switch comes with each. */
  const read = async (): Promise<PulseGame[]> =>
    (
      await db.game.findMany({
        where: { id: { in: [game.id, other.id] } },
        select: { id: true, pulse: { select: { gameId: true } } },
      })
    ).map(({ id, pulse }) => ({ id, on: pulse !== null }));
  await inside(async () => {
    const servers = [server("12:00:10"), server("12:04:50")];
    for (const one of servers) await one.makersPulse(root, { id: other.id, on: true });
    const pages = async () => {
      const games = await read();
      return servers.map(one => [...one.playingNow(root)(games).keys()].sort());
    };
    expect(await pages()).toEqual([[], []]);
    await setPlayingNow(game.id, true);
    expect(await pages()).toEqual([[game.id], [game.id]]);
    await setPlayingNow(game.id, false);
    expect(await pages()).toEqual([[], []]);
  });
});

it("PUT turns it on and off for the maker's own game, twice is the same as once, and it answers what the card says", async () => {
  const { id, slug, makerUserId } = await newGame(),
    stranger = await createUser(db);
  const put = (body: string, userId = makerUserId) =>
    inside(async () => {
      const url = new URL(`https://ruken.test/api/make/${slug}/playing-now`);
      const answer = await (PUT as (event: never) => Promise<Response>)({
        url,
        params: { game: slug },
        locals: { viewer: { userId }, root },
        request: new Request(url, { method: "PUT", headers: { origin: url.origin }, body }),
      } as never);
      expect(answer.headers.get("cache-control")).toBe("no-store");
      if (!answer.ok) return answer.status;
      const { pulse } = await answer.json();
      expect(await pulseCard(root, id)).toBe(pulse);
      return pulse;
    });
  const row = () => db.gamePulse.findUnique({ where: { gameId: id } });
  expect(await put('{"on":true}', stranger)).toBe(404);
  for (const body of ["", "[]", "{}", '{"on":"yes"}', '{"on":1}', '{"on":null}'])
    expect(await put(body), body).toBe(400);
  expect(await row()).toBeNull();
  expect(await put('{"on":true}')).toBe("few");
  const first = await row();
  expect(first).not.toBeNull();
  expect([await put('{"on":true}'), await row()]).toEqual(["few", first]);
  expect([await put('{"on":false}', stranger), await row()]).toEqual([404, first]);
  for (let time = 0; time < 2; time++) expect([await put('{"on":false}'), await row()]).toEqual(["off", null]);
  // Two at once are one.
  expect(await Promise.all([put('{"on":true}'), put('{"on":true}')])).toEqual(["few", "few"]);
  expect(await db.gamePulse.count({ where: { gameId: id } })).toBe(1);
});

it("costs what is played now and not the day: 51,000 plays and a million beats of the last 24 hours", async () => {
  // The day until 12:05: 50,000 plays of ten minutes on 500 games, about 350 open at any moment, and 1,000 more people on one game since 11:50.
  // Each has a beat every 30 seconds, in the order they came. It is asked a second before the next mark, when there is most to read past.
  await db.$transaction(
    async tx => {
      await tx.$executeRaw`SET LOCAL session_replication_role = replica`;
      await tx.$executeRaw`INSERT INTO "User" ("id", "name", "email", "updatedAt") SELECT 'many-' || n, 'Many', 'many-' || n || '@test.ruken.invalid', now() FROM generate_series(1, 3000) n`;
      await tx.game.createMany({
        data: Array.from({ length: 500 }, (_, n) => ({
          id: `many-${n + 1}`,
          publicId: "manygame" + String.fromCharCode(97 + n / 26, 97 + (n % 26)),
          slug: `many-${n + 1}`,
          makerUserId: "many-1",
          name: "Many",
        })),
      });
      await tx.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      SELECT 'many-' || n, 'many-' || n % 500 + 1, 'pull', 'pass', 'many-' || n % 3000 + 1, 'member', repeat('a', 64),
        '2030-01-01T12:05:00Z'::timestamptz - n * interval '1.7 seconds' FROM generate_series(0, 49999) n`;
      await tx.$executeRaw`INSERT INTO "PlaySession" ("id", "gameId", "pullId", "passId", "userId", "basis", "tokenHash", "startedAt")
      SELECT 'busy-' || n, 'many-1', 'pull', 'pass', 'many-' || n, 'member', repeat('a', 64),
        '2030-01-01T11:50:00Z'::timestamptz + n * interval '20 milliseconds' FROM generate_series(1, 1000) n`;
      await tx.$executeRaw`INSERT INTO "PlayBeat" ("sessionId", "receivedAt", "attentive")
      SELECT s."id", s."startedAt" + b * interval '30 seconds', true FROM "PlaySession" s
      CROSS JOIN LATERAL generate_series(1, CASE WHEN s."id" LIKE 'busy-%' THEN 30 ELSE 20 END) b
      WHERE s."id" ~ '^(many|busy)-' AND s."startedAt" + b * interval '30 seconds' < '2030-01-01T12:05:00Z'::timestamptz ORDER BY 2`;
    },
    { timeout: 90_000 },
  );
  await db.$executeRaw`ANALYZE "Game", "PlaySession", "PlayBeat"`;
  const day = { gt: new Date("2029-12-31T12:05:00Z") },
    [plays, beats] = await Promise.all([
      db.playSession.count({ where: { startedAt: day } }),
      db.playBeat.count({ where: { receivedAt: day } }),
    ]);
  expect([plays >= 51_000, beats > 1_000_000]).toEqual([true, true]);

  const logged = new Client({
    adapter: new PrismaPg({ connectionString: database.url }),
    log: [{ emit: "event", level: "query" }],
  });
  const seen: { query: string; params: string }[] = [],
    took: number[] = [],
    games = [
      { id: "many-1", on: true },
      { id: "many-2", on: true },
    ];
  logged.$on("query", event => {
    seen.push(event);
  });
  try {
    await inside(
      async () => {
        for (let time = 0; time < 10; time++) {
          const pulse = server("12:04:59"),
            began = performance.now();
          expect(await pulse.makersPulse(root, games[0]!)).toBe(1000);
          took.push(performance.now() - began);
          // Every page after it asks nothing.
          expect(pulse.playingNow(root)(games)).toEqual(new Map([["many-1", 1000]]));
        }
      },
      logged as unknown as PrismaClient,
    );
  } finally {
    await logged.$disconnect();
  }
  expect(seen).toHaveLength(20);

  // What the database really read, of each table and by which index.
  interface Plan {
    "Node Type": string;
    "Relation Name"?: string;
    "Index Name"?: string;
    "Actual Rows": number;
    "Actual Loops": number;
    "Rows Removed by Filter"?: number;
    Plans?: Plan[];
  }
  const parts = (plan: Plan): Plan[] => [plan, ...(plan.Plans ?? []).flatMap(parts)];
  const client = new pg.Client({ connectionString: database.url }),
    reads: Plan[] = [];
  await client.connect();
  try {
    for (const { query, params } of seen.slice(0, 2)) {
      const { rows } = await client.query("EXPLAIN (ANALYZE, FORMAT JSON) " + query, JSON.parse(params));
      reads.push(...parts(rows[0]["QUERY PLAN"][0].Plan).filter(part => part["Relation Name"]));
    }
  } finally {
    await client.end();
  }
  expect([...new Set(reads.map(part => part["Index Name"]))].sort()).toEqual([
    "Game_pkey",
    "PlayBeat_pkey",
    "PlaySession_pkey",
  ]);
  const rowsOf = (table: string) =>
    reads
      .filter(part => part["Relation Name"] === table)
      .reduce(
        (all, part) => all + (part["Actual Rows"] + (part["Rows Removed by Filter"] ?? 0)) * part["Actual Loops"],
        0,
      );
  // The time is only printed: it says as much about this machine as about the queries. The rows are what is held to a limit.
  const quickest = Math.min(...took),
    read = { beats: rowsOf("PlayBeat"), plays: rowsOf("PlaySession"), games: rowsOf("Game") };
  console.info(
    `Playing now, of ${plays} plays and ${beats} beats in 24 hours: it read ${read.beats} beats and ${read.plays} plays in ${quickest.toFixed(1)} ms`,
  );
  // The last nine minutes twice, and each open play once with its game.
  expect(read.beats).toBeLessThan(60_000);
  expect(read.plays).toBeLessThan(2000);
  expect(read.games).toBeLessThan(2000);
}, 120_000);
