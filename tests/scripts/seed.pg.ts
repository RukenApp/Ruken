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
import { createHash, createHmac } from "node:crypto";
import { verifyPassword } from "better-auth/crypto";
import {
  CLIPS,
  HELD_CLIP,
  FIXTURE_PASSWORD,
  CODE_APP_SECRET,
  seed,
  uploadSamples,
  PHOTO,
  GAMES,
  STUDIO_GAMES,
  STAFF,
  STAFF_PEOPLE,
  MOD_PEOPLE,
  CASE_PEOPLE,
  WEEK_PERSON,
  MAKERS,
  MEMBERS,
  MONEY_GAMES,
  MONEY_PEOPLE,
  MONEY_PLAYERS,
  STORE_GAMES,
  STORE_PEOPLE,
  STORE_PLAYERS,
  TEST_EMAIL_DOMAIN,
  CREATOR_PEOPLE,
} from "../../scripts/seed-preview.ts";
import { FAN_CLIPS, POOL_ASKS, unchangedClips } from "../../scripts/seed-creators.ts";
import { match } from "../../src/params/id.ts";
import { fakeStreams } from "../../src/features/creators/fake-streams.ts";
import { MONEY_DISPUTE, MONEY_LOGINS, moneyId } from "../../scripts/seed-money.ts";
import { takingsOf } from "../../src/features/money/adapters.ts";
import { toMonth } from "../../src/features/money/calendar.ts";
import { checkMonth } from "../../src/features/money/daily.ts";
import { fakePayouts } from "../../src/features/money/fake-payouts.ts";
import { PAY_STATES, payState } from "../../src/features/money/pay-state.ts";
import { readyNow } from "../../src/features/money/store/cash-out.ts";
import { answerPool } from "../../src/features/money/store/creator-pool.ts";
import { postDisputes } from "../../src/features/money/store/disputes.ts";
import { fakeRows } from "../../src/features/money/store/fake-rows.ts";
import { readStatement } from "../../src/features/money/store/statements.ts";
import { hashOf } from "../../src/features/money/store/ledger.ts";
import type { PrismaClient as AppClient } from "../../src/lib/server/db.ts";
import { asRequest, moneyDay } from "../support/books.ts";
import { empty } from "../support/empty.ts";
import { open } from "../../src/features/staff/seal.ts";
import { createFakeDecisions } from "../../src/lib/server/ai-decisions.ts";
import { bannedPhoneKey, staffSealKey } from "../../src/lib/server/keys.ts";
import { Temporal } from "@js-temporal/polyfill";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "")
  throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

const ROOT = join(import.meta.dir, "../..");
const NAME = `ruken_seed_${process.pid}`;
const server = new URL(DATABASE);
const own = new URL(DATABASE);
own.pathname = `/${NAME}`;
const URL_OWN = own.toString();

/** Slice 9's tables that the seed writes. */
const STORE_TABLES = [
  "GameExtra",
  "ExtraDraft",
  "ExtraCheckout",
  "ExtraPurchase",
  "ListingCheck",
  "AchievementDraft",
  "GameSignal",
  "PlayerStat",
  "PlayerEvent",
  "MembershipCharge",
  "MembershipRefund",
  "GameStoreOff",
] as const;
/** Slice 10's tables that the seed writes. */
const MONEY_TABLES = [
  "LedgerPeriod",
  "JournalEntry",
  "JournalLine",
  "PlayDayRun",
  "PlayDay",
  "PoolRun",
  "PoolShare",
  "Statement",
  "MoneyIn",
  "MoneyBack",
  "StudioLine",
  "MoneyDispute",
  "MonthCheck",
  "ShareAsk",
  "SharePart",
  "SplitVersion",
  "SplitShare",
  "PayoutWay",
  "PayoutPerson",
  "PayRun",
  "Payout",
  "PayoutCall",
  "MoneyHold",
  "MoneyHoldPart",
  "MoneyHoldCover",
  "StatementQuestion",
  "RukenWay",
  "RukenReserve",
] as const;
// The tables the seed writes, and the test-data mark each row carries.
const TABLES = [
  ...STORE_TABLES,
  ...MONEY_TABLES,
  "CreatorPost",
  "FanClip",
  "FanClipSent",
  "CreatorNotice",
  "CreatorMark",
  "FanClipsOff",
  "GamePulse",
  "CreatorChannel",
  "LiveStream",
  "StreamsStopped",
  "PoolAsk",
  "PoolAnswer",
  "PoolVersion",
  "PlayerBrought",
  "PlayerCounted",
  "CreatorStatement",
  "CreatorHold",
  "CreatorHoldPlayer",
  "PersonLimit",
  "FriendSettings",
  "PageExtra",
  "PlayerAchievement",
  "PlayPass",
  "PlaySession",
  "PlayBeat",
  "MakerFollow",
  "GameMark",
  "FeedTaste",
  "Wishlist",
  "GameSend",
  "GameFollow",
  "YourTurnRemoval",
  "PlayerReview",
  "ReviewVote",
  "ReviewAnswer",
  "ReviewReport",
  "InboxState",
  "ReportOutcome",
  "UpdateTell",
  "TalkSend",
  "HelpThread",
  "HelpMessage",
  "HelpReport",
  "ParentAsk",
  "Talk",
  "TalkReply",
  "TalkLike",
  "TalkReport",
  "User",
  "Account",
  "MakerPage",
  "AgeCheckAttempt",
  "BillingCustomer",
  "PremiumMembership",
  "MembershipStart",
  "MakerAgreement",
  "PageLink",
  "GitHubInstallation",
  "GitHubRepository",
  "StaffAssignment",
  "GameFile",
  "GamePullScan",
  "GameReview",
  "GameReviewPart",
  "GameReport",
  "PageReport",
  "Playtester",
  "CheckoutIntent",
  "Game",
  "GamePull",
  "GameClip",
  "GameHeldClip",
  "GamePicture",
  "GameUpdate",
  "GameAchievement",
  "StaffMember",
  "StaffTick",
  "StaffCodeApp",
  "StaffRecord",
  "AiCall",
  "AiSpotCheck",
  "AiBudget",
  "AccountStrike",
  "AccountHold",
  "BannedPhone",
  "PageTakedown",
  "MediaCheck",
  "HeldPost",
  "Appeal",
  "ModerationNotice",
  "StaffAsk",
  "StaffSwitch",
  "StaffNote",
  "StaffLookOver",
  "StaffPractice",
  "StaffHowTo",
  "StaffHowToSuggestion",
] as const;

// The runs below hand the seed no BETTER_AUTH_SECRET, so it uses the one every preview falls back to in root.ts.
const PREVIEW_SECRET = "ruken-synthetic-preview-accounts-only";

const at = (time: string) => ({ now: () => Temporal.Instant.from(time), epochMs: () => Date.parse(time) });
/** A database of its own, for a test that changes what the seed wrote. */
const inOwn = async (work: (prisma: PrismaClient, client: pg.Client) => Promise<void>) => {
  const own = await startTestDatabase();
  const client = new pg.Client({ connectionString: own.url });
  try {
    await client.connect();
    await work(own.prisma as unknown as PrismaClient, client);
  } finally {
    await client.end();
    await own.stop();
  }
};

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
  const keys: Partial<Record<(typeof TABLES)[number], string[]>> = {
    FanClip: ["postId"],
    FanClipSent: ["postId", "round"],
    CreatorMark: ["userId", "postId", "kind"],
    PoolAnswer: ["askId", "userId"],
    PlayerBrought: ["gameId", "playerUserId"],
    PlayerCounted: ["gameId", "playerUserId"],
    CreatorHold: ["holdId"],
    CreatorHoldPlayer: ["holdId", "gameId", "playerUserId"],
    FanClipsOff: ["gameId"],
    GamePulse: ["gameId"],
    LiveStream: ["postId"],
    StreamsStopped: ["postId", "at"],
    PersonLimit: ["userId", "otherId", "kind"],
    FriendSettings: ["userId"],
    PageExtra: ["pageId"],
    InboxState: ["userId"],
    UpdateTell: ["updateId"],
    GamePullScan: ["pullId"],
    YourTurnRemoval: ["userId", "gameId"],
    ReviewVote: ["reviewId", "userId"],
    ReviewAnswer: ["reviewId"],
    PlayBeat: ["sessionId", "receivedAt", "id"],
    StaffMember: ["userId"],
    StaffTick: ["userId", "room"],
    StaffCodeApp: ["userId"],
    AiSpotCheck: ["aiCallId"],
    AiBudget: ["month"],
    BannedPhone: ["phoneHash"],
    PlayerStat: ["signalId", "userId"],
    PlayerEvent: ["signalId", "userId", "day"],
    GameStoreOff: ["gameId"],
    StaffSwitch: ["name"],
    StaffLookOver: ["recordId"],
    StaffPractice: ["userId", "caseRef"],
    LedgerPeriod: ["period"],
    PlayDayRun: ["day"],
    PoolRun: ["period"],
    SharePart: ["askId", "userId"],
    SplitShare: ["versionId", "userId"],
    PayoutPerson: ["userId"],
    MoneyHoldPart: ["holdId", "userId"],
    MoneyHoldCover: ["holdId"],
  };
  for (const table of TABLES) {
    const key = (keys[table] ?? ["id"]).map(column => `"${column}"`).join(", ");
    shot[table] = (
      await client.query(`SELECT json_build_array(xmin::text, row_to_json(t))::text AS data
      FROM "${table}" t ORDER BY ${key}`)
    ).rows.map(row => row.data);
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

const [caseReported, caseStruck, caseHeld] = CASE_PEOPLE.map(person => person.id) as [string, string, string];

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
        expect(user.id.startsWith("seed")).toBe(true);
        expect(user.name.startsWith("Test ")).toBe(true);
      }
      expect(user.email.endsWith(`@${TEST_EMAIL_DOMAIN}`)).toBe(true);
    }
    expect(
      (
        await db.query(`SELECT u."phoneNumber", a.id FROM "User" u LEFT JOIN "Account" a ON u.id=a."userId"
      WHERE u.id='ruken-custodian'`)
      ).rows,
    ).toEqual([{ phoneNumber: null, id: null }]);
    const makers = (await db.query(`SELECT DISTINCT "userId" FROM "MakerPage"`)).rows;
    expect(makers.length).toBeGreaterThanOrEqual(2);

    const games = (await db.query(`SELECT id, name, slug, state, "makerUserId" FROM "Game"`)).rows;
    expect(games.length).toBeGreaterThanOrEqual(3);
    for (const game of games) {
      expect(game.name.startsWith("Test ")).toBe(true);
      expect(game.slug.startsWith("test-")).toBe(true);
      expect(game.state).toBe(
        [...STUDIO_GAMES, ...STORE_GAMES, ...MONEY_GAMES].find(g => g.id === game.id)?.state ?? "live",
      );
      expect(makers.map(maker => maker.userId)).toContain(game.makerUserId);
    }
    expect(games.map(game => game.id).sort()).toEqual(
      [...GAMES, ...STUDIO_GAMES, ...STORE_GAMES, ...MONEY_GAMES].map(game => game.id).sort(),
    );
  }, 60_000);

  it("gives one game clips of both shapes, each with its size", async () => {
    const both = await db.query(`SELECT "gameId" FROM "GameClip" GROUP BY "gameId" HAVING count(DISTINCT shape) = 2`);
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
      expect(readdirSync(folder).sort()).toEqual(
        [...clip.ladder.map((size: number) => `${size}.mp4`), "facts.json", "poster.jpg"].sort(),
      );
    }
    expect((await db.query(`SELECT handle, listed, "photoKey" FROM "MakerPage" ORDER BY handle`)).rows).toEqual([
      { handle: "ruken", listed: false, photoKey: null },
      ...Array.from({ length: 23 }, (_, i) => ({ handle: "seed-fan-" + i, listed: true, photoKey: null })).sort(
        (a, b) => a.handle.localeCompare(b.handle),
      ),
      ...[...MOD_PEOPLE, ...CREATOR_PEOPLE]
        .map(({ handle, listed }) => ({ handle, listed, photoKey: null }))
        .sort((a, b) => a.handle.localeCompare(b.handle)),
      ...[...MONEY_PEOPLE, ...MONEY_PLAYERS]
        .map(({ handle, listed }) => ({ handle, listed, photoKey: null }))
        .sort((a, b) => a.handle.localeCompare(b.handle)),
      { handle: "test-moss", listed: false, photoKey: null },
      { handle: "test-pixel", listed: true, photoKey: PHOTO },
      ...[...MEMBERS, STAFF, ...STAFF_PEOPLE, WEEK_PERSON, ...STORE_PEOPLE, ...STORE_PLAYERS]
        .map(({ handle, listed }) => ({ handle, listed, photoKey: null }))
        .sort((a, b) => a.handle.localeCompare(b.handle)),
    ]);
  });

  it("provides eight scrypt sign-ins, two free memberships and one passed age check", async () => {
    const accounts = (
      await db.query(`SELECT u.id, "phoneNumber", "phoneNumberVerified", "countryCode",
      "adultOn"::text, "ageVerifiedAt", "ageCheckTier", a."providerId", a."accountId", a.password, p.handle
      FROM "User" u JOIN "Account" a ON a."userId"=u.id JOIN "MakerPage" p ON p."userId"=u.id`)
    ).rows;
    const eight = [...MEMBERS.slice(0, 3), ...MAKERS, STAFF, ...MEMBERS.slice(3)];
    const added = [
      ...STAFF_PEOPLE,
      ...MOD_PEOPLE,
      WEEK_PERSON,
      ...STORE_PEOPLE,
      ...MONEY_PEOPLE.slice(0, MONEY_LOGINS),
      ...CREATOR_PEOPLE,
    ];
    expect(eight).toHaveLength(8);
    expect(accounts).toHaveLength(eight.length + added.length);
    for (const [index, person] of [...eight, ...added].entries()) {
      const user = accounts.find(row => row.id === person.id);
      expect(user).toMatchObject({
        phoneNumber: `+1312555${String(101 + index).padStart(4, "0")}`,
        phoneNumberVerified: true,
        countryCode: "US",
        adultOn: person.adultOn,
        handle: person.handle,
        ageCheckTier: index === 0 ? "face" : null,
        providerId: "credential",
        accountId: person.id,
      });
      expect(Boolean(user.ageVerifiedAt)).toBe(index === 0);
      expect(await verifyPassword({ hash: user.password, password: FIXTURE_PASSWORD })).toBe(true);
    }
    expect((await db.query(`SELECT "userId", status, tier, provider FROM "AgeCheckAttempt"`)).rows).toEqual([
      { userId: "seed-member-one", status: "passed", tier: "face", provider: "fake" },
    ]);
    expect(
      (
        await db.query(`SELECT m."userId" FROM "PremiumMembership" m
      JOIN "MembershipStart" s ON s."userId"=m."userId" AND s."providerSubscriptionId"=m."providerSubscriptionId"
      JOIN "CheckoutIntent" c ON c.id=s."checkoutIntentId" AND c.state='completed'
      WHERE m."isBetaFree" AND m.provider='fake' AND m.state='active' AND m.plan='monthly' ORDER BY 1`)
      ).rows,
    ).toEqual([{ userId: "seed-member-one" }, { userId: "seed-member-three" }]);
    expect((await db.query('SELECT id FROM "MembershipPayment"')).rows).toEqual([]);
    expect((await db.query('SELECT "teenUserId", answer FROM "ParentAsk"')).rows).toEqual([
      { teenUserId: "seed-member-one", answer: "yes" },
    ]);
  }, 60_000);

  it("gives Pixel an agreement, a themed page, all link kinds and a synthetic GitHub connection", async () => {
    expect(
      (
        await db.query(`SELECT version, "themeId", "oneLine" FROM "MakerAgreement" JOIN "MakerPage" USING ("userId")
      WHERE "userId"='seed-maker-pixel'`)
      ).rows,
    ).toEqual([{ version: "5", themeId: 2, oneLine: "Small games for short breaks." }]);
    expect(
      (
        await db.query(`SELECT kind FROM "PageLink" l JOIN "MakerPage" p ON l."pageId"=p.id
      WHERE p."userId"='seed-maker-pixel' AND url LIKE 'https://%' ORDER BY position`)
      ).rows,
    ).toEqual([{ kind: "link" }, { kind: "game_elsewhere" }, { kind: "social" }]);
    expect(
      (
        await db.query(`SELECT "fullName" FROM "GitHubRepository" r JOIN "GitHubInstallation" i ON r."connectionId"=i.id
      WHERE "userId"='seed-maker-pixel' AND "accountLogin"='preview-maker' ORDER BY 1`)
      ).rows,
    ).toEqual([
      { fullName: "preview-maker/sample-game" },
      { fullName: "preview-maker/star-quest" },
      { fullName: "preview-maker/unfinished" },
    ]);
  });

  it("sets up the draft through clips, the queue, two fixes, a curator and reports", async () => {
    expect(
      (
        await db.query(
          `SELECT id, state FROM "Game" WHERE state <> 'live' AND "makerUserId"='seed-maker-pixel' ORDER BY id`,
        )
      ).rows,
    ).toEqual([
      { id: "seed-game-draft", state: "draft" },
      { id: "seed-game-off", state: "taken_off" },
      { id: "seed-game-sentback", state: "sent_back" },
      { id: "seed-game-waiting", state: "waiting" },
    ]);
    expect(
      (
        await db.query(`SELECT "oneLine", "repoFullName", "madeWith", about,
      (SELECT count(*)::int FROM "GamePicture" WHERE "gameId"=g.id) AS pictures,
      (SELECT count(*)::int FROM "GameClip" WHERE "gameId"=g.id AND "encodedAt" IS NOT NULL) AS clips
      FROM "Game" g WHERE id='seed-game-draft'`)
      ).rows,
    ).toEqual([
      {
        oneLine: "Catch the falling stars.",
        repoFullName: "preview-maker/sample-game",
        madeWith: "custom_web",
        about: null,
        pictures: 3,
        clips: 1,
      },
    ]);
    expect(
      (
        await db.query(`SELECT flags, "unlistedHosts", "saidOffline" FROM "Game" JOIN "GamePullScan" ON "pullId"="pendingPullId"
      WHERE id='seed-game-waiting' AND "pendingSince" IS NOT NULL`)
      ).rows,
    ).toEqual([
      { flags: ["unlisted_host", "offline_mismatch"], unlistedHosts: ["outside.example"], saidOffline: true },
    ]);
    expect((await db.query(`SELECT "userId", role FROM "StaffAssignment" ORDER BY "userId", role::text`)).rows).toEqual(
      [
        { userId: "seed-staff-fresh", role: "curator" },
        { userId: "seed-staff-help", role: "support" },
        { userId: "seed-staff-lead", role: "head_curator" },
        { userId: "seed-staff-lead", role: "moderator" },
        { userId: "seed-staff-money", role: "finance" },
        { userId: "seed-staff-new", role: "curator" },
        { userId: "seed-staff-one", role: "curator" },
        { userId: "seed-staff-owner", role: "owner" },
        { userId: "seed-staff-reader", role: "support" },
        { userId: WEEK_PERSON.id, role: "curator" },
      ],
    );
    expect(
      (
        await db.query(`SELECT part FROM "GameReviewPart" p JOIN "GameReview" r ON r.id=p."reviewId" JOIN "Game" g ON g.id=r."gameId"
      WHERE g.id='seed-game-sentback' AND r."staffUserId"='seed-staff-one' AND decision='sent_back'
        AND cardinality("toFix")=2 AND part=ANY("toFix") ORDER BY part`)
      ).rows,
    ).toEqual([{ part: "about" }, { part: "pictures" }]);
    expect(
      (
        await db.query(`SELECT "userId" FROM "GameReport" JOIN "Game" ON "gameId"="Game".id
      WHERE "userId" <> "makerUserId" ORDER BY 1`)
      ).rows,
    ).toEqual([{ userId: "seed-member-one" }, { userId: "seed-member-two" }]);
    expect(
      (await db.query(`SELECT "userId", "pageUserId" FROM "PageReport" ORDER BY "userId" COLLATE "C"`)).rows,
    ).toEqual([
      { userId: "seed-member-one", pageUserId: "seed-maker-pixel" },
      { userId: "seed-mod-reporter-one", pageUserId: "seed-mod-reported" },
      { userId: "seed-mod-reporter-three", pageUserId: "seed-mod-reported" },
      { userId: "seed-mod-reporter-two", pageUserId: "seed-mod-reported" },
      { userId: caseHeld, pageUserId: caseReported },
      { userId: caseStruck, pageUserId: caseReported },
    ]);
  });

  it("matches every pull to its file and scan, and keeps answers and held changes valid", async () => {
    const uploads = new Map<string, Uint8Array>();
    await uploadSamples(async (_, key, file) => {
      uploads.set(key, new Uint8Array(readFileSync(file)));
    });
    const rows = (
      await db.query(`SELECT g.*, p.id AS pull, p."totalBytes", p."fileCount", f.path, f.bytes, f."contentType", s.flags,
      g."contentMarks"::text[] AS marks FROM "Game" g JOIN "GamePull" p ON p."gameId"=g.id
      JOIN "GameFile" f ON f."pullId"=p.id JOIN "GamePullScan" s ON s."pullId"=p.id`)
    ).rows;
    expect(rows.map(row => row.id).sort()).toEqual(
      [...GAMES, ...STUDIO_GAMES, ...STORE_GAMES, ...MONEY_GAMES].map(game => game.id).sort(),
    );
    for (const row of rows) {
      expect(row).toMatchObject({
        playsOn: "phone_and_computer",
        path: "index.html",
        fileCount: 1,
        bytes: Number(row.totalBytes),
        contentType: "text/html; charset=utf-8",
        marks: row.ageRating === "age_18" ? ["sex_or_nudity"] : [],
      });
      const contents = uploads.get(`files/${row.publicId}/${row.pull}/index.html`);
      expect(contents).toEqual(previewFile(row.repoFullName).bytes);
      expect(contents?.length).toBe(row.bytes);
      if (row.state !== "live") continue;
      expect(row.ageRating).toBe(row.id === "seed-game-night" ? "age_18" : "age_3");
      expect(row).toMatchObject({
        livePullId: row.pull,
        serverAreas: ["anywhere"],
        goodToKnow: ["one_hand"],
        playsOffline: true,
        madeWith: "custom_web",
        flags: [],
      });
      expect(Object.keys(row.contentAnswers)).toHaveLength(8);
    }
    expect(rows.find(row => row.id === "seed-game-soon")).toMatchObject({
      state: "live",
      releasedAt: new Date("2027-06-01T17:00:00Z"),
      playtestAsking: true,
      marks: [],
      flags: [],
    });
    expect(
      (await db.query(`SELECT "userId", state FROM "Playtester" WHERE "gameId"='seed-game-soon' ORDER BY "userId"`))
        .rows,
    ).toEqual([
      { userId: "seed-member-one", state: "asked" },
      { userId: "seed-member-two", state: "in" },
    ]);
    const styled = rows.filter(row => row.look);
    expect(styled).toMatchObject([{ look: { set: 253, order: [0, 1, 2, 3], font: "plain" } }]);
    expect(uploads.get(styled[0].bannerKey)?.length).toBeGreaterThan(0);
    expect(rows.filter(row => row.heldAnswers)).toMatchObject([
      { state: "live", heldAnswers: { about: expect.any(String) } },
    ]);
  });

  it("matches every game's pictures and playable file to the uploaded objects", async () => {
    const uploads = new Map<string, number>();
    await uploadSamples(async (_, key, file) => {
      uploads.set(key, readFileSync(file).length);
    });
    for (const game of [
      ...GAMES,
      ...[...STUDIO_GAMES, ...STORE_GAMES, ...MONEY_GAMES].filter(game => game.state === "live"),
    ]) {
      const row = (
        await db.query(
          `SELECT g.*, p."totalBytes" FROM "Game" g JOIN "GamePull" p ON g."livePullId"=p.id
        WHERE g.id=$1`,
          [game.id],
        )
      ).rows[0];
      expect(uploads.get(`files/${game.publicId}/${game.pullId}/index.html`)).toBe(Number(row.totalBytes));
      expect(row.releasedAt).toBeInstanceOf(Date);
      for (const field of ["about", "controls", "playerModes", "languages", "genres", "moods"])
        expect(row[field].length).toBeGreaterThan(0);
      const pictures = (await db.query(`SELECT * FROM "GamePicture" WHERE "gameId"=$1 ORDER BY position`, [game.id]))
        .rows;
      expect(pictures.map(p => p.position)).toEqual([0, 1, 2]);
      for (const picture of pictures) {
        expect(picture.key.startsWith(`pictures/${game.publicId}/`)).toBe(true);
        expect(uploads.get(picture.key)).toBe(picture.bytes);
        expect(picture.alt.length).toBeGreaterThan(0);
      }
      const posts = (await db.query(`SELECT "pictureKey" FROM "GameUpdate" WHERE "gameId"=$1`, [game.id])).rows;
      expect(posts).toHaveLength(game.id === HELD_CLIP.gameId ? 3 : 2);
      for (const post of posts) expect(pictures.map(p => p.key)).toContain(post.pictureKey);
      expect(
        (await db.query(`SELECT code FROM "GameAchievement" WHERE "gameId"=$1 AND NOT retired`, [game.id])).rows,
      ).toHaveLength(3);
    }
  });

  it("seeds all five upright positions and holds a wide clip and an update for review", async () => {
    const positions = await db.query(
      `SELECT position FROM "GameClip" WHERE "gameId"=$1 AND shape='upright' ORDER BY position`,
      [HELD_CLIP.gameId],
    );
    expect(positions.rows.map(row => row.position)).toEqual([0, 1, 2, 3, 4]);
    expect((await db.query('SELECT key FROM "GameHeldClip"')).rows).toEqual([{ key: HELD_CLIP.key }]);
    expect((await db.query('SELECT id FROM "GameUpdate" WHERE waiting')).rows).toEqual([{ id: "seed-update-waiting" }]);
  });

  it("counts the eleven plays from attentive beats and has a separate open invitation", async () => {
    const sessions = (await db.query('SELECT * FROM "PlaySession" ORDER BY "userId", "gameId"')).rows;
    const played = [];
    for (const session of sessions) {
      const beats = (await db.query('SELECT * FROM "PlayBeat" WHERE "sessionId"=$1', [session.id])).rows;
      const time = countedMs(
        session.startedAt.getTime(),
        beats.map(b => ({ atMs: b.receivedAt.getTime(), attentive: b.attentive })),
      );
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
    expect(
      (
        await db.query(`SELECT "gameId" FROM "Playtester" p JOIN "Game" g ON g.id=p."gameId"
      WHERE p."userId"='seed-member-one' AND p.via='invite' AND p.state='in' AND g.state='live'
        AND g."playtestAsking" AND g.id <> 'seed-game-soon'`)
      ).rows,
    ).toHaveLength(1);
  });

  it("seeds both directions of limits, a second page of followers and filtered activity", async () => {
    const limits = await db.query(`SELECT "userId", "otherId", kind FROM "PersonLimit" ORDER BY "userId", kind`);
    expect(limits.rows).toEqual([
      { userId: "seed-fan-0", otherId: "seed-member-one", kind: "block" },
      { userId: "seed-member-one", otherId: "seed-member-four", kind: "block" },
      { userId: "seed-member-one", otherId: "seed-maker-pixel", kind: "mute" },
      { userId: "seed-member-one", otherId: "seed-member-three", kind: "restrict" },
    ]);
    expect(
      (
        await db.query(`SELECT t."replyCount", r."madeAt" = t."lastReplyAt" AS latest
      FROM "Talk" t JOIN "TalkReply" r ON r."talkId"=t.id
      JOIN "PersonLimit" l ON l."userId"=t."userId" AND l."otherId"=r."userId"
      WHERE l.kind='restrict'`)
      ).rows,
    ).toEqual([{ replyCount: 1, latest: true }]);
    expect((await db.query(`SELECT * FROM "MakerFollow" WHERE "makerId"='seed-member-two'`)).rows).toHaveLength(25);
    expect(
      (
        await db.query(`SELECT hidden, retired FROM "PlayerAchievement" p JOIN "GameAchievement" g
      ON g.id=p."achievementId" ORDER BY p."earnedAt"`)
      ).rows,
    ).toEqual([
      { hidden: false, retired: true },
      { hidden: false, retired: false },
      { hidden: true, retired: false },
    ]);
    expect(
      (
        await db.query(`SELECT "showPlaying", "showPlayed", "showEarned" FROM "FriendSettings"
      WHERE "userId"='seed-member-two'`)
      ).rows,
    ).toEqual([{ showPlaying: true, showPlayed: true, showEarned: false }]);
    expect((await db.query(`SELECT "bannerKey", cardinality(sections) AS shown FROM "PageExtra"`)).rows).toEqual([
      { bannerKey: "pages/banners/5eed00000000face.png", shown: 4 },
    ]);
  });

  it("seeds both inbox groups, a second page, grouped votes and the help cases", async () => {
    const counts = (
      await db.query(`SELECT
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
      FROM "InboxState" WHERE "userId"='seed-member-one'`)
    ).rows;
    expect(counts).toEqual([
      {
        outcomes: 21,
        votes: 12,
        hidden: 1,
        reports: 2,
        fixed: 1,
        open: 6,
        leaving: 1,
        tells: 1,
        newer: true,
        earlier: true,
      },
    ]);
  });

  it("gives each job one account, with only the new Checkers' calls looked over", async () => {
    expect(
      (
        await db.query(`SELECT "userId", job, "aloneAt" IS NOT NULL AS alone, "endedAt" IS NOT NULL AS ended
      FROM "StaffMember" ORDER BY "userId"`)
      ).rows,
    ).toEqual([
      { userId: "seed-staff-fresh", job: "checker", alone: true, ended: false },
      { userId: "seed-staff-help", job: "help", alone: true, ended: false },
      { userId: "seed-staff-lead", job: "lead", alone: true, ended: false },
      { userId: "seed-staff-left", job: "checker", alone: true, ended: true },
      { userId: "seed-staff-money", job: "money", alone: true, ended: false },
      { userId: "seed-staff-new", job: "checker", alone: false, ended: false },
      { userId: "seed-staff-one", job: "checker", alone: true, ended: false },
      { userId: "seed-staff-owner", job: "owner", alone: true, ended: false },
      { userId: "seed-staff-reader", job: "read_only", alone: true, ended: false },
      { userId: WEEK_PERSON.id, job: "checker", alone: false, ended: false },
    ]);
    expect((await db.query(`SELECT "userId", room FROM "StaffTick"`)).rows).toEqual([
      { userId: "seed-staff-help", room: "record" },
    ]);
    for (const id of ["seed-staff-new", WEEK_PERSON.id])
      expect(
        (
          await db.query(
            `SELECT l."recordId" IS NOT NULL AS looked FROM "StaffRecord" r
      LEFT JOIN "StaffLookOver" l ON l."recordId"=r.id WHERE r."actorId"=$1 ORDER BY r.at`,
            [id],
          )
        ).rows,
      ).toEqual([{ looked: true }, { looked: false }]);
    expect((await db.query(`SELECT DISTINCT "userId" FROM "StaffPractice"`)).rows).toEqual([
      { userId: "seed-staff-new" },
    ]);
  });

  it("seals one known code-app secret to each account that has set up, and bans one number by its hash", async () => {
    const apps = (
      await db.query(`SELECT "userId", sealed, iv, "confirmedAt" IS NOT NULL AS confirmed
      FROM "StaffCodeApp" ORDER BY "userId"`)
    ).rows;
    expect(apps.map(app => app.userId)).toEqual([
      "seed-staff-help",
      "seed-staff-lead",
      "seed-staff-money",
      "seed-staff-new",
      "seed-staff-one",
      "seed-staff-owner",
      "seed-staff-reader",
      WEEK_PERSON.id,
    ]);
    for (const { userId, sealed, iv, confirmed } of apps) {
      expect(confirmed).toBe(true);
      expect(
        await open(staffSealKey(PREVIEW_SECRET), userId, { sealed: new Uint8Array(sealed), iv: new Uint8Array(iv) }),
      ).toEqual(CODE_APP_SECRET);
    }
    const { phoneNumber } = MOD_PEOPLE.find(person => person.id === "seed-mod-gone")!;
    expect((await db.query(`SELECT "phoneHash" FROM "BannedPhone"`)).rows).toEqual([
      { phoneHash: createHmac("sha256", bannedPhoneKey(PREVIEW_SECRET)).update(phoneNumber).digest("hex") },
    ]);
  });

  it("seeds something to decide in each moderation queue, and each decision already made", async () => {
    expect(
      (
        await db.query(`SELECT "userId", kind, until - "fromAt" = interval '7 days' AS week,
      (SELECT count(*)::int FROM "AccountStrike" s WHERE s."userId"=h."userId") AS strikes,
      "strikeId" = (SELECT id FROM "AccountStrike" s WHERE s."userId"=h."userId" ORDER BY "givenAt" DESC LIMIT 1) AS latest
      FROM "AccountHold" h WHERE "liftedAt" IS NULL AND (until IS NULL OR until > now()) ORDER BY "userId" COLLATE "C"`)
      ).rows,
    ).toEqual([
      { userId: "seed-mod-gone", kind: "for_good", week: null, strikes: 0, latest: null },
      { userId: "seed-mod-held", kind: "days", week: true, strikes: 2, latest: true },
      { userId: caseHeld, kind: "days", week: true, strikes: 1, latest: true },
      { userId: moneyId("greta"), kind: "for_good", week: null, strikes: 0, latest: null },
    ]);
    expect(
      (
        await db.query(`SELECT "pageUserId", p.listed FROM "PageTakedown" t JOIN "MakerPage" p ON p."userId"=t."pageUserId"
      WHERE "liftedAt" IS NULL`)
      ).rows,
    ).toEqual([{ pageUserId: "seed-mod-down", listed: false }]);
    expect((await db.query(`SELECT "userId", kind, studio FROM "ModerationNotice" ORDER BY "userId"`)).rows).toEqual([
      { userId: "seed-mod-down", kind: "page_taken_down", studio: false },
      { userId: "seed-mod-reporter-one", kind: "page_report_taken_down", studio: false },
    ]);
    expect(
      (await db.query(`SELECT kind, state FROM "MediaCheck" WHERE "ownerId"='seed-mod-media' ORDER BY kind, state`))
        .rows,
    ).toEqual([
      { kind: "photo", state: "held" },
      { kind: "photo", state: "refused" },
      { kind: "banner", state: "held" },
      { kind: "link", state: "shown" },
      { kind: "link", state: "held" },
    ]);
    expect(
      (
        await db.query(`SELECT count(*)::int AS links FROM "MediaCheck" m JOIN "PageLink" l ON l.id=m.key
      WHERE m.kind='link'`)
      ).rows,
    ).toEqual([{ links: 2 }]);
    expect(
      (
        await db.query(`SELECT r."hiddenAt" IS NOT NULL AS hidden, r."hiddenById", h.id IS NOT NULL AS held, c.verdict, c.sure
      FROM "PlayerReview" r JOIN "AiCall" c ON c."subjectId"=r.id
      LEFT JOIN "HeldPost" h ON h."postId"=r.id AND h."aiCallId"=c.id AND h."decidedAt" IS NULL
      WHERE r."gameId"='seed-mod-game' ORDER BY c.sure DESC`)
      ).rows,
    ).toEqual([
      { hidden: true, hiddenById: null, held: true, verdict: "no", sure: 97 },
      { hidden: false, hiddenById: null, held: false, verdict: "unsure", sure: 40 },
    ]);
    for (const { words, verdict, sure } of (
      await db.query(`SELECT words, verdict, sure FROM "AiCall" c
      JOIN (SELECT id, words FROM "PlayerReview" UNION SELECT id, words FROM "HelpMessage") post ON post.id=c."subjectId"`)
    ).rows)
      expect(await createFakeDecisions().decide({ purpose: "post", rule: "", text: words })).toMatchObject({
        verdict,
        sure,
      });
    expect(
      (
        await db.query(`SELECT r."userId" AS writer, p."userId" AS reporter FROM "ReviewReport" p
      JOIN "PlayerReview" r ON r.id=p."reviewId" WHERE r."gameId"='seed-mod-game'`)
      ).rows,
    ).toEqual([{ writer: "seed-mod-writer", reporter: "seed-mod-reporter-one" }]);
    expect(
      (
        await db.query(`SELECT a."userId", a."subjectKind", a.decision, t.id IS NOT NULL OR s.id IS NOT NULL AS known FROM "Appeal" a
      LEFT JOIN "PageTakedown" t ON t.id=a."subjectId" AND t."pageUserId"=a."userId"
      LEFT JOIN "AccountStrike" s ON s.id=a."subjectId" AND s."userId"=a."userId" ORDER BY 1`)
      ).rows,
    ).toEqual([
      { userId: "seed-mod-down", subjectKind: "page", decision: null, known: true },
      { userId: "seed-mod-strike", subjectKind: "strike", decision: "kept", known: true },
    ]);
    expect(
      (
        await db.query(`SELECT r."userId" AS reporter, m."userId" AS writer, m."fromMaker" FROM "HelpReport" r
      JOIN "HelpMessage" m ON m.id=r."messageId" JOIN "HelpThread" t ON t.id=m."threadId" WHERE t."gameId"='seed-mod-game'`)
      ).rows,
    ).toEqual([{ reporter: "seed-mod-maker", writer: "seed-mod-writer", fromMaker: false }]);
  });

  it("seeds a line of each kind, four spot checks to do, a month's limit and no switch off", async () => {
    expect((await db.query(`SELECT DISTINCT actor::text FROM "StaffRecord" ORDER BY 1`)).rows).toEqual([
      { actor: "ai" },
      { actor: "person" },
      { actor: "system" },
    ]);
    expect(
      (
        await db.query(
          `SELECT count(*)::int AS lines FROM "StaffRecord" WHERE action IN ('sign_in', 'account.details')`,
        )
      ).rows,
    ).toEqual([{ lines: 2 }]);
    // The answer was given when the seed ran, so its week is the one before that moment's.
    expect(
      (
        await db.query(`SELECT count(*)::int AS calls, count(s."aiCallId")::int AS checked,
      count(DISTINCT date_trunc('week', c.at AT TIME ZONE 'America/Chicago'))::int AS weeks,
      bool_and(s.week = date_trunc('week', c.at AT TIME ZONE 'America/Chicago')::date) AS same,
      bool_and(s.week = date_trunc('week', s.at AT TIME ZONE 'America/Chicago')::date - 7) AS last
      FROM "AiCall" c LEFT JOIN "AiSpotCheck" s ON s."aiCallId"=c.id WHERE c.port='decisions'`)
      ).rows,
    ).toEqual([{ calls: 5, checked: 1, weeks: 1, same: true, last: true }]);
    expect(
      (
        await db.query(`SELECT r."madeAt" < p."madeAt" AND p."madeAt" < c.at AS "inOrder",
      r."hiddenAt" = c.at AND h."hiddenAt" = c.at AS "hiddenThen" FROM "HeldPost" h JOIN "AiCall" c ON c.id=h."aiCallId"
      JOIN "PlayerReview" r ON r.id=h."postId" JOIN "ReviewReport" p ON p."reviewId"=r.id`)
      ).rows,
    ).toEqual([{ inOrder: true, hiddenThen: true }]);
    expect(
      (
        await db.query(`SELECT "changedById", "spentMicros"::int AS spent, "limitMicros" > 0 AS open FROM "AiBudget"
      WHERE month = date_trunc('month', now() AT TIME ZONE 'America/Chicago')::date`)
      ).rows,
    ).toEqual([{ changedById: "seed-staff-owner", spent: 0, open: true }]);
    expect((await db.query(`SELECT name, off FROM "StaffSwitch"`)).rows).toEqual([
      { name: "ai_game_check", off: false },
    ]);
    expect(
      (await db.query(`SELECT kind, "subjectId" FROM "StaffAsk" WHERE answer IS NULL ORDER BY kind`)).rows,
    ).toEqual([
      { kind: "ban", subjectId: "seed-mod-held" },
      { kind: "money_give_back", subjectId: moneyId("dispute") },
      { kind: "refund", subjectId: caseReported },
    ]);
    // Money's yes sends back a payment the preview's refunds know, and only a second refund asks.
    const { payload } = (await db.query(`SELECT payload FROM "StaffAsk" WHERE kind='refund'`)).rows[0];
    expect(
      (
        await db.query(
          `SELECT c.id AS payment, c.cents, 'asked' AS reason FROM "MembershipCharge" c WHERE c."userId"=$1 AND c.provider='fake'
      AND NOT EXISTS (SELECT 1 FROM "MembershipRefund" r WHERE r."chargeId"=c.id)`,
          [caseReported],
        )
      ).rows,
    ).toEqual([payload]);
    expect(
      (await db.query(`SELECT action FROM "StaffRecord" WHERE "subjectId"=$1 ORDER BY at`, [caseReported])).rows,
    ).toEqual([{ action: "refund.done" }, { action: "refund.ask" }]);
    expect(
      (
        await db.query(`SELECT s.state, c.port FROM "StaffHowToSuggestion" s JOIN "StaffHowTo" p ON p.id=s."pageId"
      JOIN "AiCall" c ON c.id=s."aiCallId"`)
      ).rows,
    ).toEqual([{ state: "open", port: "writer" }]);
  });

  it("hangs no staff or moderation row off anyone seeded before Slice 8", async () => {
    const before = [...MEMBERS, ...MAKERS, STAFF].map(person => person.id);
    const slice8 = TABLES.slice(TABLES.indexOf("StaffMember"));
    for (const table of slice8) {
      const named = first[table]!.filter(row => before.some(id => row.includes(id)));
      expect(named, table).toHaveLength(table === "StaffMember" || table === "StaffCodeApp" ? 1 : 0);
    }
    for (const id of [...GAMES.slice(0, -1), ...STUDIO_GAMES].map(game => game.id))
      for (const table of slice8)
        expect(
          first[table]!.some(row => row.includes(id)),
          table,
        ).toBe(false);
  });

  it("gives the store something of each kind, all of it on people and games of its own", async () => {
    const before = [...MEMBERS, ...MAKERS, STAFF, ...GAMES, ...STUDIO_GAMES].map(({ id }) => id);
    for (const table of STORE_TABLES)
      expect(
        first[table]!.some(row => before.some(id => row.includes(id))),
        table,
      ).toBe(false);
    expect(
      (
        await db.query(`SELECT code, kind::text, "offAt" IS NOT NULL AS off, "lastDay" < now() AS over, g.state::text AS game
      FROM "GameExtra" e JOIN "Game" g ON g.id=e."gameId" WHERE g.id LIKE 'seed-store-%' ORDER BY e."gameId", e.position`)
      ).rows,
    ).toEqual([
      { code: "season-2-pass", kind: "pass", off: false, over: false, game: "live" },
      { code: "frog-island", kind: "keep", off: false, over: null, game: "live" },
      { code: "party-hats", kind: "keep", off: false, over: null, game: "live" },
      { code: "rain-levels", kind: "keep", off: true, over: null, game: "live" },
      { code: "season-1-pass", kind: "pass", off: false, over: true, game: "live" },
      { code: "night-track", kind: "keep", off: false, over: null, game: "taken_off" },
      { code: "lane-lights", kind: "keep", off: false, over: null, game: "live" },
    ]);
    // A change has a higher version than what it replaces, or an old page would buy at the new price.
    expect(
      (
        await db.query(`SELECT d.code, d.state::text, d.version > e.version AS higher, d."priceCents" <> e."priceCents" AS price
      FROM "ExtraDraft" d LEFT JOIN "GameExtra" e ON e.id=d."extraId" ORDER BY d.code`)
      ).rows,
    ).toEqual([
      { code: "gold-frog", state: "sent_back", higher: null, price: null },
      { code: "party-hats", state: "waiting", higher: true, price: true },
      { code: "pond-music", state: "draft", higher: null, price: null },
      { code: "sky-levels", state: "waiting", higher: null, price: null },
    ]);
    expect(
      (
        await db.query(`SELECT c.decision::text FROM "ListingCheck" c JOIN "ExtraDraft" d ON d.id=c."listingId" AND d.version=c.version
      WHERE d.state='sent_back'`)
      ).rows,
    ).toEqual([{ decision: "sent_back" }]);
    expect(
      (
        await db.query(`SELECT c.decision::text FROM "ListingCheck" c JOIN "AchievementDraft" d ON d.id=c."listingId" AND d.version=c.version
      WHERE d.state='sent_back'`)
      ).rows,
    ).toEqual([{ decision: "sent_back" }]);
    // One waits, one came back, one isn't finished, and one changes an achievement of the same game that players can earn.
    expect(
      (
        await db.query(`SELECT d.code, d.state::text, d.description IS NOT NULL AS how, a.code AS live, d.description <> a.description AS changed
      FROM "AchievementDraft" d LEFT JOIN "GameAchievement" a ON a.id=d."achievementId" AND a."gameId"=d."gameId" AND NOT a.retired ORDER BY d.code`)
      ).rows,
    ).toEqual([
      { code: "dry-feet", state: "waiting", how: true, live: null, changed: null },
      { code: "first-over", state: "sent_back", how: true, live: null, changed: null },
      { code: "five", state: "draft", how: true, live: "five", changed: true },
      { code: "lily-hopper", state: "draft", how: false, live: null, changed: null },
    ]);
    expect(
      (
        await db.query(`SELECT p."userId", e.code, p."priceCents" = e."priceCents" AND c."priceCents" = e."priceCents" AS price,
      p."makerUserId" = g."makerUserId" AS maker, c.state::text
      FROM "ExtraPurchase" p JOIN "GameExtra" e ON e.id=p."extraId" AND e."gameId"=p."gameId" JOIN "Game" g ON g.id=p."gameId"
      JOIN "ExtraCheckout" c ON c.id=p."checkoutId" AND c."userId"=p."userId" AND c."extraId"=e.id
      WHERE g.id LIKE 'seed-store-%' ORDER BY p."boughtAt"`)
      ).rows,
    ).toEqual([
      { userId: STORE_PEOPLE[1]!.id, code: "night-track", price: true, maker: true, state: "paid" },
      { userId: STORE_PEOPLE[1]!.id, code: "frog-island", price: true, maker: true, state: "paid" },
      { userId: STORE_PEOPLE[2]!.id, code: "lane-lights", price: true, maker: true, state: "paid" },
    ]);
    // Ruken turned one store off, and it has a buyer. One payment in a store that is open was never answered.
    expect(
      (
        await db.query(`SELECT o."gameId", g.state::text, count(p.id)::int AS bought FROM "GameStoreOff" o JOIN "Game" g ON g.id=o."gameId"
      LEFT JOIN "ExtraPurchase" p ON p."gameId"=g.id GROUP BY o."gameId", g.state`)
      ).rows,
    ).toEqual([{ gameId: "seed-store-race", state: "live", bought: 1 }]);
    expect(
      (
        await db.query(`SELECT c."userId", e.code, c."priceCents" = e."priceCents" AND c."extraVersion" = e.version AS now, e."offAt" AS off
      FROM "ExtraCheckout" c JOIN "GameExtra" e ON e.id=c."extraId" WHERE c.state='paying'`)
      ).rows,
    ).toEqual([{ userId: STORE_PEOPLE[3]!.id, code: "party-hats", now: true, off: null }]);
    expect(
      (
        await db.query(`SELECT s.code, s.kind::text, s.stopped, count(DISTINCT t."userId")::int AS stats, count(DISTINCT e."userId")::int AS events
      FROM "GameSignal" s LEFT JOIN "PlayerStat" t ON t."signalId"=s.id LEFT JOIN "PlayerEvent" e ON e."signalId"=s.id
      GROUP BY s.id ORDER BY s."gameId", s.kind`)
      ).rows,
    ).toEqual([
      { code: "best-time", kind: "stat", stopped: false, stats: 12, events: 0 },
      { code: "level-3-done", kind: "event", stopped: false, stats: 0, events: 12 },
      { code: "top-speed", kind: "stat", stopped: true, stats: 12, events: 0 },
      { code: "race-won", kind: "event", stopped: false, stats: 0, events: 3 },
    ]);
  });

  it("shows only pictures that a signed-out person may load", async () => {
    // The rule of `pictureAccess` in games/repository.ts: the live game whose key it is publishes the picture.
    expect(
      (
        await db.query(`SELECT count(*)::int AS pictures, count(p.id)::int AS public
      FROM (SELECT "gameId", "pictureKey" FROM "GameExtra" UNION ALL SELECT "gameId", "pictureKey" FROM "ExtraDraft") x
      LEFT JOIN "GamePicture" p ON p."gameId"=x."gameId" AND p.key=x."pictureKey"
        AND EXISTS (SELECT 1 FROM "Game" g WHERE g.id=p."gameId" AND g.state='live' AND split_part(p.key, '/', 2)=g."publicId")
      WHERE x."pictureKey" IS NOT NULL`)
      ).rows,
    ).toEqual([{ pictures: 9, public: 9 }]);
  });

  it("has one member who pays, one who cancelled and one who got the money back, and nothing that runs out", async () => {
    expect(
      (
        await db.query(`SELECT m."userId", m.state::text, r.cents = c.cents AS refunded, m."cancelAt" = m."currentPeriodEnd" AS cancelled
      FROM "MembershipCharge" c JOIN "PremiumMembership" m ON m."userId"=c."userId" AND NOT m."isBetaFree"
      LEFT JOIN "MembershipRefund" r ON r."chargeId"=c.id AND r."userId"=c."userId" WHERE m."userId" NOT LIKE 'seed-money-player-%' ORDER BY m.state`)
      ).rows,
    ).toEqual([
      { userId: STORE_PEOPLE[1]!.id, state: "active", refunded: null, cancelled: null },
      { userId: STORE_PEOPLE[2]!.id, state: "canceling", refunded: null, cancelled: true },
      { userId: STORE_PEOPLE[3]!.id, state: "ended", refunded: true, cancelled: null },
    ]);
    expect(
      (
        await db.query(`SELECT code FROM (SELECT code, "lastDay"::timestamptz AS ends FROM "GameExtra"
      UNION ALL SELECT code, "lastDay" FROM "ExtraDraft" UNION ALL SELECT id, "periodEnd" FROM "MembershipCharge" WHERE "userId" NOT LIKE 'seed-money-player-%'
      UNION ALL SELECT id, "currentPeriodEnd" FROM "PremiumMembership" WHERE NOT "isBetaFree" AND "userId" NOT LIKE 'seed-money-player-%') x WHERE ends < '2099-01-01'`)
      ).rows,
    ).toEqual([{ code: "season-1-pass" }]);
  });

  it("keeps every ledger month in the past and balances every entry", async () => {
    expect((await db.query(`SELECT period, state::text FROM "LedgerPeriod" ORDER BY period`)).rows).toEqual([
      { period: "2026-08", state: "final" },
      { period: "2026-09", state: "final" },
      { period: "2026-10", state: "closed" },
      { period: "2026-11", state: "open" },
    ]);
    expect(
      (
        await db.query(
          `SELECT period FROM "LedgerPeriod" WHERE period >= to_char(now() AT TIME ZONE 'America/Chicago', 'YYYY-MM')`,
        )
      ).rows,
    ).toEqual([]);
    expect(
      (await db.query(`SELECT "entryId" FROM "JournalLine" GROUP BY "entryId" HAVING sum(amount) <> 0`)).rows,
    ).toEqual([]);
    expect(
      (
        await db.query(
          `SELECT count(*)::int AS bare FROM "JournalEntry" e WHERE NOT EXISTS (SELECT 1 FROM "JournalLine" l WHERE l."entryId"=e.id)`,
        )
      ).rows,
    ).toEqual([{ bare: 0 }]);
    // Every date of the money is behind us, or so far ahead that it never comes.
    expect(
      (
        await db.query(`SELECT x.what FROM (SELECT 'way' AS what, "addedAt" AS at FROM "PayoutWay" UNION ALL SELECT 'dispute', "respondBy" FROM "MoneyDispute"
      UNION ALL SELECT 'paid', at FROM "MoneyIn" UNION ALL SELECT 'ask', "askedAt" FROM "ShareAsk" UNION ALL SELECT 'played', day FROM "PlayDay"
      UNION ALL SELECT 'pool', "askedAt" FROM "PoolAsk" UNION ALL SELECT 'hold', at FROM "MoneyHold"
      UNION ALL SELECT 'brought', at FROM "PlayerBrought" UNION ALL SELECT 'counted', at FROM "PlayerCounted") x
      WHERE x.at >= '2026-12-01T00:00:00Z' AND x.at < '2099-01-01T00:00:00Z'`)
      ).rows,
    ).toEqual([]);
    // October's sales and memberships wait to be shared.
    const accounts = Object.fromEntries(
      (
        await db.query(
          `SELECT account, sum(amount)::int AS cents FROM "JournalLine" GROUP BY account HAVING sum(amount) <> 0`,
        )
      ).rows.map(({ account, cents }) => [account, cents]),
    );
    expect(accounts).toMatchObject({
      "studios:2026-10": -11_340,
      "pool:premium:2026-10": -2350,
      "payouts:sending": -4445,
      "bank:disputed": 1999,
      "platform:drawn": 10_000,
      [`held:${moneyId("holdcomet")}`]: -452,
    });
    const owed = (code: string) => 0 - (accounts[`maker:${moneyId(code)}:payable`] ?? 0);
    expect(
      Object.fromEntries(
        MONEY_PEOPLE.map(({ handle }) => handle.slice("test-money-".length)).map(code => [code, owed(code)]),
      ),
    ).toEqual({
      lantern: 8090,
      wilhelmina: 5394,
      kite: 3059,
      harbor: 2749,
      acorn: -362,
      pebble: 0,
      ansel: 1375,
      bartholomew: 1375,
      cleo: 1374,
      dorian: 1374,
      esme: 1374,
      florian: 1374,
      greta: 1100,
      hugo: 1099,
      ines: 550,
      juniper: 0,
      koa: 2650,
      linnea: 2648,
    });
  });

  it("has a membership for each player who paid, over with the last days they paid for, or when the money went back", async () => {
    const rows = (
      await db.query(`SELECT m."userId", m.state::text, m."currentPeriodEnd" = max(c."periodEnd") AS last, m."cancelAt" = m."currentPeriodEnd" AS cancelled, m."cancelAt" = min(r.at) AS back,
        m."providerSubscriptionId" = s."providerSubscriptionId" AS same
      FROM "PremiumMembership" m JOIN "MembershipStart" s ON s."userId"=m."userId" JOIN "MembershipCharge" c ON c."userId"=m."userId" LEFT JOIN "MembershipRefund" r ON r."chargeId"=c.id
      WHERE m."userId" LIKE 'seed-money-player-%' GROUP BY m.id, s.id ORDER BY 1`)
    ).rows;
    expect(rows).toEqual(
      [1, 2, 3, 4, 5, 6].map(n => ({
        userId: "seed-money-player-" + n,
        state: "ended",
        last: true,
        cancelled: n !== 2,
        back: n === 2 ? true : null,
        same: true,
      })),
    );
  });

  it("asks in the shapes the staff's rooms write: a fix, two paydays, of which August's list has the hash of a real one, two final months with their check, money to give back that waits for a yes, and Ruken's own bank and cash-out", async () => {
    const asks = (
      await db.query(
        `SELECT kind, "subjectKind", "subjectId", payload, "askedById", answer::text, "answeredById", "doneAlone" FROM "StaffAsk" WHERE kind LIKE 'money%' ORDER BY "askedAt", id`,
      )
    ).rows;
    const both = { askedById: "seed-staff-money", answer: "yes", answeredById: "seed-staff-owner", doneAlone: false };
    const checks = (await db.query(`SELECT id, period, "oursCents"::int AS cents FROM "MonthCheck" ORDER BY period`))
      .rows as { id: string; period: string; cents: number }[];
    const final = ({ id, period, cents }: (typeof checks)[number]) => ({
      ...both,
      kind: "money_final",
      subjectKind: "month",
      subjectId: period,
      payload: {
        id,
        agrees: true,
        differences: [],
        oursCents: cents,
        theirsCents: cents,
        waitingCents: 0,
        waitingBackCents: 0,
        goneCents: 0,
        backCents: 0,
        waitingPayments: [],
        waitingRefunds: [],
        gone: [],
        back: [],
        first: [],
      },
    });
    expect(checks.map(({ period }) => period)).toEqual(["2026-08", "2026-09"]);
    const [{ buyer }] = (
      await db.query(
        `SELECT p."userId" AS buyer FROM "MoneyDispute" d JOIN "MoneyIn" m ON m.id=d."moneyInId" JOIN "ExtraPurchase" p ON p.id=m."sourceId"`,
      )
    ).rows;
    expect(asks).toEqual([
      final(checks[0]!),
      { ...both, kind: "money_payday", subjectKind: "payday", subjectId: "2026-09-15", payload: { first: [] } },
      {
        ...both,
        kind: "money_fix",
        subjectKind: "money_fix",
        subjectId: "fix-" + moneyId("acorn"),
        payload: {
          makerUserId: moneyId("acorn"),
          cents: -1000,
          about: "2026-08",
          says: "We paid you for a sale in August that was only a test.",
          first: [moneyId("acorn")],
        },
      },
      final(checks[1]!),
      { ...both, kind: "money_payday", subjectKind: "payday", subjectId: "2026-10-15", payload: { first: [] } },
      {
        ...both,
        answer: null,
        answeredById: null,
        kind: "money_give_back",
        subjectKind: "dispute",
        subjectId: moneyId("dispute"),
        payload: { cents: 1999, first: [buyer, moneyId("kite")] },
      },
      // An answered ask keeps no more of a bank than its last four.
      {
        ...both,
        askedById: "seed-staff-owner",
        answeredById: "seed-staff-money",
        kind: "money_way",
        subjectKind: "ruken_way",
        subjectId: "bank",
        payload: { last4: "7781", first: [] },
      },
      {
        ...both,
        kind: "money_cash_out",
        subjectKind: "cash_out",
        subjectId: "ruken",
        payload: { cents: 10_000, first: [] },
      },
    ]);
    // Each that was answered has its two lines in the record, the ask before the yes, as the staff's rooms keep them. The one that waits has its first, and September's payday was stopped after its yes.
    const lines = (
      await db.query(
        `SELECT "actorId", job::text, action, room, "subjectId", why, detail FROM "StaffRecord" WHERE room = 'money' ORDER BY at, id`,
      )
    ).rows;
    const by = (
      ask: (typeof asks)[number],
      done: string,
      detail: object | null = null,
      asked: object | null = null,
    ) => [
      {
        actorId: "seed-staff-money",
        job: "money",
        action: "ask.make",
        room: "money",
        subjectId: ask.subjectId,
        why: ask === asks[4] ? "September's pay." : whys[ask.kind],
        detail: asked,
      },
      {
        actorId: "seed-staff-owner",
        job: "owner",
        action: done,
        room: "money",
        subjectId: ask.subjectId,
        why: null,
        detail,
      },
    ];
    const whys: Record<string, string> = {
      money_final: "It agrees with Coinflow.",
      money_payday: "August's pay.",
      money_fix: "A test sale was paid.",
      money_give_back: "The card's owner never made this payment.",
      money_cash_out: "Ruken's own share.",
    };
    expect(lines).toEqual([
      ...by(asks[0], "month.final", { check: checks[0]!.id }),
      ...by(asks[1], "payday.approve"),
      ...by(asks[2], "money.fix", { cents: -1000 }, { cents: -1000 }),
      ...by(asks[3], "month.final", { check: checks[1]!.id }),
      ...by(asks[4], "payday.approve"),
      {
        actorId: "seed-staff-money",
        job: "money",
        action: "payday.stop",
        room: "money",
        subjectId: "2026-10-15",
        why: "One bank said no. We look at that first.",
        detail: { leftOut: 2, sending: 0 },
      },
      by(asks[5], "", null, { cents: 1999 })[0]!,
      {
        actorId: "seed-staff-owner",
        job: "owner",
        action: "ask.make",
        room: "money",
        subjectId: "bank",
        why: "Where Ruken's money goes.",
        detail: null,
      },
      {
        actorId: "seed-staff-money",
        job: "money",
        action: "cash_out.way",
        room: "money",
        subjectId: "bank",
        why: null,
        detail: null,
      },
      {
        actorId: "seed-staff-owner",
        job: "owner",
        action: "cash_out.keep",
        room: "money",
        subjectId: "ruken",
        why: null,
        detail: { costs: 3000, back: 2000 },
      },
      ...by(asks[7], "cash_out.approve", { cents: 10_000 }, { cents: 10_000 }),
    ]);
    // The month, and then who, how much and which way: what H2's list is made of.
    const list = ["2026-08", `["${moneyId("kite")}",4445,"${moneyId("waykite")}"]`].join("\n");
    expect((await db.query(`SELECT "listHash" FROM "PayRun" WHERE period='2026-08'`)).rows).toEqual([
      { listHash: createHash("sha256").update(list).digest("hex") },
    ]);
    const [{ holdId }] = (await db.query('SELECT "holdId" FROM "CreatorHold"')).rows;
    expect(
      (
        await db.query(
          `SELECT "idempotencyKey" AS key, kind::text, period FROM "JournalEntry" WHERE "idempotencyKey" LIKE 'hold:%' OR "idempotencyKey" LIKE $1 ORDER BY period, 1`,
          [`payout:${moneyId("payoutkite")}:%`],
        )
      ).rows,
    ).toEqual([
      { key: `payout:${moneyId("payoutkite")}:start`, kind: "transfer", period: "2026-09" },
      { key: `hold:${moneyId("holdcomet")}`, kind: "correction", period: "2026-10" },
      { key: `hold:${holdId}`, kind: "correction", period: "2026-11" },
    ]);
  });

  it("gives each studio a statement of both final months, with every kind of line the store and the pool make", async () => {
    const rows = (await db.query(`SELECT "makerUserId", period, document, "totalsHash" FROM "Statement"`)).rows;
    const read = new Map(rows.map(row => [`${row.period} ${row.makerUserId}`, readStatement(row)])),
      of = (period: string, code: string) => read.get(`${period} ${moneyId(code)}`)!;
    const totals = (period: string) =>
      ["lantern", "kite", "harbor", "acorn", "juniper"].map(code => of(period, code).cents);
    expect([rows.length, totals("2026-08"), totals("2026-09")]).toEqual([
      10,
      [7252, 4445, 7591, 638, 4014],
      [6684, 3059, 6153, -1000, 4014],
    ]);
    expect(of("2026-08", "lantern").lines.find(line => line.key === "creators")).toMatchObject({
      cents: -224,
      creators: { percent: 10 },
    });
    const september = of("2026-09", "lantern"),
      comet = "seed-money-comet",
      lantern = "seed-money-lantern";
    expect(september.people).toEqual([
      { userId: moneyId("lantern"), percent: 60, cents: 4010 },
      { userId: moneyId("wilhelmina"), percent: 40, cents: 2674 },
    ]);
    expect(
      september.lines.map(({ key, cents }) => [key.split(":")[0] === "fan-back" ? "fan-back" : key, cents]),
    ).toEqual([
      [`sales:${comet}`, 5997],
      [`fees:${comet}`, -264],
      [`ruken:${comet}`, -1719],
      [`sales:${lantern}`, 2997],
      [`fees:${lantern}`, -177],
      [`ruken:${lantern}`, -846],
      [`pool:${comet}`, 452],
      [`pool:${lantern}`, 244],
      ["fans", 235],
      ["fan-back", -235],
    ]);
    expect(of("2026-09", "harbor").people).toHaveLength(10);
    expect(of("2026-09", "acorn").lines).toEqual([
      {
        key: `fix:${moneyId("askfix")}`,
        cents: -1000,
        says: "We paid you for a sale in August that was only a test.",
        aboutPeriod: toMonth("2026-08"),
      },
    ]);
  });

  it("has someone for each thing that can stand between a person and their pay, now and in years, and nobody's bank is a real one", async () => {
    const ways = (await db.query(`SELECT * FROM "PayoutWay"`)).rows;
    const states = async (month: string, today: string) =>
      Object.fromEntries(
        (
          await db.query(
            `SELECT u.id, u."adultOn" > $1::date AS young,
      EXISTS (SELECT 1 FROM "AccountHold" h WHERE h."userId"=u.id AND h."liftedAt" IS NULL AND (h.until IS NULL OR h.until > $1::date)) AS held,
      EXISTS (SELECT 1 FROM "Payout" p WHERE p."userId"=u.id AND p.state='sending') AS sending,
      (SELECT coalesce(-sum(amount), 0)::text FROM "JournalLine" WHERE account='maker:' || u.id || ':payable') AS owed, p."check"::text, p.tax::text
      FROM "User" u LEFT JOIN "PayoutPerson" p ON p."userId"=u.id WHERE u.id = ANY($2)`,
            [today, MONEY_PEOPLE.map(({ id }) => id)],
          )
        ).rows.map(({ id, young, held, sending, owed, check, tax }) => [
          id,
          payState(
            {
              off: false,
              onHold: held,
              inFlight: sending,
              owedCents: BigInt(owed),
              under18: young,
              ways: ways.filter(({ userId }) => userId === id),
              check: check ?? "none",
              tax: tax ?? "none",
              leaving: false,
              refusedTwice: false,
            },
            toMonth(month),
          ),
        ]),
      );
    const now = await states("2026-10", "2026-11-15");
    expect(now).toEqual(
      Object.fromEntries(
        Object.entries({
          lantern: "ready",
          wilhelmina: "ready",
          kite: "in-flight",
          harbor: "no-way",
          acorn: "owes",
          pebble: "nothing",
          ansel: "bank-no",
          bartholomew: "confirm",
          cleo: "checking",
          dorian: "check-no",
          esme: "tax",
          florian: "next-time",
          greta: "suspended",
          hugo: "under-18",
          ines: "small",
          juniper: "nothing",
          koa: "bank-no",
          linnea: "bank-no",
        }).map(([code, state]) => [moneyId(code), state]),
      ),
    );
    // `pay-no` takes two lists that refused someone for more than their bank, and no list here did.
    expect([...new Set([...Object.values(now), "off", "pay-no"])].sort()).toEqual([...PAY_STATES].sort());
    expect(await states("2040-10", "2040-11-15")).toEqual(now);
    for (const { kind, token, address } of ways)
      expect(kind === "bank" ? token : address).toMatch(kind === "bank" ? /^fake-bank:/ : /^0x5eed0{20}/);
    // A page takes 40 letters.
    expect(Math.max(...MONEY_PEOPLE.map(({ name }) => name.length))).toBe(40);
  });

  it("has one dispute to answer, one held part, one payout nobody can find, one ask about shares and one question about a statement", async () => {
    expect(
      (
        await db.query(
          `SELECT d.state::text, d.cents, d."feeCents", m."gameId", m."cents" AS paid FROM "MoneyDispute" d JOIN "MoneyIn" m ON m.id=d."moneyInId"`,
        )
      ).rows,
    ).toEqual([{ state: "open", cents: 1999, feeCents: 1500, gameId: "seed-money-kite", paid: 1999 }]);
    expect(
      (
        await db.query(
          `SELECT h.state::text, h.period, h."gameId", h.cents, c.cents AS covered, array_agg(p.cents ORDER BY p.cents) AS parts FROM "MoneyHold" h JOIN "MoneyHoldPart" p ON p."holdId"=h.id JOIN "MoneyHoldCover" c ON c."holdId"=h.id GROUP BY h.id, c.cents`,
        )
      ).rows,
    ).toEqual([
      { state: "held", period: "2026-09", gameId: "seed-money-comet", cents: 452, covered: 452, parts: [181, 271] },
    ]);
    expect(
      (
        await db.query(`SELECT p.state::text, p."userId", p.cents, r.state::text AS run, r."startsOn"::text AS day, (SELECT array_agg(c.answer ORDER BY c.at) FROM "PayoutCall" c WHERE c."payoutId"=p.id) AS answers
      FROM "Payout" p JOIN "PayRun" r ON r.id=p."runId" WHERE r.period='2026-08'`)
      ).rows,
    ).toEqual([
      {
        state: "sending",
        userId: moneyId("kite"),
        cents: 4445,
        run: "approved",
        day: "2026-09-15",
        answers: ["asking", "seen"],
      },
    ]);
    expect((await db.query(`SELECT "studioUserId", state::text FROM "ShareAsk" ORDER BY "askedAt"`)).rows).toEqual([
      { studioUserId: moneyId("lantern"), state: "agreed" },
      { studioUserId: moneyId("harbor"), state: "agreed" },
      { studioUserId: moneyId("harbor"), state: "agreed" },
      { studioUserId: moneyId("juniper"), state: "agreed" },
      { studioUserId: moneyId("kite"), state: "open" },
    ]);
    expect(
      (
        await db.query(
          `SELECT q."userId", q."lineKey" AS line, q."answeredAt" AS answered, s.period FROM "StatementQuestion" q JOIN "Statement" s ON s.id=q."statementId"`,
        )
      ).rows,
    ).toEqual([{ userId: moneyId("harbor"), line: "pool:seed-money-harbor", answered: null, period: "2026-09" }]);
  });

  it("stopped September's payday half way: one was paid, one was refused, one came back, and whoever is left can be on a new list", async () => {
    const rows = (
      await db.query(`SELECT p.id, p."userId", p.state::text, p.cents, p."sentCents" AS sent, p.reason, p."providerId" AS number, w."refusedAt" IS NOT NULL AS marked, (SELECT array_agg(c.answer ORDER BY c.at) FROM "PayoutCall" c WHERE c."payoutId"=p.id) AS answers,
      (SELECT array_agg(substr(e."idempotencyKey", length(p.id) + 9)) FROM "JournalEntry" e WHERE e."idempotencyKey" LIKE 'payout:' || p.id || ':%') AS keys
      FROM "Payout" p JOIN "PayRun" r ON r.id=p."runId" JOIN "PayoutWay" w ON w.id=p."wayId" WHERE r.period='2026-09'`)
    ).rows as { id: string; userId: string; keys: string[] | null }[];
    const of = (code: string) => {
      const { id, keys, ...row } = rows.find(({ userId }) => userId === moneyId(code))!;
      return { row, number: "fake:payout:" + id, keys: [...(keys ?? [])].sort() };
    };
    const went = (code: string, cents: number) => ({ cents, sent: cents, number: of(code).number });
    expect(rows).toHaveLength(5);
    expect(of("juniper")).toMatchObject({
      row: {
        ...went("juniper", 2730),
        state: "paid",
        reason: null,
        marked: false,
        answers: ["asking", "sent:" + of("juniper").number, "paid"],
      },
      keys: ["cost", "sent", "start"],
    });
    expect(of("koa")).toMatchObject({
      row: {
        cents: 2650,
        sent: 2650,
        number: null,
        state: "failed",
        reason: "bank",
        marked: true,
        answers: ["asking", "refused:bank"],
      },
      keys: ["refused", "start"],
    });
    expect(of("linnea")).toMatchObject({
      row: {
        ...went("linnea", 2648),
        state: "returned",
        reason: "bank",
        marked: true,
        answers: ["asking", "sent:" + of("linnea").number, "returned"],
      },
      keys: ["cost", "returned:1", "sent", "start"],
    });
    for (const code of ["lantern", "wilhelmina"])
      expect(of(code)).toMatchObject({
        row: { sent: null, number: null, state: "left_out", reason: "stopped", marked: false, answers: null },
        keys: [],
      });
    expect(
      (
        await db.query(
          `SELECT state::text, count, "startsOn"::text AS day, "createdById" AS by FROM "PayRun" WHERE period='2026-09'`,
        )
      ).rows,
    ).toEqual([{ state: "stopped", count: 5, day: "2026-10-15", by: "seed-staff-money" }]);
  });

  it("cashed out some of Ruken's own share once, to a made-up bank, and it arrived", async () => {
    expect(
      (
        await db.query(`SELECT p.state::text, p."userId", p."sentCents" AS sent, p."providerId" = 'fake:payout:' || p.id AS number, r.state::text AS run, r."startsOn"::text AS day, w.kind::text AS kind, w.token, w.last4,
      (SELECT array_agg(split_part(c.answer, ':', 1) ORDER BY c.at) FROM "PayoutCall" c WHERE c."payoutId"=p.id) AS answers,
      (SELECT array_agg(substr(e."idempotencyKey", length(p.id) + 9) || ' ' || e.period ORDER BY e."idempotencyKey") FROM "JournalEntry" e WHERE e."idempotencyKey" LIKE 'payout:' || p.id || ':%') AS keys
      FROM "Payout" p JOIN "PayRun" r ON r.id=p."runId" JOIN "RukenWay" w ON w.id=p."wayId" WHERE r.kind='ruken'`)
      ).rows,
    ).toEqual([
      {
        state: "paid",
        userId: null,
        sent: 10_000,
        number: true,
        run: "done",
        day: "2026-10-23",
        kind: "bank",
        token: "fake-bank:ruken",
        last4: "7781",
        answers: ["asking", "sent", "paid"],
        keys: ["cost 2026-10", "sent 2026-10", "start 2026-10"],
      },
    ]);
  });

  it("shares Lantern's 10% between the clip and stream, holds Reed's part and leaves the new split unanswered", async () => {
    const studioUserId = moneyId("lantern"),
      gameId = "seed-money-lantern",
      period = "2026-08";
    const [fern, reed] = CREATOR_PEOPLE.map(person => person.id);
    expect((await db.query(`SELECT "studioUserId", "fromPeriod", percent, clips FROM "PoolVersion"`)).rows).toEqual([
      { studioUserId, fromPeriod: period, percent: 10, clips: 50 },
    ]);
    expect(
      (
        await db.query(`SELECT a."studioUserId", a.percent, a.clips, b."userId", b.answer
      FROM "PoolAsk" a JOIN "PoolAnswer" b ON b."askId"=a.id WHERE a.state='open' ORDER BY b."userId"`)
      ).rows,
    ).toEqual([
      { studioUserId, percent: 10, clips: 70, userId: studioUserId, answer: "yes" },
      { studioUserId, percent: 10, clips: 70, userId: moneyId("wilhelmina"), answer: null },
    ]);
    const counted = (
      await db.query(`SELECT p.period, p."creatorUserId", p."playerUserId", p."gameId", p."studioUserId", p.kind, p.cents
      FROM "PlayerCounted" p JOIN "PlayerBrought" b USING ("gameId", "playerUserId", "postId")
      JOIN "LedgerPeriod" l USING (period) WHERE l.state='final' ORDER BY p.kind`)
    ).rows;
    expect(counted).toEqual([
      {
        period,
        creatorUserId: fern,
        playerUserId: MONEY_PLAYERS[0]!.id,
        gameId,
        studioUserId,
        kind: "clip",
        cents: 112,
      },
      {
        period,
        creatorUserId: reed,
        playerUserId: MONEY_PLAYERS[4]!.id,
        gameId,
        studioUserId,
        kind: "stream",
        cents: 112,
      },
    ]);
    const statements = (
      await db.query(
        `SELECT s.*, -l.amount::int AS credit FROM "CreatorStatement" s
      JOIN "JournalEntry" e ON e."idempotencyKey"='creators:' || s.period || ':' || $1
      JOIN "JournalLine" l ON l."entryId"=e.id AND l."makerUserId"=s."creatorUserId" ORDER BY s."creatorUserId"`,
        [studioUserId],
      )
    ).rows;
    expect(statements).toHaveLength(2);
    for (const [i, row] of statements.entries()) {
      const { creatorUserId, kind, cents } = counted[i];
      const document = {
        creatorUserId,
        month: period,
        cents,
        lines: [{ key: `${kind}s:${studioUserId}:${gameId}`, studioUserId, gameId, cents, players: "few" }],
      };
      expect(row).toMatchObject({ creatorUserId, period, credit: cents, totalsHash: hashOf(document) });
      expect(row.document).toEqual(document);
    }
    expect(
      (
        await db.query(`SELECT h.state, h.period, h."studioUserId" AS creator, c."studioUserId", p."gameId", p."playerUserId",
      h.cents, p.cents AS part, l.amount::int AS held FROM "MoneyHold" h JOIN "CreatorHold" c ON c."holdId"=h.id
      JOIN "CreatorHoldPlayer" p ON p."holdId"=h.id JOIN "JournalLine" l ON l.account='held:' || h.id`)
      ).rows,
    ).toEqual([
      {
        state: "held",
        period,
        creator: reed,
        studioUserId,
        gameId,
        playerUserId: MONEY_PLAYERS[4]!.id,
        cents: 112,
        part: 112,
        held: -112,
      },
    ]);
  });

  it("has two adult creators, one aged 15 and all eight clip states outside a lock", async () => {
    const people = CREATOR_PEOPLE.map(person => person.id);
    expect(
      (await db.query(`SELECT "adultOn"::text AS day FROM "User" WHERE id = ANY($1) ORDER BY 1`, [people])).rows,
    ).toEqual([{ day: "2000-01-01" }, { day: "2000-01-01" }, { day: "2029-10-01" }]);
    const clips = (
      await db.query(`SELECT p.*, c.*, s.at AS sent FROM "CreatorPost" p JOIN "FanClip" c ON c."postId"=p.id
      LEFT JOIN "FanClipSent" s ON s."postId"=p.id AND s.round=c.round WHERE p.kind='clip' ORDER BY p.state::text`)
    ).rows;
    expect(clips.map(row => row.state)).toEqual([
      "deleted",
      "draft",
      "failed",
      "making",
      "sent_back",
      "shown",
      "taken_down",
      "waiting",
    ]);
    expect(new Set(clips.map(row => row.creatorUserId))).toEqual(new Set(people));
    const uploads = new Map<string, Buffer>();
    await uploadSamples(async (_, key, file) => {
      if (key.startsWith("fan/")) uploads.set(key, readFileSync(file));
    });
    for (const clip of clips) {
      const root = `fan/${clip.id}/${clip.round}/`;
      expect(clip.gameId).toBe("seed-money-lantern");
      expect(clip.round).toBe(clip.state === "deleted" ? 0 : 1);
      expect(clip.sent).toEqual(clip.sentAt);
      expect(Boolean(clip.sentAt)).toBe(!["draft", "deleted"].includes(clip.state));
      if (clip.round) expect(uploads.get(root + "original.mp4")?.length).toBe(clip.bytes);
      const facts = uploads.get(root + "mp4/original/facts.json");
      expect(Boolean(facts)).toBe(Boolean(clip.encodedAt));
      if (facts) {
        const { width, height, durationMs, sizes } = clip;
        expect(JSON.parse(facts.toString())).toMatchObject({ width, height, durationMs, sizes });
      }
    }
    expect(
      (
        await db.query(`SELECT m.kind::text FROM "CreatorMark" m JOIN "CreatorPost" p ON p.id=m."postId"
      WHERE p.state='shown' AND m."userId" <> p."creatorUserId" ORDER BY 1`)
      ).rows,
    ).toEqual([{ kind: "like" }, { kind: "repost" }, { kind: "save" }]);
    expect((await db.query('SELECT "gameId" FROM "FanClipsOff"')).rows).toEqual([{ gameId: "seed-money-comet" }]);
    expect((await db.query('SELECT "gameId" FROM "GamePulse"')).rows).toEqual([{ gameId: "seed-money-lantern" }]);
  });

  it("leaves both channels linked and offline, with one stop and no live post", async () => {
    const streams = (
      await db.query(`SELECT p.id, p.state, c.id AS channel, c.place, c."placeUserId", t.at IS NOT NULL AS stopped
      FROM "CreatorChannel" c JOIN "LiveStream" s ON s."channelId"=c.id JOIN "CreatorPost" p ON p.id=s."postId"
      LEFT JOIN "StreamsStopped" t ON t."postId"=p.id AND t."endedAt" IS NULL
      WHERE c."unlinkedAt" IS NULL AND s."endedAt" IS NOT NULL AND s.title IS NULL AND s.watching IS NULL ORDER BY c.place`)
    ).rows;
    expect(streams.map(row => [row.place, row.state, row.stopped])).toEqual([
      ["kick", "taken_down", true],
      ["twitch", "ended", false],
    ]);
    expect((await db.query(`SELECT id FROM "CreatorPost" WHERE state IN ('live','locked')`)).rows).toEqual([]);
    for (const row of streams) {
      expect(match(row.id) && match(row.channel)).toBe(true);
      const fake = fakeStreams(row.place, "https://example.test", at("2027-02-01T12:00:00Z"));
      expect((await fake.live([row.placeUserId])).get(row.placeUserId)).toBe("not-live");
    }
  });

  it("preserves every row including updatedAt when it runs again", async () => {
    run("pnpm", ["seed:preview"]);
    const second = await snapshot();
    expect(second).toEqual(first);
    for (const table of TABLES) expect(second[table]!.length).toBeGreaterThan(0);
  }, 60_000);

  it(
    "preserves a deleted draft, a removed mark, a changed switch and a pool answer on a shared preview",
    () =>
      inOwn(async prisma => {
        await seed(prisma);
        const draft = FAN_CLIPS.find(clip => clip.state === "draft")!;
        expect(await unchangedClips(prisma)).toHaveLength(7);
        await prisma.creatorPost.update({ where: { id: draft.id }, data: { state: "deleted" } });
        await prisma.creatorMark.deleteMany({ where: { kind: "save" } });
        await prisma.gamePulse.delete({ where: { gameId: "seed-money-lantern" } });
        const askId = POOL_ASKS.openId,
          userId = moneyId("wilhelmina"),
          answered = "2026-11-13T18:00:00Z";
        expect(
          await asRequest(prisma as unknown as AppClient, () => answerPool(askId, userId, "no", at(answered))),
        ).toBe("open");
        await seed(prisma);
        expect(await prisma.poolAnswer.findUniqueOrThrow({ where: { askId_userId: { askId, userId } } })).toMatchObject(
          { answer: "no", answeredAt: new Date(answered) },
        );
        const clips = await unchangedClips(prisma);
        expect(clips).toHaveLength(6);
        const keys: string[] = [];
        await uploadSamples(async (_, key) => {
          keys.push(key);
        }, clips);
        expect(keys.some(key => key.startsWith(`fan/${draft.id}/`))).toBe(false);
        expect(await prisma.creatorMark.count()).toBe(2);
        expect(await prisma.gamePulse.count()).toBe(0);
      }),
    120_000,
  );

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
      const pull = await prisma.gamePull.create({
        data: {
          id: pullId,
          gameId: id,
          commitSha,
          fileCount: 1,
          totalBytes: 1024n,
          connectHosts: [],
          pulledAt: new Date(0),
        },
      });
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
    await db.query(
      `UPDATE "MakerPage" SET "photoKey"=NULL, listed=true, "themeId"=0, "oneLine"=''
      WHERE "userId" <> ALL($1)`,
      [[...STAFF_PEOPLE, ...MOD_PEOPLE, WEEK_PERSON].map(person => person.id)],
    );
    await db.query(
      `UPDATE "User" SET "phoneNumber"=NULL, "countryCode"=NULL, "adultOn"=NULL WHERE id='seed-maker-pixel'`,
    );
    await db.query(`UPDATE "Game" SET about=NULL, controls='{gamepad}', "releasedAt"=NULL,
      "serverAreas"='{}', "goodToKnow"='{}', "madeWith"=NULL, "contentAnswers"=NULL, "playsOffline"=NULL,
      look=NULL, "bannerKey"=NULL, "heldAnswers"=NULL, "repoFullName"='ruken-test/sample-game',
      "ageRating"=CASE WHEN "ageRating"='age_3' THEN 'age_7' ELSE "ageRating" END,
      "contentMarks"=CASE WHEN "ageRating"='age_18' THEN '{none}'::"ContentMark"[] ELSE "contentMarks" END`);
    run("pnpm", ["seed:preview"]);
    const upgraded = await snapshot();
    for (const table of ["MakerPage", "GameClip", "User", "Game"]) {
      const values = (rows: string[]) =>
        rows.map(row => {
          const [, data] = JSON.parse(row);
          delete data.updatedAt;
          return data;
        });
      expect(values(upgraded[table]!)).toEqual(values(first[table]!));
    }
    run("pnpm", ["seed:preview"]);
    expect(await snapshot()).toEqual(upgraded);
  }, 60_000);

  it(
    "takes a seeded number off a preview visitor, after the checks, and off nobody else",
    () =>
      inOwn(async (prisma, client) => {
        const add = (id: string, email: string, phoneNumber: string) =>
          prisma.user.create({
            data: {
              id,
              name: id,
              email,
              phoneNumber,
              phoneNumberVerified: true,
              phoneConfirmedAt: new Date("2026-12-20T12:00:00Z"),
            },
          });
        await add("new-number", "a@preview.ruken.invalid", "+13125550123");
        await add("old-number", "b@preview.ruken.invalid", "+13125550101");
        await add("other-number", "c@preview.ruken.invalid", "+13125550190");
        await add("other-domain", `d@${TEST_EMAIL_DOMAIN}`, "+13125550191");
        await add("real", "dana@real.test", "+13125550192");
        const people = async () =>
          (
            await client.query(`SELECT * FROM "User" WHERE id NOT LIKE 'seed%' AND id NOT IN ('real', 'ruken-custodian')
      ORDER BY id`)
          ).rows;
        const before = await people();
        await expect(seed(prisma)).rejects.toThrow("not marked as test data");
        expect(await people()).toEqual(before);

        await prisma.user.delete({ where: { id: "real" } });
        await seed(prisma);
        const freed = {
          phoneNumber: null,
          phoneNumberVerified: false,
          phoneConfirmedAt: null,
          updatedAt: expect.any(Date),
        };
        expect(await people()).toEqual(
          before.map(row => (row.id === "new-number" || row.id === "old-number" ? { ...row, ...freed } : row)),
        );
        const numbers = await prisma.user.findMany({
          where: { phoneNumber: { in: ["+13125550101", "+13125550123"] } },
          orderBy: { id: "asc" },
        });
        expect(numbers.map(user => user.id)).toEqual(["seed-member-one", "seed-mod-held"]);
        expect(await prisma.staffMember.count()).toBe(STAFF_PEOPLE.length + 2);
      }),
    120_000,
  );

  it(
    "undoes no decision staff made since the last run",
    () =>
      inOwn(async (prisma, client) => {
        await seed(prisma);
        const again = async () => {
          const decided = await snapshot(client);
          await seed(prisma);
          expect(await snapshot(client)).toEqual(decided);
        };
        const changed = async (sql: string) => {
          expect((await client.query(sql)).rowCount, sql).toBeGreaterThan(0);
        };

        // Left up: the reports go, and only the record says why.
        await changed(`DELETE FROM "PageReport" WHERE "pageUserId"='seed-mod-reported'`);
        // Lifted: the page is up again.
        await changed(
          `UPDATE "PageTakedown" SET "liftedAt"=now(), "liftedById"='seed-staff-owner' WHERE "pageUserId"='seed-mod-down'`,
        );
        await changed(`UPDATE "MakerPage" SET listed=true WHERE "userId"='seed-mod-down'`);
        // The team: two people taken off, one put back, a job changed, a tick taken away and a code app reset.
        await changed(
          `UPDATE "StaffMember" SET "endedAt"=now() WHERE "userId" IN ('seed-staff-one', 'seed-staff-new')`,
        );
        await changed(
          `DELETE FROM "StaffAssignment" WHERE "userId" IN ('seed-staff-one', 'seed-staff-new', 'seed-staff-reader')`,
        );
        await changed(`UPDATE "StaffMember" SET "endedAt"=NULL, "endedWhy"=NULL WHERE "userId"='seed-staff-left'`);
        await changed(`UPDATE "StaffMember" SET job='money' WHERE "userId"='seed-staff-reader'`);
        await changed(`DELETE FROM "StaffTick"`);
        await changed(`DELETE FROM "StaffCodeApp" WHERE "userId" IN ('seed-staff-one', 'seed-staff-lead')`);
        // Held things: a post put back, a picture let in, a link kept out, and the reports on two posts closed.
        await changed(
          `UPDATE "PlayerReview" SET "hiddenAt"=NULL, "hiddenReason"=NULL WHERE "gameId"='seed-mod-game' AND "hiddenAt" IS NOT NULL`,
        );
        await changed(`UPDATE "HeldPost" SET decision='put_back', "decidedAt"=now(), "decidedById"='seed-staff-lead'`);
        await changed(`DELETE FROM "ReviewReport" WHERE "userId"='seed-mod-reporter-one'`);
        await changed(`DELETE FROM "HelpReport" WHERE "userId"='seed-mod-maker'`);
        await changed(`UPDATE "MakerPage" SET "photoKey"=(SELECT key FROM "MediaCheck" WHERE kind='photo' AND state='held')
      WHERE "userId"='seed-mod-media'`);
        await changed(`UPDATE "MediaCheck" SET state='shown' WHERE kind='photo' AND state='held'`);
        await changed(
          `DELETE FROM "PageLink" WHERE id=(SELECT key FROM "MediaCheck" WHERE kind='link' AND state='held')`,
        );
        await changed(`UPDATE "MediaCheck" SET state='refused' WHERE kind='link' AND state='held'`);
        // Standing: everyone let back in, the asks that waited answered, an appeal decided, and the notices swept.
        await changed(`UPDATE "AccountHold" SET "liftedAt"=now(), "liftedById"='seed-staff-owner'`);
        await changed(`UPDATE "AccountStrike" SET "liftedAt"=now(), "liftedById"='seed-staff-owner'`);
        await changed(`DELETE FROM "BannedPhone"`);
        await changed(`DELETE FROM "ModerationNotice"`);
        await changed(
          `UPDATE "StaffAsk" SET answer='no', "answeredById"='seed-staff-owner', "answeredAt"=now() WHERE answer IS NULL`,
        );
        await changed(
          `UPDATE "Appeal" SET decision='changed', "decidedById"='seed-staff-owner', "decidedAt"=now() WHERE decision IS NULL`,
        );
        // The desk: a switch off, a new limit, a suggestion taken and its page rewritten.
        await changed(`UPDATE "StaffSwitch" SET off=true, why='It broke.'`);
        await changed(`UPDATE "AiBudget" SET "limitMicros"=1, "spentMicros"=1`);
        await changed(`UPDATE "StaffHowToSuggestion" SET state='taken'`);
        await changed(`UPDATE "StaffHowTo" SET body='Ask the Lead.', slug='held-things' WHERE slug='held'`);
        await changed(`UPDATE "Game" SET state='taken_down', "livePullId"=NULL WHERE id='seed-mod-game'`);
        // The store: what waited was accepted, an extra went out of the store, a store was turned on again, a payment was answered
        // and a member cancelled.
        await changed(`DELETE FROM "ExtraDraft" WHERE state='waiting'`);
        await changed(`DELETE FROM "AchievementDraft"`);
        await changed(`UPDATE "GameExtra" SET "offAt"=now(), version=2 WHERE code='party-hats'`);
        await changed(`DELETE FROM "GameStoreOff"`);
        await changed(`UPDATE "ExtraCheckout" SET state='closed' WHERE state='paying'`);
        await changed(`UPDATE "PremiumMembership" SET state='canceling' WHERE state='active' AND NOT "isBetaFree"`);
        await again();

        // Taken down: the page is off the lists and its reports are closed.
        await prisma.pageReport.create({
          data: {
            userId: "seed-mod-reporter-one",
            pageUserId: "seed-mod-reported",
            reason: "scam",
            madeAt: new Date(),
            changedAt: new Date(),
          },
        });
        await again();
        await changed(
          `INSERT INTO "PageTakedown" (id, "pageUserId", reason, "byId", at) VALUES ('taken', 'seed-mod-reported', 'scam', 'seed-staff-lead', now())`,
        );
        await changed(`UPDATE "MakerPage" SET listed=false WHERE "userId"='seed-mod-reported'`);
        await changed(`DELETE FROM "PageReport" WHERE "pageUserId"='seed-mod-reported'`);
        await again();
      }),
    180_000,
  );

  it(
    "renews the spot checks and the 7 days in a later week, once, and nothing else",
    () =>
      inOwn(async (prisma, client) => {
        await seed(prisma, false, at("2026-12-22T18:00:00Z"));
        const start = await snapshot(client);
        // The same week again, and then two weeks and a new month later.
        await seed(prisma, false, at("2026-12-27T18:00:00Z"));
        expect(await snapshot(client)).toEqual(start);
        await seed(prisma, false, at("2027-01-05T18:00:00Z"));
        const later = await snapshot(client);
        for (const table of TABLES.filter(table => !["AiCall", "AiSpotCheck", "AccountHold"].includes(table)))
          expect(later[table], table).toEqual(start[table]!);
        for (const table of ["AiCall", "AiSpotCheck"])
          expect(later[table]).toEqual(expect.arrayContaining(start[table]!));
        const calls = (
          await client.query(`SELECT c.id, c.at, s.week::text, s.agreed FROM "AiCall" c LEFT JOIN "AiSpotCheck" s ON s."aiCallId"=c.id
      WHERE c.at > '2026-12-23' ORDER BY c.id`)
        ).rows;
        expect(calls).toEqual(
          [0, 1, 2, 3, 4].map(i => ({
            id: `seedmodcall20261228n${i}xxx`,
            at: new Date("2026-12-30T18:00:00Z"),
            week: i === 4 ? "2026-12-28" : null,
            agreed: i === 4 ? true : null,
          })),
        );
        expect(later.AiCall).toHaveLength(11);
        const hold = async (userId = "seed-mod-held") =>
          (await client.query(`SELECT "fromAt", until FROM "AccountHold" WHERE kind='days' AND "userId"=$1`, [userId]))
            .rows;
        const renewed = [{ fromAt: new Date("2027-01-05T18:00:00Z"), until: new Date("2027-01-12T18:00:00Z") }];
        expect([await hold(), await hold(caseHeld)]).toEqual([renewed, renewed]);
        await seed(prisma, false, at("2027-01-06T18:00:00Z"));
        expect(await snapshot(client)).toEqual(later);

        // Over again, but the person is gone for good now; and later the 7 days were lifted by a person.
        await client.query(`INSERT INTO "AccountHold" (id, "userId", kind, reason, "fromAt", "madeById")
      VALUES ('gone', 'seed-mod-held', 'for_good', 'harassment', '2027-01-07', 'seed-staff-owner')`);
        const held = await hold();
        await seed(prisma, false, at("2027-01-13T18:00:00Z"));
        expect(await hold()).toEqual(held);
        await client.query(`DELETE FROM "AccountHold" WHERE id='gone'`);
        // Nor when the strike behind them was lifted, or the person has joined staff.
        const strike = `UPDATE "AccountStrike" SET "liftedAt"=$1, "liftedById"=$2 WHERE id=(SELECT "strikeId" FROM "AccountHold" WHERE kind='days' AND "userId"='seed-mod-held')`;
        await client.query(strike, ["2027-01-08", "seed-staff-owner"]);
        await seed(prisma, false, at("2027-01-13T18:00:00Z"));
        expect(await hold()).toEqual(held);
        await client.query(strike, [null, null]);
        await prisma.staffAssignment.create({ data: { id: "joined", userId: "seed-mod-held", role: "support" } });
        await seed(prisma, false, at("2027-01-13T18:00:00Z"));
        expect(await hold()).toEqual(held);
        await client.query(`DELETE FROM "StaffAssignment" WHERE id='joined'`);
        await client.query(
          `UPDATE "AccountHold" SET "liftedAt"='2027-01-08', "liftedById"='seed-staff-owner' WHERE kind='days' AND "userId"='seed-mod-held'`,
        );
        await seed(prisma, false, at("2027-01-14T18:00:00Z"));
        expect(await hold()).toEqual(held);
      }),
    180_000,
  );

  it(
    "gives a preview seeded before them the three people staff can open, once, and changes nothing it had",
    () =>
      inOwn(async (prisma, client) => {
        await seed(prisma);
        const ids = CASE_PEOPLE.map(person => person.id),
          whole = await snapshot(client);
        const without = (shot: typeof whole) =>
          Object.fromEntries(
            Object.entries(shot).map(([table, rows]) => [table, rows.filter(row => !ids.some(id => row.includes(id)))]),
          );
        // Takes them out as if they had never been there. The record refuses a delete, so its trigger is set aside for this.
        await client.query("SET session_replication_role = replica");
        for (const [table, column] of [
          ["StaffRecord", "subjectId"],
          ["StaffAsk", "subjectId"],
          ["StaffNote", "subjectId"],
          ["AccountHold", "userId"],
          ["AccountStrike", "userId"],
          ["PageReport", "pageUserId"],
          ["MembershipCharge", "userId"],
          ["Account", "userId"],
          ["MakerPage", "userId"],
          ["User", "id"],
        ])
          await client.query(`DELETE FROM "${table}" WHERE "${column}" = ANY($1)`, [ids]);
        await client.query("SET session_replication_role = DEFAULT");
        const older = await snapshot(client);
        expect(older).toEqual(without(whole));

        await seed(prisma);
        const added = await snapshot(client);
        expect(without(added)).toEqual(older);
        for (const table of TABLES) expect(added[table]!.length, table).toBe(whole[table]!.length);
        await seed(prisma);
        expect(await snapshot(client)).toEqual(added);
      }),
    120_000,
  );

  it(
    "gives a preview that has the store's first rows its later ones, once, and changes nothing it had",
    () =>
      inOwn(async (prisma, client) => {
        await seed(prisma);
        const whole = await snapshot(client),
          race = "seed-store-race";
        // Takes them out as if they had never been there. What was bought and checked can't be deleted, so its triggers are set aside.
        await client.query("SET session_replication_role = replica");
        for (const table of ["PlayerStat", "PlayerEvent"])
          await client.query(
            `DELETE FROM "${table}" WHERE "signalId" IN (SELECT id FROM "GameSignal" WHERE "gameId"=$1)`,
            [race],
          );
        await client.query(
          `DELETE FROM "ExtraCheckout" WHERE state='paying' OR "extraId" IN (SELECT id FROM "GameExtra" WHERE "gameId"=$1)`,
          [race],
        );
        for (const table of [
          "GameSignal",
          "ExtraPurchase",
          "GameExtra",
          "AchievementDraft",
          "ListingCheck",
          "GameStoreOff",
        ])
          await client.query(`DELETE FROM "${table}" WHERE "gameId"=$1`, [race]);
        await client.query("SET session_replication_role = DEFAULT");
        const older = await snapshot(client);

        await seed(prisma);
        const added = await snapshot(client);
        for (const table of TABLES) {
          expect(added[table]!.length, table).toBe(whole[table]!.length);
          expect(added[table], table).toEqual(expect.arrayContaining(older[table]!));
        }
        await seed(prisma);
        expect(await snapshot(client)).toEqual(added);
      }),
    120_000,
  );

  it(
    "has money the daily job and the month's check agree with",
    () =>
      inOwn(async prisma => {
        await seed(prisma, false, at("2026-12-22T18:00:00Z"));
        const db = prisma as unknown as AppClient,
          root = { auth: { production: false } } as Parameters<typeof checkMonth>[0],
          now = "2026-12-28T18:00:00Z";
        for (const month of ["2026-08", "2026-09", "2026-10"])
          expect(
            await asRequest(db, () => checkMonth(root, toMonth(month), "seed-staff-money", { clock: at(now) })),
            month,
          ).toMatchObject({ agrees: true, differences: [] });

        // Fern adds one payout fee. Reed's part is held.
        const { books, ready } = await asRequest(db, () => readyNow());
        expect([books.earned - books.spent, books.lost, books.owing, books.drawn, books.fees, ready]).toEqual([
          22_503n,
          0n,
          362n,
          10_000n,
          450n,
          { readyCents: 6691n, lessCents: 0n, shortCents: 0n },
        ]);
        const own = await prisma.payout.findFirstOrThrow({ where: { run: { kind: "ruken" } } });
        expect(await asRequest(db, () => fakePayouts(fakeRows).find(own.id))).toMatchObject({ status: "paid" });

        // The fake says of each payout how it stands here already, so a look in a preview changes none.
        for (const [code, says] of [
          ["juniper", { status: "paid" }],
          ["koa", { none: true }],
          ["linnea", { status: "returned", reason: "bank" }],
          ["kite", { none: true }],
        ] as const) {
          const { id } = await prisma.payout.findFirstOrThrow({ where: { userId: moneyId(code) } });
          expect(await asRequest(db, () => fakePayouts(fakeRows).find(id)), code).toMatchObject(says);
        }

        // The seed writes its dispute itself. The provider naming that one again changes nothing, and the job writes another just like it.
        const ours = await prisma.moneyDispute.findFirstOrThrow(),
          { paymentId } = await prisma.moneyIn.findUniqueOrThrow({ where: { id: ours.moneyInId } });
        const other = await prisma.moneyIn.findFirstOrThrow({
          where: { gameId: "seed-money-kite", id: { not: ours.moneyInId } },
          orderBy: { id: "asc" },
        });
        const { cents, feeCents, reason, openedAt, respondBy, id } = MONEY_DISPUTE;
        const says = (id: string, paymentId: string) => ({
          id,
          paymentId,
          cents,
          feeCents,
          reason,
          openedAt,
          respondBy,
          state: "open" as const,
        });
        const post = (...listed: ReturnType<typeof says>[]) =>
          asRequest(db, () =>
            postDisputes(moneyDay({ ...takingsOf(root), disputes: async () => listed }, new Date(now))),
          );
        const before = await prisma.journalEntry.count();
        expect(await post(says(id, paymentId))).toMatchObject({ posted: 0, odd: [], failed: 0 });
        expect(await prisma.journalEntry.count()).toBe(before);
        expect(await post(says("another", other.paymentId))).toMatchObject({ posted: 1, odd: [], failed: 0 });
        const made = await prisma.moneyDispute.findUniqueOrThrow({ where: { providerDisputeId: "another" } });
        expect(made).toEqual({ ...ours, id: made.id, moneyInId: other.id, providerDisputeId: "another" });
        const entriesOf = async (dispute: string) =>
          (
            await prisma.journalEntry.findMany({
              where: { idempotencyKey: { startsWith: `dispute:${dispute}:` } },
              orderBy: { idempotencyKey: "asc" },
              select: { idempotencyKey: true, kind: true, gameId: true, linesHash: true },
            })
          ).map(({ idempotencyKey, ...entry }) => ({ ...entry, step: idempotencyKey.split(":")[2] }));
        const [seeded, posted] = [await entriesOf(ours.id), await entriesOf(made.id)];
        expect(seeded.map(({ step }) => step)).toEqual(["fee", "opened"]);
        expect(posted).toEqual(seeded);
      }),
    120_000,
  );

  it(
    "puts all of its money into a preview where a tester joined as one of its players first, and leaves their membership",
    () =>
      inOwn(async prisma => {
        // As a preview that had the people before it had the money.
        await prisma.ledgerPeriod.create({ data: { period: "2026-12" } });
        await seed(prisma);
        await empty(prisma as unknown as AppClient, "LedgerPeriod");
        const { id: userId } = MONEY_PLAYERS[0]!,
          theirs = {
            provider: "fake",
            providerSubscriptionId: "fake:sub:tester",
            plan: "monthly",
            state: "active",
            currentPeriodEnd: new Date("2099-01-01T00:00:00Z"),
          } as const;
        await prisma.premiumMembership.create({ data: { userId, ...theirs } });
        await seed(prisma);
        expect([
          await prisma.ledgerPeriod.count({ where: { state: "final" } }),
          await prisma.premiumMembership.count({ where: { userId: { startsWith: "seed-money-player-" } } }),
        ]).toEqual([2, 6]);
        expect(await prisma.premiumMembership.findUnique({ where: { userId } })).toMatchObject(theirs);
      }),
    120_000,
  );

  it(
    "puts no money into a preview whose books began without it, and the rest of the seed is there",
    () =>
      inOwn(async prisma => {
        await prisma.ledgerPeriod.create({ data: { period: "2026-12" } });
        await seed(prisma);
        await seed(prisma);
        expect([
          await prisma.ledgerPeriod.count(),
          await prisma.moneyIn.count(),
          await prisma.payoutWay.count(),
          await prisma.splitVersion.count(),
        ]).toEqual([1, 0, 0, 0]);
        expect([
          await prisma.poolAsk.count(),
          await prisma.playerBrought.count(),
          await prisma.creatorHold.count(),
        ]).toEqual([0, 0, 0]);
        expect(await prisma.game.count({ where: { id: { startsWith: "seed-money-" } } })).toBe(MONEY_GAMES.length);
      }),
    120_000,
  );

  it("dates each thing after what it follows from", async () => {
    expect(
      (
        await db.query(
          `SELECT bool_and(p.at > r.at) AS after FROM "StaffPractice" p JOIN "StaffRecord" r ON r.id=p."caseRef"`,
        )
      ).rows,
    ).toEqual([{ after: true }]);
    expect(
      (
        await db.query(`SELECT bool_and(s."givenAt" > m."addedAt") AS after FROM "AccountStrike" s
      JOIN "StaffMember" m ON m."userId"=s."givenById"`)
      ).rows,
    ).toEqual([{ after: true }]);
  });

  it("tombstones only preview accounts older than seven days and is idempotent", async () => {
    await db.query(`INSERT INTO "User" (id, name, email, "phoneNumber", "createdAt", "updatedAt") VALUES
      ('review', 'Review', 'review@preview.ruken.invalid', '+13125550199', now(), now()),
      ('older', 'Older', 'older@preview.ruken.invalid', '+14155550100', now() - interval '8 days', now()),
      ('gone', 'Deleted', 'gone@deleted.invalid', NULL, now(), now()),
      ('team', 'Fern Nights', 'studio-team@studio.invalid', NULL, now(), now())`);
    const kept = async () =>
      (await db.query(`SELECT * FROM "User" WHERE id IN ('review','gone','team') ORDER BY id`)).rows;
    const before = await kept();
    run("pnpm", ["seed:preview"]);
    expect(await kept()).toEqual(before);
    expect((await db.query(`SELECT status, email, "phoneNumber" FROM "User" WHERE id='older'`)).rows).toEqual([
      { status: "deleted", email: "deleted-older@deleted.invalid", phoneNumber: null },
    ]);
    const after = await snapshot();
    run("pnpm", ["seed:preview"]);
    expect(await snapshot()).toEqual(after);
  }, 60_000);

  it.each([
    ["dana@real.test", null],
    ["dana@phone.ruken.invalid", "+13125550198"],
    ["dana@test.ruken.invalid", "+13125550200"],
    ["dana@preview.ruken.invalid", "+441234567890"],
    ["dana@deleted.invalid", "+131255501000"],
  ])(
    "refuses unsafe data for %s before writing",
    async (email, phone) => {
      await db.query(`DELETE FROM "GameClip" WHERE id = $1`, ["seed-clip-testorbit2-wide"]);
      await db.query(
        `INSERT INTO "User" (id, name, email, "phoneNumber", "updatedAt")
      VALUES ('real-person', 'Dana', $1, $2, now())`,
        [email, phone],
      );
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
    },
    60_000,
  );
});
