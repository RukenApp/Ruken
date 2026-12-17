// The preview seed against a real Postgres (CI's postgres job; TEST_DATABASE_URL), in a database of its own migrated
// from prisma/migrations, as the preview workflow migrates the Neon `preview` branch before it seeds (spec slice 1,
// criterion 7). The seed runs twice as the workflow runs it, `pnpm seed:preview`; the second run leaves every row unchanged. Run with `pnpm test:pg`.
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import pg from "pg";
import { readdirSync, readFileSync } from "node:fs";
import { CLIPS, PHOTO, GAMES, MAKERS, MEMBERS, TEST_EMAIL_DOMAIN } from "../../scripts/seed-preview.ts";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "") throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

const ROOT = join(import.meta.dir, "../..");
const NAME = `ruken_seed_${process.pid}`;
const server = new URL(DATABASE);
const own = new URL(DATABASE);
own.pathname = `/${NAME}`;
const URL_OWN = own.toString();

// The tables the seed writes, and the test-data mark each row carries.
const TABLES = ["User", "MakerPage", "Game", "GamePull", "GameClip"] as const;

const admin = new pg.Client({ connectionString: server.toString() });
const db = new pg.Client({ connectionString: URL_OWN });

const run = (command: string, args: string[]) => {
  const done = spawnSync(command, args, {
    cwd: ROOT,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, DIRECT_DATABASE_URL: URL_OWN, DATABASE_URL: URL_OWN },
    encoding: "utf8",
  });
  if (done.status !== 0) throw new Error(`${command} ${args.join(" ")} failed:\n${done.stdout}\n${done.stderr}`);
  return done.stdout;
};

const snapshot = async () => {
  const shot: Record<string, string[]> = {};
  for (const table of TABLES) shot[table] = (await db.query(`SELECT json_build_array(xmin::text, row_to_json(t))::text AS data FROM "${table}" t ORDER BY id`)).rows.map((row) => row.data);
  return shot;
};

beforeAll(async () => {
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS "${NAME}"`);
  await admin.query(`CREATE DATABASE "${NAME}"`);
  run("pnpm", ["exec", "prisma", "migrate", "deploy"]);
  await db.connect();
}, 120_000);

afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${NAME}"`);
  await admin.end();
});

describe("the preview seed, on Postgres", () => {
  let first: Record<string, string[]>;

  it("puts in at least 3 games, 2 makers and 3 accounts, all marked as test data", async () => {
    const said = run("pnpm", ["seed:preview"]);
    expect(said).toContain("Seeded");
    first = await snapshot();

    const users = (await db.query(`SELECT id, name, email FROM "User"`)).rows;
    expect(users.length).toBeGreaterThanOrEqual(MAKERS.length + MEMBERS.length);
    for (const user of users) {
      expect(user.id.startsWith("seed-")).toBe(true);
      expect(user.name.startsWith("Test ")).toBe(true);
      expect(user.email.endsWith(`@${TEST_EMAIL_DOMAIN}`)).toBe(true);
    }
    const makers = (await db.query(`SELECT DISTINCT "userId" FROM "MakerPage"`)).rows;
    expect(makers.length).toBeGreaterThanOrEqual(2);

    const games = (await db.query(`SELECT id, name, slug, state, "makerUserId" FROM "Game"`)).rows;
    expect(games.length).toBeGreaterThanOrEqual(3);
    for (const game of games) {
      expect(game.name.startsWith("Test ")).toBe(true);
      expect(game.slug.startsWith("test-")).toBe(true);
      expect(game.state).toBe("live");
      expect(makers.map((maker) => maker.userId)).toContain(game.makerUserId);
    }
    expect(games.map((game) => game.id).sort()).toEqual(GAMES.map((game) => game.id).sort());
  }, 60_000);

  it("gives one game clips of both shapes, each with its size", async () => {
    const both = await db.query(
      `SELECT "gameId" FROM "GameClip" GROUP BY "gameId" HAVING count(DISTINCT shape) = 2`,
    );
    expect(both.rows.length).toBeGreaterThanOrEqual(1);
    const clips = (await db.query(`SELECT key, "contentType", bytes FROM "GameClip"`)).rows;
    for (const clip of clips) {
      expect(clip.contentType).toBe("video/mp4");
      expect(clip.bytes).toBeGreaterThan(0);
    }
  });

  it("matches the encoded rows to the sample files and keeps the two excluded games distinct", async () => {
    const clips = (await db.query(`SELECT c.*, g."ageRating" FROM "GameClip" c JOIN "Game" g ON g.id=c."gameId"`)).rows;
    expect(clips).toHaveLength(CLIPS.length);
    expect(clips.filter(c => c.ageRating === "age_18").map(c => c.gameId)).toEqual(["seed-game-night"]);
    expect(clips.filter(c => !c.encodedAt).map(c => c.gameId)).toEqual(["seed-game-cloud"]);
    for (const clip of clips) {
      expect(clip.position).toBe(0);
      if (!clip.encodedAt) {
        expect(clip.ladder).toEqual([]);
        continue;
      }
      const folder = join(ROOT, "src/stories/clips/ladder", clip.shape === "upright" ? "tall" : "wide");
      const facts = JSON.parse(readFileSync(join(folder, "facts.json"), "utf8"));
      expect(clip.ladder).toEqual(facts.sizes);
      expect([clip.width, clip.height, clip.durationMs]).toEqual([facts.width, facts.height, facts.durationMs]);
      expect(readdirSync(folder).sort()).toEqual([...clip.ladder.map((size: number) => `${size}.mp4`), "facts.json", "poster.jpg"].sort());
    }
    expect((await db.query(`SELECT handle, listed, "photoKey" FROM "MakerPage" ORDER BY handle`)).rows).toEqual([
      { handle: "test-moss", listed: false, photoKey: null },
      { handle: "test-pixel", listed: true, photoKey: PHOTO },
    ]);
  });

  it("preserves every row including updatedAt when it runs again", async () => {
    run("pnpm", ["seed:preview"]);
    const second = await snapshot();
    expect(second).toEqual(first);
    for (const table of TABLES) expect(second[table]!.length).toBeGreaterThan(0);
  }, 60_000);

  it("upgrades existing Slice 1 clips and maker pages once", async () => {
    await db.query(`UPDATE "GameClip" SET ladder='{}', width=NULL, height=NULL, "durationMs"=NULL, "encodedAt"=NULL
      WHERE "gameId"='seed-game-orbit'`);
    await db.query(`UPDATE "MakerPage" SET "photoKey"=NULL, listed=true`);
    run("pnpm", ["seed:preview"]);
    const upgraded = await snapshot();
    for (const table of ["MakerPage", "GameClip"]) {
      const values = (rows: string[]) => rows.map(row => {
        const [, data] = JSON.parse(row);
        delete data.updatedAt;
        return data;
      });
      expect(values(upgraded[table]!)).toEqual(values(first[table]!));
    }
    run("pnpm", ["seed:preview"]);
    expect(await snapshot()).toEqual(upgraded);
  }, 60_000);

  it("refuses a database holding an account not marked as test data, and writes nothing", async () => {
    await db.query(`DELETE FROM "GameClip" WHERE id = $1`, ["seed-clip-testorbit2-wide"]);
    await db.query(`INSERT INTO "User" (id, name, email, "updatedAt") VALUES ('real-person', 'Dana', 'dana@example.com', now())`);
    const done = spawnSync("pnpm", ["seed:preview"], {
      cwd: ROOT,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: URL_OWN },
      encoding: "utf8",
    });
    expect(done.status).not.toBe(0);
    expect(done.stderr).toContain("Refused");
    expect(done.stderr).toContain("not marked as test data");
    const clip = await db.query(`SELECT id FROM "GameClip" WHERE id = $1`, ["seed-clip-testorbit2-wide"]);
    expect(clip.rows).toEqual([]);
  }, 60_000);
});
