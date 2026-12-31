import { setLimit } from "../../../src/features/people/people.ts";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import type { RankRequest, Viewer } from "../../../src/features/feed/ranker.ts";
import { feedOf } from "../../../src/features/feed/feed.ts";
import { PULSE_SINCE } from "../../../src/features/play/playing-now.ts";
import { GET as more } from "../../../src/routes/api/feed/+server.ts";
import { GET as health } from "../../../src/routes/healthz/feed/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { GAMES, MEMBERS } from "../../../scripts/seed-preview.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_feed_${process.pid}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const run = (...args: string[]) =>
  execFileSync("pnpm", args, {
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      DATABASE_URL: connectionString,
      DIRECT_DATABASE_URL: connectionString,
    },
  });
const client = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
  log: [{ emit: "event", level: "query" }],
});
let statements = 0;
client.$on("query", () => {
  statements++;
});
const handle = databasePerRequest(
  () => client as never,
  () => {},
);
const request = (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const game = GAMES[0];
const user = MEMBERS[0].id;

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  run("exec", "prisma", "migrate", "deploy");
  run("seed:preview");
  await db.connect();
}, 120_000);

afterAll(async () => {
  await client.$disconnect();
  await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  await admin.end();
});

it("migrations match the complete Prisma schema", () => {
  run("exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code");
}, 60_000);

it("rolls back and reapplies clip_ladders preserving every original clip field", async () => {
  const original = async () => (await db.query('SELECT * FROM "GameClip" ORDER BY id')).rows;
  // Rehearse with Slice 1 rows, before a second clip of a shape or any encoder writes.
  await db.query('DELETE FROM "GameClip" WHERE position > 0');
  await db.query(`UPDATE "GameClip" SET ladder='{}', width=NULL, height=NULL, "durationMs"=NULL, "encodedAt"=NULL`);
  const before = await original();
  expect(before.length).toBeGreaterThan(0);
  await db.query(`ALTER TABLE "GameClip"
    DROP CONSTRAINT "GameClip_position_check", DROP CONSTRAINT "GameClip_ladder_check",
    DROP COLUMN "position", DROP COLUMN "ladder", DROP COLUMN "width",
    DROP COLUMN "height", DROP COLUMN "durationMs", DROP COLUMN "encodedAt";`);
  const legacy = await original();
  for (const row of legacy) {
    for (const column of ["position", "ladder", "width", "height", "durationMs", "encodedAt"])
      expect(row).not.toHaveProperty(column);
  }
  await db.query(readFileSync("prisma/migrations/20261217063000_clip_ladders/migration.sql", "utf8"));
  expect(await original()).toEqual(before);
});

it("accepts pending and encoded clips at both bounds and rejects invalid positions and ladders", async () => {
  const update = (position: number, ladder: number[], made: boolean) =>
    db.query(`UPDATE "GameClip" SET position=$1, ladder=$2, "encodedAt"=CASE WHEN $3 THEN now() END`, [
      position,
      ladder,
      made,
    ]);
  await update(0, [], false);
  for (const position of [-1, 5])
    await expect(update(position, [], false)).rejects.toMatchObject({ constraint: "GameClip_position_check" });
  for (const [sizes, made] of [
    [[240, 241], true],
    [[], true],
    [[720], false],
  ] as [number[], boolean][])
    await expect(update(0, sizes, made)).rejects.toMatchObject({ constraint: "GameClip_ladder_check" });
  await update(4, [240, 360, 480, 720, 1080], true);
  await update(0, [], false);
});

it("reads each repository method in one statement and serves signed-out pages", async () => {
  await db.query(
    `UPDATE "GameClip" SET ladder='{720,360}', "encodedAt"=now()
    WHERE "gameId"=$1 AND shape='upright'`,
    [game.id],
  );
  await db.query(
    `INSERT INTO "GameMark" (id,"gameId","userId",kind,"madeAt")
    SELECT kind::text,$1,$2,kind,now() FROM unnest(enum_range(NULL::"MarkKind")) kind`,
    [game.id, user],
  );
  await db.query(`UPDATE "User" SET "adultOn"='2000-01-01' WHERE id=$1`, [user]);
  await db.query(
    `INSERT INTO "PlayPass" (id,"gameId","pullId","userId","madeAt","expiresAt")
    VALUES (repeat('a',22),$1,$2,$3,'2026-12-11','2026-12-12')`,
    [game.id, game.pullId, user],
  );
  await db.query(
    `INSERT INTO "PlaySession" (id,"gameId","pullId","userId","passId",basis,"tokenHash","startedAt")
    VALUES ('session',$1,$2,$3,repeat('a',22),'member',repeat('a',64),'2026-12-11 00:00Z')`,
    [game.id, game.pullId, user],
  );
  await db.query(`INSERT INTO "PlayBeat" ("sessionId","receivedAt",attentive) VALUES
    ('session','2026-12-11 01:00Z',true), ('session','2026-12-11 02:00Z',false)`);
  await db.query(
    `INSERT INTO "GameReview" (id,"gameId","pullId","staffUserId",decision,"decidedAt","goesOutOn")
    VALUES ('held',$1,$2,$3,'accepted','2026-01-01Z','2026-01-02'),
           ('live',$1,$2,$3,'accepted','2026-02-01Z','2026-02-02')`,
    [game.id, game.pullId, user],
  );
  await db.query(
    `INSERT INTO "DecisionDay" (id,day,seats,"wentOutAt") VALUES ('day','2026-02-02',2,'2026-02-02 15:00Z')`,
  );
  await db.query(`INSERT INTO "DecisionOutcome" (id,"reviewId",result) VALUES ('yes','live','applied')`);
  await request(async () => {
    const repo = feedRepository();
    const one = async <T>(read: () => Promise<T>) => {
      statements = 0;
      const result = await read();
      expect(statements).toBe(1);
      return result;
    };
    const games = await one(repo.liveGames);
    const live = await one(() => repo.liveGameBySlug(game.slug));
    expect(live).toEqual(games.find(row => row.id === game.id) ?? null);
    expect(live?.liveSince).toEqual(new Date("2026-02-02T15:00Z"));
    expect(live?.clips.upright).toHaveLength(1);
    expect(live?.clips.wide).toEqual([]);
    expect((await one(() => repo.makersOf([game.makerUserId]))).get(game.makerUserId)?.listed).toBe(true);
    const since = new Date("2026-12-05Z");
    const now = new Date("2026-12-12Z");
    expect((await one(() => repo.memberBeatsByGame(since, now))).get(game.id)).toBe(1);
    expect(await one(() => repo.playDays(since, now, [game.id]))).toEqual([
      { gameId: game.id, userId: user, day: "2026-12-10", beats: 1, basis: "member" },
    ]);
    const counts = { likes: 1, saves: 1, reposts: 1 };
    expect((await one(() => repo.markCounts([game.id]))).get(game.id)).toEqual(counts);

    const viewers: Viewer[] = [];
    const privateFeed = {
      page: async ({ viewer }: RankRequest) => {
        viewers.push(viewer);
        return {
          items: [{ key: "private-key", gameId: game.id, slot: 0 }],
          next: "next",
          caughtUpAt: null,
          ask: null,
        };
      },
      health: async () => "partial",
      notes: async () => ({}),
    };
    let bound = false;
    const root = {
      files: new MemoryFileStore(),
      auth: { production: false },
      runInBackground: () => {},
      feedPublic: "",
      privateFeed: () => (bound ? privateFeed : null),
      services: { sentryDsn: "", posthogKey: "", visitsToken: "" },
      askDatabase: async () => {},
    };
    const service = feedOf(root);
    const first = await service.page(null);
    expect(first.clips).toHaveLength(1);
    const clip = first.clips[0];
    expect(clip?.id).toBe(`${game.id}.${live?.clips.upright[0]?.id}.-`);
    expect(clip?.marks).toEqual({ ...counts, liked: false, saved: false, reposted: false });
    expect(clip?.upright?.files.map(file => file.size)).toEqual([360, 720]);
    expect(clip?.upright?.poster).toMatch(/^\/media\/clips\/testorbit2\/mp4\/upright-[a-f0-9]{16}\/poster.jpg$/);
    expect(clip?.wide).toEqual({ ...clip!.upright!, contained: true });
    expect(await service.pageForSlug(game.slug)).toEqual(first);
    expect(await service.pageForSlug(GAMES[1].slug)).toBeNull();
    expect(await service.pageForSlug("missing")).toBeNull();
    const event = (query: string) =>
      ({
        locals: { root, viewer: null, consent: { day: null, analytics: false, errors: false } },
        url: new URL("https://example.test/api/feed" + query),
      }) as never;
    for (const query of ["", "?after=", "?after=bad", "?after=o.broken", "?after=pc."])
      await expect(more(event(query))).rejects.toMatchObject({
        status: 400,
        body: { message: "That is not a page of the feed." },
      });
    // One clip is all there is, so there is no next page. A second one gives the feed something to go round to.
    expect(first.next).toBeNull();
    await db.query(
      `INSERT INTO "GameClip" SELECT (jsonb_populate_record(c, jsonb_build_object('id','second','position',1,'key',
        replace(c.key,'.mp4','2.mp4')))).* FROM "GameClip" c WHERE "gameId"=$1 AND shape='upright'`,
      [game.id],
    );
    const { next: address } = await feedOf(root).page(null);
    const next = await more(event("?after=" + encodeURIComponent(address ?? "")));
    expect(next.status).toBe(200);
    expect(next.headers.get("cache-control")).toBe("no-store");
    expect((await next.json()).clips[0].slug).toBe(game.slug);
    const status = await health(event(""));
    expect(status.status).toBe(200);
    expect(status.headers.get("cache-control")).toBe("no-store");
    expect(await status.json()).toEqual({ ranker: "open", health: "defaults" });
    bound = true;
    expect((await service.page(null)).next).toBe("p.next");
    expect(await (await health(event(""))).json()).toEqual({ ranker: "private", health: "partial" });

    // A private cursor is not permission to keep learning after a change of consent.
    const personal = {
      ...root,
      feedPublic: JSON.stringify({ learned: true, teenPersonal: true, windowDays: 7 }),
    };
    for (const analytics of [true, false]) {
      const response = await more({
        locals: { root: personal, viewer: { userId: user, ageBand: "adult" }, consent: { analytics } },
        url: new URL("https://example.test/api/feed?after=p.next"),
      } as never);
      expect(response.status).toBe(200);
      expect(viewers.at(-1)).toMatchObject(analytics ? { kind: "full", id: user } : { kind: "crowd" });
    }
    await db.query(`DELETE FROM "GameClip" WHERE id='second'`);
  });
});

it("reads the maker's Playing now with the game, and only while it is open", async () => {
  const pulse = async (open: boolean) => {
    const repo = feedRepository(undefined, () => open);
    statements = 0;
    const games = await repo.liveGames(),
      one = await repo.liveGameBySlug(game.slug);
    expect(statements).toBe(2);
    expect(one?.pulse).toBe(games.find(row => row.id === game.id)!.pulse!);
    return [
      one?.pulse,
      games
        .filter(row => row.pulse)
        .map(row => row.id)
        .sort(),
    ];
  };
  await request(async () => {
    expect(await pulse(true)).toEqual([false, ["seed-money-lantern"]]);
    await db.query(`INSERT INTO "GamePulse" ("gameId", at) VALUES ($1, now())`, [game.id]);
    try {
      expect(await pulse(true)).toEqual([true, [game.id, "seed-money-lantern"].sort()]);
      expect(await pulse(false)).toEqual([false, []]);
      expect((await feedRepository().liveGameBySlug(game.slug))?.pulse).toBe(false);
    } finally {
      await db.query(`DELETE FROM "GamePulse" WHERE "gameId" = $1`, [game.id]);
    }
    expect(await pulse(true)).toEqual([false, ["seed-money-lantern"]]);
  });
});

it("never names the makers' switches while that is shut, so the feed works with no table for them", async () => {
  await db.query('ALTER TABLE "GamePulse" RENAME TO "GamePulseAway"');
  try {
    await request(async () => {
      const root = {
        files: new MemoryFileStore(),
        auth: { production: true },
        runInBackground: () => {
          throw new Error("It counted");
        },
        feedPublic: "",
        privateFeed: () => null,
        services: { sentryDsn: "", posthogKey: "", visitsToken: "" },
        askDatabase: async () => {},
      };
      if (PULSE_SINCE === null) {
        const service = feedOf(root),
          first = await service.page(null);
        expect(first.clips.map(clip => clip.slug)).toContain(game.slug);
        expect(first.clips.filter(clip => "playing" in clip)).toEqual([]);
        expect(await service.pageForSlug(game.slug)).not.toBeNull();
      }
      const shut = feedRepository();
      expect((await shut.liveGames()).length).toBeGreaterThan(0);
      await shut.soonGames();
      await expect(feedRepository(undefined, () => true).liveGames()).rejects.toThrow("GamePulse");
    });
  } finally {
    await db.query('ALTER TABLE "GamePulseAway" RENAME TO "GamePulse"');
  }
});

it("Your turn groups the seeded senders and never lists a game Fresh cannot show", async () => {
  await db.query(`UPDATE "GameClip" SET ladder='{360}', "encodedAt"=now()
    WHERE "gameId" IN ('seed-game-tide', 'seed-game-night')`);
  await request(async () => {
    const service = feedOf({
      files: new MemoryFileStore(),
      auth: { production: false },
      runInBackground: () => {},
      feedPublic: "",
      privateFeed: () => null,
      services: { sentryDsn: "", posthogKey: "", visitsToken: "" },
      askDatabase: async () => {},
    });
    await client.$transaction(tx =>
      setLimit(tx as never, {
        userId: user,
        otherId: game.makerUserId,
        kind: "mute",
        on: false,
        now: new Date(),
      }),
    );
    const read = () => service.yourTurnPage(user, "adult");
    expect((await read()).clips).toMatchObject([
      { gameId: "seed-game-tide", senders: [expect.anything(), expect.anything()] },
    ]);
    const change = (field: string) => db.query(`UPDATE "Game" SET ${field} WHERE id='seed-game-tide'`);
    await change(`"ageRating"='age_16'`);
    for (const band of ["adult", "under18", "under16"] as const) {
      const page = await service.yourTurnPage(user, band);
      expect(page.clips.length).toBe(band === "under16" ? 0 : 1);
      expect(!!page.unseen).toBe(band !== "under16");
      expect(!!(await service.followedPage(user, band)).page.unseen).toBe(band !== "under16");
    }
    for (const field of ["ageRating", "oneLine", "livePullId"]) {
      await expect(change(`"${field}"=NULL`)).rejects.toMatchObject({ code: "23514" });
    }
    await change(`state='draft', "heldAnswers"=NULL, "livePullId"=NULL`);
    expect((await read()).clips).toEqual([]);
  });
});
