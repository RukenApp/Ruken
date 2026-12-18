// The preview seed against a real Postgres (CI's postgres job; TEST_DATABASE_URL), in a database of its own migrated
// from prisma/migrations, as the preview workflow migrates the Neon `preview` branch before it seeds (spec slice 1,
// criterion 7). The seed runs twice as the workflow runs it, `pnpm seed:preview`; the second run leaves every row unchanged. Run with `pnpm test:pg`.
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import pg from "pg";
import { readdirSync, readFileSync } from "node:fs";
import { verifyPassword } from "better-auth/crypto";
import { CLIPS, FIXTURE_PASSWORD, uploadSamples, PHOTO, GAMES, MAKERS, MEMBERS, TEST_EMAIL_DOMAIN } from "../../scripts/seed-preview.ts";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "") throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

const ROOT = join(import.meta.dir, "../..");
const NAME = `ruken_seed_${process.pid}`;
const server = new URL(DATABASE);
const own = new URL(DATABASE);
own.pathname = `/${NAME}`;
const URL_OWN = own.toString();

// The tables the seed writes, and the test-data mark each row carries.
const TABLES = [
  "User", "Account", "MakerPage", "AgeCheckAttempt", "BillingCustomer", "PremiumMembership", "MembershipStart",
  "CheckoutIntent", "Game", "GamePull", "GameClip", "GamePicture", "GameUpdate", "GameAchievement",
] as const;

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
      if (user.id === "ruken-custodian") expect(user.name).toBe("Ruken");
      else {
        expect(user.id.startsWith("seed-")).toBe(true);
        expect(user.name.startsWith("Test ")).toBe(true);
      }
      expect(user.email.endsWith(`@${TEST_EMAIL_DOMAIN}`)).toBe(true);
    }
    expect((await db.query(`SELECT u."phoneNumber", a.id FROM "User" u LEFT JOIN "Account" a ON u.id=a."userId"
      WHERE u.id='ruken-custodian'`)).rows).toEqual([{ phoneNumber: null, id: null }]);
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
      { handle: "ruken", listed: false, photoKey: null },
      { handle: "test-moss", listed: false, photoKey: null },
      { handle: "test-pixel", listed: true, photoKey: PHOTO },
      ...MEMBERS.map(({ handle }) => ({ handle, listed: false, photoKey: null })).sort((a, b) => a.handle.localeCompare(b.handle)),
    ]);
  });

  it("provides five scrypt sign-ins, two free memberships and one passed age check", async () => {
    const accounts = (await db.query(`SELECT u.id, "phoneNumber", "phoneNumberVerified", "countryCode",
      "adultOn"::text, "ageVerifiedAt", "ageCheckTier", a."providerId", a."accountId", a.password, p.handle
      FROM "User" u JOIN "Account" a ON a."userId"=u.id JOIN "MakerPage" p ON p."userId"=u.id`)).rows;
    expect(accounts).toHaveLength(5);
    for (const [index, person] of [...MEMBERS, ...MAKERS].entries()) {
      const user = accounts.find(row => row.id === person.id);
      expect(user).toMatchObject({
        phoneNumber: `+1312555010${index + 1}`, phoneNumberVerified: true, countryCode: "US",
        adultOn: index === 2 ? "2029-12-01" : "2000-01-01", handle: person.handle,
        ageCheckTier: index === 0 ? "face" : null, providerId: "credential", accountId: person.id,
      });
      expect(Boolean(user.ageVerifiedAt)).toBe(index === 0);
      expect(await verifyPassword({ hash: user.password, password: FIXTURE_PASSWORD })).toBe(true);
    }
    expect((await db.query(`SELECT "userId", status, tier, provider FROM "AgeCheckAttempt"`)).rows).toEqual([
      { userId: "seed-member-one", status: "passed", tier: "face", provider: "fake" },
    ]);
    expect((await db.query(`SELECT m."userId" FROM "PremiumMembership" m
      JOIN "MembershipStart" s ON s."userId"=m."userId" AND s."providerSubscriptionId"=m."providerSubscriptionId"
      JOIN "CheckoutIntent" c ON c.id=s."checkoutIntentId" AND c.state='completed'
      WHERE m."isBetaFree" AND m.provider='fake' AND m.state='active' AND m.plan='monthly' ORDER BY 1`)).rows)
      .toEqual([{ userId: "seed-member-one" }, { userId: "seed-member-three" }]);
    for (const table of ["MembershipPayment", "ParentAsk"])
      expect((await db.query(`SELECT id FROM "${table}"`)).rows).toEqual([]);
  });

  it("matches every game's pictures and playable file to the uploaded objects", async () => {
    const uploads = new Map<string, number>();
    await uploadSamples(async (_, key, file) => { uploads.set(key, readFileSync(file).length); });
    for (const game of GAMES) {
      const row = (await db.query(`SELECT g.*, p."totalBytes" FROM "Game" g JOIN "GamePull" p ON g."livePullId"=p.id
        WHERE g.id=$1`, [game.id])).rows[0];
      expect(uploads.get(`files/${game.publicId}/${game.pullId}/index.html`)).toBe(Number(row.totalBytes));
      expect(row.releasedAt).toBeInstanceOf(Date);
      for (const field of ["about", "controls", "playerModes", "languages", "genres", "moods"])
        expect(row[field].length).toBeGreaterThan(0);
      const pictures = (await db.query(`SELECT * FROM "GamePicture" WHERE "gameId"=$1 ORDER BY position`, [game.id])).rows;
      expect(pictures.map(p => p.position)).toEqual([0, 1, 2]);
      for (const picture of pictures) {
        expect(picture.key.startsWith(`pictures/${game.publicId}/`)).toBe(true);
        expect(uploads.get(picture.key)).toBe(picture.bytes);
        expect(picture.alt.length).toBeGreaterThan(0);
      }
      const posts = (await db.query(`SELECT "pictureKey" FROM "GameUpdate" WHERE "gameId"=$1`, [game.id])).rows;
      expect(posts).toHaveLength(2);
      for (const post of posts) expect(pictures.map(p => p.key)).toContain(post.pictureKey);
      expect((await db.query(`SELECT code FROM "GameAchievement" WHERE "gameId"=$1`, [game.id])).rows).toHaveLength(3);
    }
  });

  it("preserves every row including updatedAt when it runs again", async () => {
    run("pnpm", ["seed:preview"]);
    const second = await snapshot();
    expect(second).toEqual(first);
    for (const table of TABLES) expect(second[table]!.length).toBeGreaterThan(0);
  }, 60_000);

  it("upgrades existing accounts, games, clips and maker pages once", async () => {
    await db.query(`UPDATE "GameClip" SET ladder='{}', width=NULL, height=NULL, "durationMs"=NULL, "encodedAt"=NULL
      WHERE "gameId"='seed-game-orbit'`);
    await db.query(`UPDATE "MakerPage" SET "photoKey"=NULL, listed=true`);
    await db.query(`UPDATE "User" SET "phoneNumber"=NULL, "countryCode"=NULL, "adultOn"=NULL WHERE id='seed-maker-pixel'`);
    await db.query(`UPDATE "Game" SET about=NULL, controls='{gamepad}', "releasedAt"=NULL`);
    run("pnpm", ["seed:preview"]);
    const upgraded = await snapshot();
    for (const table of ["MakerPage", "GameClip", "User", "Game"]) {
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

  it("tombstones only preview accounts older than seven days and is idempotent", async () => {
    await db.query(`INSERT INTO "User" (id, name, email, "phoneNumber", "createdAt", "updatedAt") VALUES
      ('review', 'Review', 'review@preview.ruken.invalid', '+13125550199', now(), now()),
      ('older', 'Older', 'older@preview.ruken.invalid', '+14155550100', now() - interval '8 days', now()),
      ('gone', 'Deleted', 'gone@deleted.invalid', NULL, now(), now())`);
    const kept = async () => (await db.query(`SELECT * FROM "User" WHERE id IN ('review','gone') ORDER BY id`)).rows;
    const before = await kept();
    run("pnpm", ["seed:preview"]);
    expect(await kept()).toEqual(before);
    expect((await db.query(`SELECT status, email, "phoneNumber" FROM "User" WHERE id='older'`)).rows)
      .toEqual([{ status: "deleted", email: "deleted-older@deleted.invalid", phoneNumber: null }]);
    const after = await snapshot();
    run("pnpm", ["seed:preview"]);
    expect(await snapshot()).toEqual(after);
  }, 60_000);

  it.each([
    ["dana@example.com", null],
    ["dana@phone.ruken.invalid", "+13125550198"],
    ["dana@test.ruken.invalid", "+13125550200"],
    ["dana@preview.ruken.invalid", "+441234567890"],
    ["dana@deleted.invalid", "+131255501000"],
  ])("refuses unsafe data for %s before writing", async (email, phone) => {
    await db.query(`DELETE FROM "GameClip" WHERE id = $1`, ["seed-clip-testorbit2-wide"]);
    await db.query(`INSERT INTO "User" (id, name, email, "phoneNumber", "updatedAt")
      VALUES ('real-person', 'Dana', $1, $2, now())`, [email, phone]);
    const before = await snapshot();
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
    expect(await snapshot()).toEqual(before);
    await db.query(`DELETE FROM "User" WHERE id='real-person'`);
  }, 60_000);
});
