import { countedMs } from "../../src/features/play/time.ts";
import { previewFile, sampleRepo } from "../../src/features/gamefiles/fake-github.ts";
import { startTestDatabase } from "../features/accounts/database.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";
// The preview seed against a real Postgres (CI's postgres job; TEST_DATABASE_URL), in a database of its own migrated
// from prisma/migrations, as the preview workflow migrates the Neon `preview` branch before it seeds (spec slice 1,
// criterion 7). The seed runs twice as the workflow runs it, `pnpm seed:preview`; the second run leaves every row unchanged. Run with `pnpm test:pg`.
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import pg from "pg";
import { readdirSync, readFileSync } from "node:fs";
import { verifyPassword } from "better-auth/crypto";
import {
  CLIPS, HELD_CLIP, FIXTURE_PASSWORD, seed, uploadSamples, PHOTO, GAMES, STUDIO_GAMES, STAFF, MAKERS, MEMBERS, TEST_EMAIL_DOMAIN,
} from "../../scripts/seed-preview.ts";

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
  "PersonLimit", "FriendSettings", "PageExtra", "PlayerAchievement",
  "PlayPass", "PlaySession", "PlayBeat", "MakerFollow", "GameMark", "FeedTaste", "Wishlist", "GameSend",
  "GameFollow", "YourTurnRemoval", "PlayerReview", "ReviewVote", "ReviewAnswer", "ReviewReport",
  "InboxState", "ReportOutcome", "UpdateTell", "TalkSend", "HelpThread", "HelpMessage", "HelpReport", "ParentAsk",
  "Talk", "TalkReply", "TalkLike", "TalkReport",
  "User", "Account", "MakerPage", "AgeCheckAttempt", "BillingCustomer", "PremiumMembership", "MembershipStart",
  "MakerAgreement", "PageLink", "GitHubInstallation", "GitHubRepository", "StaffAssignment",
  "GameFile", "GamePullScan", "GameReview", "GameReviewPart", "GameReport", "PageReport", "Playtester",
  "CheckoutIntent", "Game", "GamePull", "GameClip", "GameHeldClip", "GamePicture", "GameUpdate", "GameAchievement",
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

const snapshot = async (client = db) => {
  const shot: Record<string, string[]> = {};
  const keys: Partial<Record<typeof TABLES[number], string[]>> = {
    PersonLimit: ["userId", "otherId", "kind"], FriendSettings: ["userId"], PageExtra: ["pageId"],
    InboxState: ["userId"], UpdateTell: ["updateId"],
    GamePullScan: ["pullId"], YourTurnRemoval: ["userId", "gameId"],
    ReviewVote: ["reviewId", "userId"], ReviewAnswer: ["reviewId"], PlayBeat: ["sessionId", "receivedAt", "id"],
  };
  for (const table of TABLES) {
    const key = (keys[table] ?? ["id"]).map(column => `"${column}"`).join(", ");
    shot[table] = (await client.query(`SELECT json_build_array(xmin::text, row_to_json(t))::text AS data
      FROM "${table}" t ORDER BY ${key}`)).rows.map(row => row.data);
  }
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
      expect(game.state).toBe(STUDIO_GAMES.find(g => g.id === game.id)?.state ?? "live");
      expect(makers.map((maker) => maker.userId)).toContain(game.makerUserId);
    }
    expect(games.map((game) => game.id).sort()).toEqual([...GAMES, ...STUDIO_GAMES].map((game) => game.id).sort());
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
      expect(clip.position).toBe(CLIPS.find(c => c.key === clip.key)!.metadata.position);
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
      ...Array.from({ length: 23 }, (_, i) => ({ handle: "seed-fan-" + i, listed: true, photoKey: null }))
        .sort((a, b) => a.handle.localeCompare(b.handle)),
      { handle: "test-moss", listed: false, photoKey: null },
      { handle: "test-pixel", listed: true, photoKey: PHOTO },
      ...[...MEMBERS, STAFF].map(({ handle, listed }) => ({ handle, listed, photoKey: null })).sort((a, b) => a.handle.localeCompare(b.handle)),
    ]);
  });

  it("provides eight scrypt sign-ins, two free memberships and one passed age check", async () => {
    const accounts = (await db.query(`SELECT u.id, "phoneNumber", "phoneNumberVerified", "countryCode",
      "adultOn"::text, "ageVerifiedAt", "ageCheckTier", a."providerId", a."accountId", a.password, p.handle
      FROM "User" u JOIN "Account" a ON a."userId"=u.id JOIN "MakerPage" p ON p."userId"=u.id`)).rows;
    expect(accounts).toHaveLength(8);
    for (const [index, person] of [...MEMBERS.slice(0, 3), ...MAKERS, STAFF, ...MEMBERS.slice(3)].entries()) {
      const user = accounts.find(row => row.id === person.id);
      expect(user).toMatchObject({
        phoneNumber: `+1312555010${index + 1}`, phoneNumberVerified: true, countryCode: "US",
        adultOn: person.adultOn, handle: person.handle,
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
    expect((await db.query('SELECT id FROM "MembershipPayment"')).rows).toEqual([]);
    expect((await db.query('SELECT "teenUserId", answer FROM "ParentAsk"')).rows)
      .toEqual([{ teenUserId: "seed-member-one", answer: "yes" }]);
  });

  it("gives Pixel an agreement, a themed page, all link kinds and a synthetic GitHub connection", async () => {
    expect((await db.query(`SELECT version, "themeId", "oneLine" FROM "MakerAgreement" JOIN "MakerPage" USING ("userId")
      WHERE "userId"='seed-maker-pixel'`)).rows).toEqual([{ version: "4", themeId: 2, oneLine: "Small games for short breaks." }]);
    expect((await db.query(`SELECT kind FROM "PageLink" l JOIN "MakerPage" p ON l."pageId"=p.id
      WHERE p."userId"='seed-maker-pixel' AND url LIKE 'https://%' ORDER BY position`)).rows)
      .toEqual([{ kind: "link" }, { kind: "game_elsewhere" }, { kind: "social" }]);
    expect((await db.query(`SELECT "fullName" FROM "GitHubRepository" r JOIN "GitHubInstallation" i ON r."connectionId"=i.id
      WHERE "userId"='seed-maker-pixel' AND "accountLogin"='preview-maker' ORDER BY 1`)).rows)
      .toEqual([{ fullName: "preview-maker/sample-game" }, { fullName: "preview-maker/star-quest" }, { fullName: "preview-maker/unfinished" }]);
  });

  it("sets up the draft through clips, the queue, two fixes, a curator and reports", async () => {
    expect((await db.query(`SELECT id, state FROM "Game" WHERE state <> 'live' AND "makerUserId"='seed-maker-pixel' ORDER BY id`)).rows)
      .toEqual([
        { id: "seed-game-draft", state: "draft" }, { id: "seed-game-off", state: "taken_off" },
        { id: "seed-game-sentback", state: "sent_back" }, { id: "seed-game-waiting", state: "waiting" },
      ]);
    expect((await db.query(`SELECT "oneLine", "repoFullName", "madeWith", about,
      (SELECT count(*)::int FROM "GamePicture" WHERE "gameId"=g.id) AS pictures,
      (SELECT count(*)::int FROM "GameClip" WHERE "gameId"=g.id AND "encodedAt" IS NOT NULL) AS clips
      FROM "Game" g WHERE id='seed-game-draft'`)).rows).toEqual([{
        oneLine: "Catch the falling stars.", repoFullName: "preview-maker/sample-game", madeWith: "custom_web",
        about: null, pictures: 3, clips: 1,
      }]);
    expect((await db.query(`SELECT flags, "unlistedHosts", "saidOffline" FROM "Game" JOIN "GamePullScan" ON "pullId"="pendingPullId"
      WHERE id='seed-game-waiting' AND "pendingSince" IS NOT NULL`)).rows)
      .toEqual([{ flags: ["unlisted_host", "offline_mismatch"], unlistedHosts: ["outside.example"], saidOffline: true }]);
    expect((await db.query(`SELECT "userId", role FROM "StaffAssignment"`)).rows).toEqual([{ userId: "seed-staff-one", role: "curator" }]);
    expect((await db.query(`SELECT part FROM "GameReviewPart" p JOIN "GameReview" r ON r.id=p."reviewId" JOIN "Game" g ON g.id=r."gameId"
      WHERE g.id='seed-game-sentback' AND r."staffUserId"='seed-staff-one' AND decision='sent_back'
        AND cardinality("toFix")=2 AND part=ANY("toFix") ORDER BY part`)).rows).toEqual([{ part: "about" }, { part: "pictures" }]);
    expect((await db.query(`SELECT "userId" FROM "GameReport" JOIN "Game" ON "gameId"="Game".id
      WHERE "userId" <> "makerUserId" ORDER BY 1`)).rows).toEqual([{ userId: "seed-member-one" }, { userId: "seed-member-two" }]);
    expect((await db.query(`SELECT "userId", "pageUserId" FROM "PageReport"`)).rows)
      .toEqual([{ userId: "seed-member-one", pageUserId: "seed-maker-pixel" }]);
  });

  it("matches every pull to its file and scan, and keeps answers and held changes valid", async () => {
    const uploads = new Map<string, Uint8Array>();
    await uploadSamples(async (_, key, file) => { uploads.set(key, new Uint8Array(readFileSync(file))); });
    const rows = (await db.query(`SELECT g.*, p.id AS pull, p."totalBytes", p."fileCount", f.path, f.bytes, f."contentType", s.flags,
      g."contentMarks"::text[] AS marks FROM "Game" g JOIN "GamePull" p ON p."gameId"=g.id
      JOIN "GameFile" f ON f."pullId"=p.id JOIN "GamePullScan" s ON s."pullId"=p.id`)).rows;
    expect(rows.map(row => row.id).sort()).toEqual([...GAMES, ...STUDIO_GAMES].map(game => game.id).sort());
    for (const row of rows) {
      expect(row).toMatchObject({
        playsOn: "phone_and_computer", path: "index.html", fileCount: 1, bytes: Number(row.totalBytes),
        contentType: "text/html; charset=utf-8", marks: row.ageRating === "age_18" ? ["sex_or_nudity"] : [],
      });
      const contents = uploads.get(`files/${row.publicId}/${row.pull}/index.html`);
      expect(contents).toEqual(previewFile(row.repoFullName).bytes);
      expect(contents?.length).toBe(row.bytes);
      if (row.state !== "live") continue;
      expect(row.ageRating).toBe(row.id === "seed-game-night" ? "age_18" : "age_3");
      expect(row).toMatchObject({
        livePullId: row.pull, serverAreas: ["anywhere"], goodToKnow: ["one_hand"], playsOffline: true, madeWith: "custom_web", flags: [],
      });
      expect(Object.keys(row.contentAnswers)).toHaveLength(8);
    }
    expect(rows.find(row => row.id === "seed-game-soon")).toMatchObject({
      state: "live", releasedAt: new Date("2027-06-01T17:00:00Z"), playtestAsking: true, marks: [], flags: [],
    });
    expect((await db.query(`SELECT "userId", state FROM "Playtester" WHERE "gameId"='seed-game-soon' ORDER BY "userId"`)).rows)
      .toEqual([{ userId: "seed-member-one", state: "asked" }, { userId: "seed-member-two", state: "in" }]);
    const styled = rows.filter(row => row.look);
    expect(styled).toMatchObject([{ look: { set: 253, order: [0, 1, 2, 3], font: "plain" } }]);
    expect(uploads.get(styled[0].bannerKey)?.length).toBeGreaterThan(0);
    expect(rows.filter(row => row.heldAnswers)).toMatchObject([{ state: "live", heldAnswers: { about: expect.any(String) } }]);
  });

  it("matches every game's pictures and playable file to the uploaded objects", async () => {
    const uploads = new Map<string, number>();
    await uploadSamples(async (_, key, file) => { uploads.set(key, readFileSync(file).length); });
    for (const game of [...GAMES, ...STUDIO_GAMES.filter(game => game.state === "live")]) {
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
      expect(posts).toHaveLength(game.id === HELD_CLIP.gameId ? 3 : 2);
      for (const post of posts) expect(pictures.map(p => p.key)).toContain(post.pictureKey);
      expect((await db.query(`SELECT code FROM "GameAchievement" WHERE "gameId"=$1`, [game.id])).rows).toHaveLength(3);
    }
  });

  it("seeds all five upright positions and holds a wide clip and an update for review", async () => {
    const positions = await db.query(`SELECT position FROM "GameClip" WHERE "gameId"=$1 AND shape='upright' ORDER BY position`, [HELD_CLIP.gameId]);
    expect(positions.rows.map(row => row.position)).toEqual([0, 1, 2, 3, 4]);
    expect((await db.query('SELECT key FROM "GameHeldClip"')).rows).toEqual([{ key: HELD_CLIP.key }]);
    expect((await db.query('SELECT id FROM "GameUpdate" WHERE waiting')).rows).toEqual([{ id: "seed-update-waiting" }]);
  });

  it("counts the eleven plays from attentive beats and has a separate open invitation", async () => {
    const sessions = (await db.query('SELECT * FROM "PlaySession" ORDER BY "userId", "gameId"')).rows;
    const played = [];
    for (const session of sessions) {
      const beats = (await db.query('SELECT * FROM "PlayBeat" WHERE "sessionId"=$1', [session.id])).rows;
      const time = countedMs(session.startedAt.getTime(), beats.map(b => ({ atMs: b.receivedAt.getTime(), attentive: b.attentive })));
      played.push([session.userId, session.gameId, session.basis, time / 60_000]);
    }
    expect(played).toEqual([
      ["seed-maker-moss", "seed-game-orbit", "member", 20],
      ["seed-member-five", "seed-game-moss", "member", 20],
      ["seed-member-one", "seed-game-moss", "member", 20],
      ["seed-member-one", "seed-game-orbit", "member", 120],
      ["seed-member-three", "seed-game-orbit", "member", 9],
      ["seed-member-two", "seed-game-bloom", "member", 20],
      ["seed-member-two", "seed-game-moss", "member", 20],
      ["seed-member-two", "seed-game-night", "member", 20],
      ["seed-member-two", "seed-game-orbit", "member", 20],
      ["seed-member-two", "seed-game-soon", "playtest", 30],
      ["seed-member-two", "seed-game-tide", "member", 10],
    ]);
    expect((await db.query(`SELECT "gameId" FROM "Playtester" p JOIN "Game" g ON g.id=p."gameId"
      WHERE p."userId"='seed-member-one' AND p.via='invite' AND p.state='in' AND g.state='live'
        AND g."playtestAsking" AND g.id <> 'seed-game-soon'`)).rows).toHaveLength(1);
  });

  it("seeds both directions of limits, a second page of followers and filtered activity", async () => {
    const limits = await db.query(`SELECT "userId", "otherId", kind FROM "PersonLimit" ORDER BY "userId", kind`);
    expect(limits.rows).toEqual([
      { userId: "seed-fan-0", otherId: "seed-member-one", kind: "block" },
      { userId: "seed-member-one", otherId: "seed-member-four", kind: "block" },
      { userId: "seed-member-one", otherId: "seed-maker-pixel", kind: "mute" },
      { userId: "seed-member-one", otherId: "seed-member-three", kind: "restrict" },
    ]);
    expect((await db.query(`SELECT t."replyCount", r."madeAt" = t."lastReplyAt" AS latest
      FROM "Talk" t JOIN "TalkReply" r ON r."talkId"=t.id
      JOIN "PersonLimit" l ON l."userId"=t."userId" AND l."otherId"=r."userId"
      WHERE l.kind='restrict'`)).rows).toEqual([{ replyCount: 1, latest: true }]);
    expect((await db.query(`SELECT * FROM "MakerFollow" WHERE "makerId"='seed-member-two'`)).rows).toHaveLength(25);
    expect((await db.query(`SELECT hidden FROM "PlayerAchievement" p JOIN "GameAchievement" g
      ON g.id=p."achievementId" ORDER BY p."earnedAt"`)).rows).toEqual([{ hidden: false }, { hidden: true }]);
    expect((await db.query(`SELECT "showPlaying", "showPlayed", "showEarned" FROM "FriendSettings"
      WHERE "userId"='seed-member-two'`)).rows).toEqual([{ showPlaying: true, showPlayed: true, showEarned: false }]);
    expect((await db.query(`SELECT "bannerKey", cardinality(sections) AS shown FROM "PageExtra"`)).rows)
      .toEqual([{ bannerKey: "pages/banners/5eed00000000face.png", shown: 4 }]);
  });

  it("seeds both inbox groups, a second page, grouped votes and the help cases", async () => {
    const counts = (await db.query(`SELECT
      (SELECT count(*)::int FROM "ReportOutcome" WHERE "userId"='seed-member-two') AS outcomes,
      (SELECT count(*)::int FROM "ReviewVote" WHERE helpful GROUP BY "reviewId" ORDER BY count(*) DESC LIMIT 1) AS votes,
      (SELECT count(*)::int FROM "HelpMessage" WHERE "hiddenAt" IS NOT NULL) AS hidden,
      (SELECT count(*)::int FROM "HelpReport") AS reports,
      (SELECT count(*)::int FROM "HelpThread" WHERE state='fixed') AS fixed,
      (SELECT count(*)::int FROM "HelpThread" WHERE state='open') AS open,
      (SELECT count(*)::int FROM "TalkReply" r JOIN "User" u ON u.id=r."userId" WHERE u.status='pending_deletion') AS leaving,
      (SELECT count(*)::int FROM "UpdateTell") AS tells,
      "seenAt" < (SELECT max("sentAt") FROM "TalkSend") AS newer,
      "seenAt" > (SELECT min("madeAt") FROM "ReviewAnswer") AS earlier
      FROM "InboxState" WHERE "userId"='seed-member-one'`)).rows;
    expect(counts).toEqual([{ outcomes: 21, votes: 12, hidden: 1, reports: 1, fixed: 1, open: 5, leaving: 1,
      tells: 1, newer: true, earlier: true }]);
  });

  it("preserves every row including updatedAt when it runs again", async () => {
    run("pnpm", ["seed:preview"]);
    const second = await snapshot();
    expect(second).toEqual(first);
    for (const table of TABLES) expect(second[table]!.length).toBeGreaterThan(0);
  }, 60_000);

  it("preserves an append-only legacy pull across two seed runs", async () => {
    const legacy = await startTestDatabase();
    const prisma = legacy.prisma as unknown as PrismaClient;
    const client = new pg.Client({ connectionString: legacy.url });
    try {
      await client.connect();
      const { id, publicId, slug, name, makerUserId, pullId, commitSha } = GAMES[0];
      const maker = MAKERS[0];
      await prisma.user.create({ data: { id: maker.id, name: maker.name, email: maker.email } });
      await prisma.game.create({ data: { id, publicId, slug, name, makerUserId } });
      const pull = await prisma.gamePull.create({ data: {
        id: pullId, gameId: id, commitSha, fileCount: 1, totalBytes: 1024n, connectHosts: [], pulledAt: new Date(0),
      } });
      const bytes = previewFile(sampleRepo).bytes.length;
      expect(BigInt(bytes)).not.toBe(pull.totalBytes);

      await seed(prisma);
      expect(await prisma.gamePull.findUnique({ where: { id: pullId } })).toEqual(pull);
      expect(await prisma.gameFile.findMany({ where: { pullId } })).toMatchObject([{ path: "index.html", bytes }]);
      const seeded = await snapshot(client);
      await seed(prisma);
      expect(await snapshot(client)).toEqual(seeded);
    } finally {
      await client.end();
      await legacy.stop();
    }
  }, 60_000);

  it("upgrades existing accounts, games, clips and maker pages once", async () => {
    await db.query(`UPDATE "GameClip" SET ladder='{}', width=NULL, height=NULL, "durationMs"=NULL, "encodedAt"=NULL
      WHERE "gameId"='seed-game-orbit'`);
    await db.query(`UPDATE "MakerPage" SET "photoKey"=NULL, listed=true, "themeId"=0, "oneLine"=''`);
    await db.query(`UPDATE "User" SET "phoneNumber"=NULL, "countryCode"=NULL, "adultOn"=NULL WHERE id='seed-maker-pixel'`);
    await db.query(`UPDATE "Game" SET about=NULL, controls='{gamepad}', "releasedAt"=NULL,
      "serverAreas"='{}', "goodToKnow"='{}', "madeWith"=NULL, "contentAnswers"=NULL, "playsOffline"=NULL,
      look=NULL, "bannerKey"=NULL, "heldAnswers"=NULL, "repoFullName"='ruken-test/sample-game',
      "ageRating"=CASE WHEN "ageRating"='age_3' THEN 'age_7' ELSE "ageRating" END,
      "contentMarks"=CASE WHEN "ageRating"='age_18' THEN '{none}'::"ContentMark"[] ELSE "contentMarks" END`);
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
