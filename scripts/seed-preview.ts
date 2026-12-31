// The preview seed (spec slice 1, criterion 7): test data for the Neon `preview` branch, never production. The preview
// workflow runs it as `pnpm seed:preview` after `prisma migrate deploy` on every push. A second run finds the same
// rows and changes nothing.
//
// Where it may write: this machine's own Postgres (CI's postgres service, a builder's container), or any other address
// only from the preview workflow's own job (GitHub sets GITHUB_WORKFLOW and GITHUB_JOB; the deploy's are different). It
// refuses before it connects, and it refuses a database that holds an account not marked as test data, so a production
// address handed to it by mistake is never written.
//
// The custodian is the only account without a seed- id. It has no login.
import { tmpdir } from "node:os";
import { outsideRepo, previewConnection, previewFile, sampleRepo } from "../src/features/gamefiles/fake-github.ts";
import { scanFiles } from "../src/features/gamefiles/scan.ts";
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { isDeepStrictEqual } from "node:util";
import { Temporal } from "@js-temporal/polyfill";
import type { Prisma, PrismaClient } from "../tests/support/generated/prisma/client.ts";
import { ladderFolderOf } from "../src/features/games/ladders.ts";
import { CALENDAR_ZONE, chicagoDayOf, systemClock, type Clock } from "../src/lib/clock.ts";
import { bannedPhoneKey, staffSealKey } from "../src/lib/server/keys.ts";
import { isMadeUpNumber } from "../src/lib/server/text.ts";
import { seal } from "../src/features/staff/seal.ts";
import { pickStaffWords } from "../src/lib/words/staff/index.ts";
import { lockReportedPost } from "../src/features/childsafety/childsafety.ts";
import { closeCreator } from "../src/features/creators/store/leaving.ts";
import { purgePreviewAccounts } from "../src/features/accounts/accounts.ts";
import { leavers } from "../src/features/money/store/leaving.ts";
import { r2FileStore, type R2Bucket } from "../src/lib/files/r2-store.ts";
import { servedTypeFor } from "../src/lib/files/content-types.ts";
import { MONEY_GAME_LIST, MONEY_LOGINS, MONEY_NAMES, moneyGame, moneyId } from "./seed-money.ts";
import { seedLanguages, seedRace, seedStore, storeId } from "./seed-store.ts";
import {
  CREATORS,
  FAN_CLIPS,
  seedCreatorMoney,
  seedCreators,
  unchangedClips,
  uploadCreatorSamples,
} from "./seed-creators.ts";

export const TEST_EMAIL_DOMAIN = "test.ruken.invalid";
export const PREVIEW_BUCKET = "ruken-preview-games";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

type Env = Record<string, string | undefined>;
export type Target = { ok: true; url: string; local: boolean } | { ok: false; why: string };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/** Where the seed may write, read from the environment. Never prints the address. */
export function checkTarget(env: Env): Target {
  const direct = env.DIRECT_DATABASE_URL || undefined;
  const pooled = env.DATABASE_URL || undefined;
  const url = direct ?? pooled;
  if (url === undefined) return { ok: false, why: "No database address (DIRECT_DATABASE_URL or DATABASE_URL)." };
  if (direct !== undefined && pooled !== undefined && direct !== pooled) {
    return { ok: false, why: "DIRECT_DATABASE_URL and DATABASE_URL name different databases." };
  }
  let host: string;
  try {
    const address = new URL(url);
    if (
      !["postgres:", "postgresql:"].includes(address.protocol) ||
      [...address.searchParams.keys()].some(key => /^(host|hostaddr)$/i.test(key))
    ) {
      return { ok: false, why: "Use a Postgres address without a host override." };
    }
    host = address.hostname;
  } catch {
    return { ok: false, why: "The database address cannot be read." };
  }
  if (LOCAL_HOSTS.has(host)) return { ok: true, url, local: true };
  const previewJob =
    env.GITHUB_ACTIONS === "true" &&
    ["Preview/preview", "Preview publish/publish"].includes(`${env.GITHUB_WORKFLOW}/${env.GITHUB_JOB}`);
  if (!previewJob) {
    return { ok: false, why: "A database on another machine is seeded only from the preview workflows' own jobs." };
  }
  return { ok: true, url, local: false };
}

// Public test input, shared by the journeys and the synthetic sign-ins.
export const FIXTURE_PASSWORD = TEST_EMAIL_DOMAIN;
/** Every seeded code app's secret: 20 bytes, for `codeAt` in staff/totp.ts to work out the six numbers. */
export const CODE_APP_SECRET = new TextEncoder().encode("ruken-preview-secret");
/** The secret a preview signs with: root.ts falls back to the same one outside production. */
const authSecret = () => process.env.BETTER_AUTH_SECRET || "ruken-synthetic-preview-accounts-only";
export const PAGE_BANNER = "pages/banners/5eed00000000face.png";
export const PHOTO = "photos/5eed000000000001.jpg";
export const MAKERS = [
  {
    id: "seed-maker-pixel",
    name: "Test Maker Pixel",
    email: `maker-pixel@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2000-01-01",
    phoneNumber: "+13125550104",
    handle: "test-pixel",
    listed: true,
    photoKey: PHOTO,
  },
  {
    id: "seed-maker-moss",
    name: "Test Maker Moss",
    email: `maker-moss@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2000-01-01",
    phoneNumber: "+13125550105",
    handle: "test-moss",
    listed: false,
    photoKey: null,
  },
] as const;

export const MEMBERS = [
  {
    id: "seed-member-one",
    name: "Test Player One",
    email: `player-one@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2000-01-01",
    phoneNumber: "+13125550101",
    handle: "test-player-one",
    listed: true,
    photoKey: null,
  },
  {
    id: "seed-member-two",
    name: "Test Player Two",
    email: `player-two@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2000-01-01",
    phoneNumber: "+13125550102",
    handle: "test-player-two",
    listed: true,
    photoKey: null,
  },
  {
    id: "seed-member-three",
    name: "Test Player Three",
    email: `player-three@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2029-12-01",
    phoneNumber: "+13125550103",
    handle: "test-player-three",
    listed: true,
    photoKey: null,
  },
  {
    id: "seed-member-four",
    name: "Test Player Four",
    email: `player-four@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2000-01-01",
    phoneNumber: "+13125550107",
    handle: "test-player-four",
    listed: false,
    photoKey: null,
  },
  {
    id: "seed-member-five",
    name: "Test Player Five",
    email: `player-five@${TEST_EMAIL_DOMAIN}`,
    adultOn: "2027-12-01",
    phoneNumber: "+13125550108",
    handle: "test-player-five",
    listed: true,
    photoKey: null,
  },
] as const;

export const STAFF = {
  id: "seed-staff-one",
  name: "Test Staff One",
  email: `staff-one@${TEST_EMAIL_DOMAIN}`,
  adultOn: "2000-01-01",
  phoneNumber: "+13125550106",
  handle: "test-staff-one",
  listed: false,
  photoKey: null,
} as const;

// Slice 8's own people (spec 9.4). Nobody above gains a row, but for what lets seed-staff-one keep working as staff.
const newPerson = (code: string, number: number, listed = false) => ({
  id: `seed-${code}`,
  email: `${code}@${TEST_EMAIL_DOMAIN}`,
  handle: `test-${code}`,
  listed,
  photoKey: null,
  name:
    "Test " +
    code
      .split("-")
      .map(word => word[0]!.toUpperCase() + word.slice(1))
      .join(" "),
  adultOn: "2000-01-01",
  phoneNumber: `+1312555${String(number).padStart(4, "0")}`,
});

export const STAFF_PEOPLE = (
  [
    { code: "staff-owner", job: "owner", roles: ["owner"] },
    { code: "staff-lead", job: "lead", roles: ["head_curator", "moderator"] },
    { code: "staff-new", job: "checker", roles: ["curator"] },
    { code: "staff-help", job: "help", roles: ["support"] },
    { code: "staff-money", job: "money", roles: ["finance"] },
    { code: "staff-reader", job: "read_only", roles: ["support"] },
    { code: "staff-fresh", job: "checker", roles: ["curator"] },
    { code: "staff-left", job: "checker", roles: [] },
  ] as const
).map(({ code, job, roles }, i) => ({ ...newPerson(code, 109 + i), job, roles }));

const PUBLIC_PAGES = new Set(["mod-reported", "mod-media", "case-reported"]);
const OLDER_IDS = [
  "mod-reported",
  "mod-reporter-one",
  "mod-reporter-two",
  "mod-reporter-three",
  "mod-down",
  "mod-strike",
  "mod-held",
  "mod-gone",
  "mod-media",
  "mod-writer",
  "mod-maker",
].map((code, i) => newPerson(code, 117 + i, PUBLIC_PAGES.has(code)));
/**
 * One reported, one with a strike and one suspended, for staff to open. An account's address takes only ids of a real
 * account's shape, which those above don't have. Previews hold the older ones already, so they stay as they are.
 */
export const CASE_PEOPLE = ["case-reported", "case-struck", "case-held"].map((code, i) => ({
  ...newPerson(code, 128 + i, PUBLIC_PAGES.has(code)),
  id: ("seed" + code.replace("-", "")).padEnd(24, "x"),
}));
export const MOD_PEOPLE = [...OLDER_IDS, ...CASE_PEOPLE];
/** A Checker in their first week whose page opens, which seed-staff-new's can't: its id isn't of a real account's shape. */
export const WEEK_PERSON = {
  ...newPerson("staff-week", 131),
  id: "seedstaffweek".padEnd(24, "x"),
  job: "checker",
  roles: ["curator"],
} as const;

/** Slice 9's own people: who makes the store's games, who buys, who cancelled a membership and who got their money back. */
export const STORE_PEOPLE = ["maker", "buyer", "leaver", "refunded"].map((name, i) => ({
  ...newPerson("store-" + name, 132 + i),
  id: storeId(name),
}));
/** Twelve who only play. They have no login. */
export const STORE_PLAYERS = Array.from({ length: 12 }, (_, i) => ({
  ...newPerson(`store-player-${i + 1}`, 0),
  phoneNumber: null,
}));

/** Slice 10's own people: who earns, and who shares it. Only the first can sign in, and nobody finds the players. */
export const MONEY_PEOPLE = MONEY_NAMES.map(({ code, ...person }, i) => {
  const { phoneNumber, ...known } = newPerson("money-" + code, 136 + i, true);
  return { ...known, ...person, id: moneyId(code), phoneNumber: i < MONEY_LOGINS ? phoneNumber : null };
});
export const MONEY_PLAYERS = Array.from({ length: 12 }, (_, i) => ({
  ...newPerson(`money-player-${i + 1}`, 0),
  phoneNumber: null,
}));
export const CREATOR_PEOPLE = CREATORS.map(({ code, ...person }, i) => ({
  ...newPerson("creator-" + code, 136 + MONEY_LOGINS + i, code !== "wren"),
  ...person,
}));

/** Staff may act on these, so the seed writes their account and page once and leaves them as they are after. */
const WRITTEN_ONCE = new Set<string>([...STAFF_PEOPLE, ...MOD_PEOPLE, WEEK_PERSON].map(person => person.id));

// publicId: ten base32 characters (Game_publicId_check). commitSha: forty hex characters (GamePull_commitSha_check).
export const GAMES = [
  {
    id: "seed-game-orbit",
    publicId: "testorbit2",
    slug: "test-orbit-hop",
    name: "Test Orbit Hop",
    oneLine: "Hop from planet to planet.",
    makerUserId: "seed-maker-pixel",
    pullId: "seed-pull-orbit",
    commitSha: "0000000000000000000000000000000000000001",
  },
  {
    id: "seed-game-moss",
    publicId: "testmossy3",
    slug: "test-mossy-maze",
    name: "Test Mossy Maze",
    oneLine: "Find the way out of the garden.",
    makerUserId: "seed-maker-moss",
    pullId: "seed-pull-moss",
    commitSha: "0000000000000000000000000000000000000002",
  },
  {
    id: "seed-game-tide",
    publicId: "testtides4",
    slug: "test-tide-racer",
    name: "Test Tide Racer",
    oneLine: "Race the waves before they turn.",
    makerUserId: "seed-maker-pixel",
    pullId: "seed-pull-tide",
    commitSha: "0000000000000000000000000000000000000003",
  },
  {
    id: "seed-game-drift",
    publicId: "testdrift4",
    slug: "test-drift",
    name: "Test Drift",
    oneLine: "Slide around the bends.",
    makerUserId: "seed-maker-pixel",
    pullId: "seed-pull-drift",
    commitSha: "0000000000000000000000000000000000000004",
  },
  {
    id: "seed-game-bloom",
    publicId: "testbloom5",
    slug: "test-bloom",
    name: "Test Bloom",
    oneLine: "Grow a tower of flowers.",
    makerUserId: "seed-maker-pixel",
    pullId: "seed-pull-bloom",
    commitSha: "0000000000000000000000000000000000000005",
  },
  {
    id: "seed-game-night",
    publicId: "testnight6",
    slug: "test-night",
    name: "Test Night",
    oneLine: "Follow the moon.",
    makerUserId: "seed-maker-pixel",
    pullId: "seed-pull-night",
    commitSha: "0000000000000000000000000000000000000006",
  },
  {
    id: "seed-game-cloud",
    publicId: "testcloud7",
    slug: "test-cloud",
    name: "Test Cloud",
    oneLine: "Leap between clouds.",
    makerUserId: "seed-maker-pixel",
    pullId: "seed-pull-cloud",
    commitSha: "0000000000000000000000000000000000000007",
  },
  // It has no clip, so it is live for its reported posts and stays out of the feed and search.
  {
    id: "seed-mod-game",
    publicId: "testmodgm7",
    slug: "test-mod-game",
    name: "Test Mod Game",
    oneLine: "Stack the boxes to the sky.",
    makerUserId: "seed-mod-maker",
    pullId: "seed-pull-mod",
    commitSha: "0000000000000000000000000000000000000008",
  },
] as const;

export const STUDIO_GAMES = (
  [
    { code: "draft", publicId: "testdraft2", state: "draft", name: "Test Star Jump" },
    { code: "waiting", publicId: "testwaiti3", state: "waiting", name: "Test Sky Catch" },
    { code: "sentback", publicId: "testbackk4", state: "sent_back", name: "Test Star Trail" },
    { code: "off", publicId: "testoffff5", state: "taken_off", name: "Test Moon Run" },
    { code: "soon", publicId: "testsoonn6", state: "live", name: "Test Solar Hop" },
  ] as const
).map(({ code, ...game }, i) => ({
  ...game,
  id: `seed-game-${code}`,
  slug: `test-${code}`,
  makerUserId: MAKERS[0].id,
  oneLine: "Catch the falling stars.",
  pullId: `seed-pull-${code}`,
  commitSha: `a${i}`.padStart(40, "0"),
}));
// None has a clip, so the live ones stay out of the feed and search, as the mod game does.
export const STORE_GAMES = (
  [
    { code: "frog", publicId: "teststore7", state: "live", name: "Test Frog Hop", oneLine: "Hop across the pond." },
    { code: "lap", publicId: "testlapss3", state: "taken_off", name: "Test Night Lap", oneLine: "Race in the dark." },
    {
      code: "race",
      publicId: "testraces4",
      state: "live",
      name: "Test Pond Race",
      oneLine: "Race a frog across the pond.",
    },
  ] as const
).map(({ code, ...game }, i) => ({
  ...game,
  id: `seed-store-${code}`,
  slug: `test-store-${code}`,
  makerUserId: STORE_PEOPLE[0]!.id,
  pullId: `seed-pull-store-${code}`,
  commitSha: `b${i}`.padStart(40, "0"),
}));
// None of these has a clip either. They were out before anyone bought something in them.
export const MONEY_GAMES = MONEY_GAME_LIST.map(({ code, maker, ...game }, i) => ({
  ...game,
  id: moneyGame(code),
  slug: `test-money-${code}`,
  state: "live" as const,
  makerUserId: moneyId(maker),
  pullId: `seed-pull-money-${code}`,
  commitSha: `c${i}`.padStart(40, "0"),
  releasedAt: new Date("2026-07-15T17:00:00Z"),
}));
const games = [
  ...GAMES.map(game => ({ ...game, state: "live" as const })),
  ...STUDIO_GAMES,
  ...STORE_GAMES,
  ...MONEY_GAMES,
];
const BANNER = `pictures/${GAMES[0].publicId}/5eed00000000face.png`;

// Key: clips/<publicId>/<shape>-<16 hex>.mp4, as every clip's (GameClip.key).
export const clip = (game: { id: string; publicId: string }, shape: "upright" | "wide", hex: string, position = 0) => {
  const sample = shape === "upright" ? "tall" : "wide";
  const folder = join(ROOT, "src/stories/clips/ladder", sample);
  const facts = JSON.parse(readFileSync(join(folder, "facts.json"), "utf8")) as {
    width: number;
    height: number;
    durationMs: number;
    sizes: number[];
  };
  const encoded = game.id !== "seed-game-cloud";
  return {
    folder,
    metadata: {
      position,
      ladder: encoded ? facts.sizes : [],
      width: encoded ? facts.width : null,
      height: encoded ? facts.height : null,
      durationMs: encoded ? facts.durationMs : null,
      encodedAt: encoded ? new Date("2026-12-01T00:00:00Z") : null,
    },
    id: `seed-clip-${game.publicId}-${shape}${position ? "-" + position : ""}`,
    gameId: game.id,
    shape,
    key: `clips/${game.publicId}/${shape}-${hex}.mp4`,
    file: `src/stories/clips/${sample}.mp4`,
  };
};

export const HELD_CLIP = clip(GAMES[4], "wide", "5eed00000000e006");
export const CLIPS = [
  clip(GAMES[0], "upright", "5eed00000000a001"),
  clip(GAMES[0], "wide", "5eed00000000a002"),
  clip(GAMES[1], "upright", "5eed00000000b001"),
  clip(GAMES[2], "wide", "5eed00000000c002"),
  clip(GAMES[3], "wide", "5eed00000000d002"),
  ...[0, 1, 2, 3, 4].map(position => clip(GAMES[4], "upright", "5eed00000000e00" + (position + 1), position)),
  clip(GAMES[5], "upright", "5eed00000000f001"),
  clip(GAMES[6], "wide", "5eed00000000a102"),
  ...STUDIO_GAMES.map(game => clip(game, "wide", "5eed00000000b002")),
] as const;

export type Upload = (bucket: string, key: string, file: string, contentType: string) => Promise<void>;

/** Puts the sample clips, pictures and games into the preview bucket. A put of the same key replaces it, so a second run is the same. */
export async function uploadSamples(upload: Upload, fanClips = FAN_CLIPS) {
  const put = (key: string, file: string) => upload(PREVIEW_BUCKET, key, file, servedTypeFor(key).contentType);
  for (const one of [...CLIPS, HELD_CLIP]) {
    await put(one.key, join(ROOT, one.file));
    if (!one.metadata.encodedAt) continue;
    const versions = one.metadata.ladder.map(size => `${size}.mp4`);
    for (const name of [...versions, "poster.jpg", "facts.json"]) {
      await put(ladderFolderOf(one.key) + name, join(one.folder, name));
    }
  }
  await put(PHOTO, join(ROOT, "src/stories/clips/ladder/maker-photo.jpg"));
  await put(PAGE_BANNER, join(ROOT, "docs/mockups/player/img/landing/friends-playing.png"));
  await put(BANNER, join(ROOT, "docs/mockups/player/img/landing/friends-playing.png"));
  await uploadCreatorSamples(put, fanClips);
  for (const game of games) {
    for (const shot of pictures(game.publicId)) await put(shot.key, shot.file);
    const { path, bytes } = previewFile(repoFor(game));
    const dir = mkdtempSync(join(tmpdir(), "ruken-sample-"));
    try {
      const file = join(dir, path);
      writeFileSync(file, bytes);
      await put(`files/${game.publicId}/${game.pullId}/${path}`, file);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

/**
 * Uploads the sample files, and says what went wrong instead of stopping when it cannot: a preview without its files is still a
 * preview, so a key that may not write to the bucket is told loudly in the run, never by a failed preview.
 */
export async function putSamples(
  upload: Upload,
  fanClips = FAN_CLIPS,
): Promise<{ ok: true } | { ok: false; why: string }> {
  try {
    await uploadSamples(upload, fanClips);
    return { ok: true };
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error);
    return { ok: false, why: said.split("\n")[0]!.slice(0, 300) };
  }
}

/** The preview's own wrangler (the lockfile's), with the preview key the workflow hands this step. */
const wranglerUpload: Upload = async (bucket, key, file, contentType) => {
  execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "r2",
      "object",
      "put",
      `${bucket}/${key}`,
      "--file",
      file,
      "--content-type",
      contentType,
      "--remote",
    ],
    { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] },
  );
};

export class RealAccountsFound extends Error {}

const VISITORS = "@preview.ruken.invalid";
const TEST_DOMAINS = [`@${TEST_EMAIL_DOMAIN}`, VISITORS, "@example.com", "@deleted.invalid", "@studio.invalid"];
const CUSTODIAN = {
  id: "ruken-custodian",
  name: "Ruken",
  email: `custodian@${TEST_EMAIL_DOMAIN}`,
  adultOn: "2000-01-01",
  phoneNumber: null,
  handle: "ruken",
  listed: false,
  photoKey: null,
};
const START = new Date("2026-12-01T12:00:00Z");

async function seedMembership(db: PrismaClient, userId: string) {
  const provider = "fake";
  const plan = "monthly";
  const checkoutIntentId = `seed-checkout-${userId}`;
  const providerSubscriptionId = `seed-sub-${userId}`;
  await db.billingCustomer.upsert({
    where: { userId },
    update: {},
    create: { id: `seed-billing-${userId}`, userId, provider, providerCustomerId: `seed-customer-${userId}` },
  });
  await db.checkoutIntent.upsert({
    where: { id: checkoutIntentId },
    update: {},
    create: {
      id: checkoutIntentId,
      userId,
      provider,
      plan,
      providerSessionId: `seed-session-${userId}`,
      returnTo: "/feed",
      state: "completed",
      completedAt: START,
    },
  });
  await db.premiumMembership.upsert({
    where: { userId },
    update: {},
    create: {
      id: `seed-membership-${userId}`,
      userId,
      provider,
      providerSubscriptionId,
      plan,
      state: "active",
      isBetaFree: true,
      currentPeriodEnd: new Date("2027-01-01T12:00:00Z"),
    },
  });
  await db.membershipStart.upsert({
    where: { checkoutIntentId },
    update: {},
    create: {
      id: `seed-start-${userId}`,
      checkoutIntentId,
      userId,
      provider,
      providerSubscriptionId,
      plan,
      startedAt: START,
    },
  });
}

/** A preview's visitor may have signed up with a number the seed needs. They keep the account and lose the number. */
async function freeNumbers(db: PrismaClient) {
  const numbers = [
    ...MEMBERS,
    ...MAKERS,
    STAFF,
    ...STAFF_PEOPLE,
    ...MOD_PEOPLE,
    WEEK_PERSON,
    ...STORE_PEOPLE,
    ...MONEY_PEOPLE,
    ...CREATOR_PEOPLE,
  ].flatMap(person => person.phoneNumber ?? []);
  await db.user.updateMany({
    where: { phoneNumber: { in: numbers }, email: { endsWith: VISITORS } },
    data: { phoneNumber: null, phoneNumberVerified: false, phoneConfirmedAt: null },
  });
}

async function seedAccounts(db: PrismaClient) {
  const { hashPassword } = await import("better-auth/crypto");
  for (const person of [
    ...MEMBERS,
    ...MAKERS,
    STAFF,
    ...STAFF_PEOPLE,
    ...MOD_PEOPLE,
    WEEK_PERSON,
    ...STORE_PEOPLE,
    ...STORE_PLAYERS,
    ...MONEY_PEOPLE,
    ...MONEY_PLAYERS,
    ...CREATOR_PEOPLE,
    CUSTODIAN,
  ]) {
    const { id, name, email, handle, listed, photoKey } = person;
    const login = person.phoneNumber !== null;
    const verified = id === "seed-member-one";
    const data = {
      countryCode: "US",
      phoneNumber: person.phoneNumber,
      phoneNumberVerified: login,
      phoneConfirmedAt: login ? START : null,
      adultOn: new Date(person.adultOn),
      ageVerifiedAt: verified ? START : null,
      ageCheckTier: verified ? "face" : null,
    };
    const { email: existingEmail, ...current } = await db.user.upsert({
      where: { id },
      create: { id, name, email, ...data },
      update: {},
      select: {
        email: true,
        countryCode: true,
        phoneNumber: true,
        phoneNumberVerified: true,
        phoneConfirmedAt: true,
        adultOn: true,
        ageVerifiedAt: true,
        ageCheckTier: true,
      },
    });
    if (existingEmail !== email) continue;
    const once = WRITTEN_ONCE.has(id);
    if (!once && !isDeepStrictEqual(current, data)) await db.user.update({ where: { id }, data });
    const pixel = id === MAKERS[0].id;
    const details = pixel ? { oneLine: "Small games for short breaks.", themeId: 2 } : {};
    const page = await db.makerPage.upsert({
      select: { id: true, listed: true, photoKey: true, oneLine: true, themeId: true },
      where: { userId: id },
      create: { id: `seed-page-${handle}`, userId: id, handle, name, listed, photoKey, ...details },
      update: {},
    });
    if (
      !once &&
      (page.listed !== listed ||
        page.photoKey !== photoKey ||
        (pixel && (page.themeId !== details.themeId || page.oneLine !== details.oneLine)))
    )
      await db.makerPage.update({ where: { userId: id }, data: { listed, photoKey, ...details } });
    if (pixel) await seedMaker(db, id, page.id);
    if (!login) continue;
    const credentialId = `seed-credential-${id}`;
    if (!(await db.account.findUnique({ where: { id: credentialId } }))) {
      await db.account.createMany({
        skipDuplicates: true,
        data: {
          id: credentialId,
          userId: id,
          accountId: id,
          providerId: "credential",
          password: await hashPassword(FIXTURE_PASSWORD),
        },
      });
    }
    if (verified) {
      const attempt = `seed-check-${id}`;
      await db.ageCheckAttempt.upsert({
        where: { id: attempt },
        update: {},
        create: {
          id: attempt,
          userId: id,
          provider: "fake",
          providerSessionId: attempt,
          tier: "face",
          status: "passed",
          createdAt: START,
          completedAt: START,
        },
      });
    }
    if (id === "seed-member-one" || id === "seed-member-three") await seedMembership(db, id);
  }
}

const repoFor = (game: (typeof games)[number]) => (game.state === "waiting" ? outsideRepo : sampleRepo);

async function seedMaker(db: PrismaClient, userId: string, pageId: string) {
  await db.makerAgreement.upsert({
    where: { userId_version: { userId, version: "5" } },
    update: {},
    create: { id: "seed-agreement-5-pixel", userId, version: "5", acceptedAt: START },
  });
  const links = [
    { kind: "link", title: "My website", url: "https://pixel.example/" },
    { kind: "game_elsewhere", title: "Star Quest", url: "https://games.example/star-quest" },
    { kind: "social", title: "Follow Pixel", url: "https://youtube.com/@test-pixel" },
  ] as const;
  await db.pageLink.createMany({
    data: links.map((link, position) => ({ id: `seed-link-${link.kind}`, pageId, position, ...link })),
    skipDuplicates: true,
  });
  const { installationId, accountLogin, repositories } = previewConnection;
  const connection = await db.gitHubInstallation.upsert({
    where: { userId_installationId: { userId, installationId } },
    update: {},
    create: { id: "seed-installation", userId, installationId, accountLogin },
  });
  await db.gitHubRepository.createMany({
    data: repositories.map((repo, i) => ({
      id: `seed-repository-${i}`,
      connectionId: connection.id,
      ...repo,
    })),
    skipDuplicates: true,
  });
}

const SAMPLE = join(ROOT, "tests/support/sample-game");
const AWARDS = [
  { code: "first", title: "First light", description: "Catch a star." },
  { code: "five", title: "A handful", description: "Catch five stars in a row." },
  { code: "ten", title: "Constellation", description: "Catch ten stars in a row." },
];
const POSTS = [
  { title: "Ready to play", body: "Catch the falling stars with your flying saucer.", publishedAt: START },
  {
    title: "A faster fall",
    body: "Each star you catch makes the next one fall faster.",
    publishedAt: new Date("2026-12-08T12:00:00Z"),
  },
];

export function pictures(publicId: string) {
  return ["right", "left", "middle"].map((side, position) => ({
    file: join(SAMPLE, `${position}.jpg`),
    key: `pictures/${publicId}/5eed00000000000${position}.jpg`,
    position,
    alt: `A flying saucer catches a star on the ${side} of the screen.`,
  }));
}

async function seedPage(db: PrismaClient, { id: gameId, publicId, state }: (typeof games)[number]) {
  const shots = pictures(publicId);
  for (const { file, ...shot } of shots) {
    const id = `seed-picture-${publicId}-${shot.position}`;
    await db.gamePicture.upsert({
      where: { id },
      update: {},
      // Like its clips, they came before our AI looked at what is new in a game.
      create: {
        id,
        gameId,
        ...shot,
        contentType: "image/jpeg",
        bytes: statSync(file).size,
        width: 800,
        height: 450,
        createdAt: START,
      },
    });
  }
  if (state !== "live") return;
  for (const [position, post] of POSTS.entries()) {
    const id = `seed-update-${publicId}-${position}`;
    await db.gameUpdate.upsert({
      where: { id },
      update: {},
      create: { id, gameId, ...post, pictureKey: shots[position]!.key },
    });
  }
  for (const [position, award] of AWARDS.entries()) {
    const id = `seed-achievement-${publicId}-${award.code}`;
    await db.gameAchievement.upsert({
      where: { id },
      update: {},
      create: { id, gameId, position, ...award },
    });
  }
}

export async function listPreviewKeys(
  prefix: string,
  objects: (query: URLSearchParams) => Promise<{
    result: { key: string }[];
    result_info?: { is_truncated?: boolean; cursor?: string };
  }>,
) {
  const query = new URLSearchParams({ prefix });
  const keys: string[] = [];
  for (;;) {
    const page = await objects(query);
    for (const item of page.result) {
      if (!item.key.startsWith(prefix)) throw new Error("Unexpected preview bucket key.");
      keys.push(item.key);
    }
    if (!page.result_info?.is_truncated || !page.result_info?.cursor) return keys;
    query.set("cursor", page.result_info.cursor);
  }
}

// Reach the preview bucket only from the preview job, never from a local seed.
// Open local Wrangler state lazily. Most stale accounts have no files at all.
async function cleanPreview(db: PrismaClient, remote: boolean, clock: Clock) {
  let local: Awaited<ReturnType<typeof getLocal>> | undefined;
  async function getLocal() {
    const { getPlatformProxy } = await import("wrangler");
    return getPlatformProxy<{ GAME_FILES: R2Bucket }>({
      persist: { path: ".wrangler/journeys/v3" },
      remoteBindings: false,
    });
  }
  async function store() {
    local ??= await getLocal();
    return r2FileStore(local.env.GAME_FILES);
  }

  async function objects(query: URLSearchParams, keys?: string[]) {
    const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
    if (!account || !token) throw new Error("Preview bucket unavailable.");
    const url = `https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${PREVIEW_BUCKET}/objects`;
    const response = await fetch(url + "?" + query, {
      method: keys ? "DELETE" : "GET",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: keys ? JSON.stringify(keys) : undefined,
    });
    const body = await response.json();
    if (!response.ok || !body.success) throw new Error("Preview bucket cleanup failed.");
    return body;
  }

  async function list(prefix: string) {
    if (!remote) return (await store()).list(prefix);
    return listPreviewKeys(prefix, objects);
  }

  try {
    // Both clients use the same schema, with different generated runtimes.
    const prisma = db as unknown as import("../src/lib/server/db.ts").PrismaClient;
    await purgePreviewAccounts({
      closeCreator: (tx, userId, now) => closeCreator(tx, userId, now, lockReportedPost),
      // A preview's money is the fakes'.
      prisma,
      money: leavers(true, clock, prisma),
      clock,
      secret: authSecret(),
      files: {
        list,
        async put(key, bytes) {
          if (!remote) return (await store()).put(key, bytes);
          const { r2Store } = await import("./reencode-clips.ts");
          await r2Store(PREVIEW_BUCKET, process.env).put(key, bytes);
        },
        async delete(key) {
          if (!remote) return (await store()).delete(key);
          const keys = (await list(key)).filter(found => found === key);
          if (keys.length) await objects(new URLSearchParams(), keys);
        },
        async deleteAll(prefix) {
          if (!remote) return (await store()).deleteAll(prefix);
          const keys = await list(prefix);
          for (let i = 0; i < keys.length; i += 1000) await objects(new URLSearchParams(), keys.slice(i, i + 1000));
          return keys.length;
        },
      },
    });
  } finally {
    await local?.dispose();
  }
}

const FIXES = [
  { part: "about", note: "Describe what players do." },
  { part: "pictures", note: "Show the game in play." },
] as const;

async function seedGame(db: PrismaClient, game: (typeof games)[number]) {
  const { id, publicId, slug, name, oneLine, makerUserId, pullId, commitSha, state } = game;
  const draft = state === "draft";
  const adult = id === "seed-game-night";
  const waiting = state === "waiting";
  // The pull needs a game before the game can point to its live or waiting pull.
  const current = await db.game.upsert({
    where: { id },
    update: {},
    create: { id, publicId, slug, name, makerUserId },
  });
  // Staff took this one down, or sent it back. The game stays as they left it.
  if (id === modGame && current.state !== "draft" && current.state !== state) return;
  const repoFullName = repoFor(game);
  const file = previewFile(repoFullName);
  const bytes = file.bytes.length;
  await db.gamePull.upsert({
    where: { id: pullId },
    update: {},
    create: {
      id: pullId,
      gameId: id,
      commitSha,
      fileCount: 1,
      totalBytes: bytes,
      connectHosts: [],
      pulledAt: new Date(0),
    },
  });
  const stored = await db.gameFile.upsert({
    where: { pullId_path: { pullId, path: "index.html" } },
    update: {},
    create: {
      id: `seed-file-${publicId}`,
      pullId,
      path: "index.html",
      bytes,
      contentType: servedTypeFor("index.html").contentType,
    },
  });
  if (stored.bytes !== bytes) await db.gameFile.update({ where: { id: stored.id }, data: { bytes } });
  const scan = scanFiles([file], { playsOffline: draft ? null : true, connectHosts: [] });
  await db.gamePullScan.upsert({
    where: { pullId },
    update: {},
    create: { pullId, scannedAt: START, ...scan },
  });
  // Sent once, and players have it when the game is live.
  if (!draft)
    await db.gameVersion.upsert({
      where: { pullId },
      update: {},
      create: { pullId, gameId: id, number: 0, sentAt: START },
    });
  if (state === "live" && !(await db.gameVersionLive.findFirst({ where: { pullId } })))
    await db.gameVersionLive.create({ data: { gameId: id, pullId, at: START, ageRating: adult ? "age_18" : "age_3" } });
  const answers = {
    state,
    oneLine,
    playsOn: "phone_and_computer",
    repoFullName,
    madeWith: "custom_web",
    livePullId: state === "live" ? pullId : null,
    pendingPullId: waiting ? pullId : null,
    pendingSince: waiting ? START : null,
    toFix: state === "sent_back" ? FIXES.map(fix => fix.part) : [],
    // One game plays with a gamepad only, for the card that asks for one.
    controls: id === "seed-game-bloom" ? ["gamepad"] : ["gamepad", "touch", "keyboard_mouse"],
    about: draft
      ? null
      : `${oneLine} In this preview, guide your saucer under falling stars and try to catch ten in a row.`,
    releasedAt:
      id === "seed-game-cloud"
        ? new Date("2027-07-01T17:00:00Z")
        : id === "seed-game-soon"
          ? new Date("2027-06-01T17:00:00Z")
          : "releasedAt" in game
            ? game.releasedAt
            : state === "live"
              ? START
              : null,
    playtestAsking: id === "seed-game-soon" || id === "seed-game-cloud",
    ...(draft
      ? {}
      : {
          playerModes: ["alone", "online"],
          languages: ["en"],
          genres: ["jumping"],
          moods: ["cozy"],
          serverAreas: ["anywhere"],
          goodToKnow: ["one_hand"],
          playsOffline: true,
          contentAnswers: {
            fighting: "none",
            scary: "none",
            language: "none",
            drugs: "none",
            nudity: adult ? "sex_or_nudity" : "none",
            gambling: "none",
            jokes: "none",
            lootBoxes: "none",
          },
        }),
    ageRating: draft ? null : adult ? "age_18" : "age_3",
    contentMarks: adult ? ["sex_or_nudity"] : [],
    ...(id === "seed-game-orbit" ? { look: { set: 253, order: [0, 1, 2, 3], font: "plain" }, bannerKey: BANNER } : {}),
    ...(id === "seed-game-tide" ? { heldAnswers: { about: "Race the tide and catch the stars." } } : {}),
  } satisfies Prisma.GameUncheckedUpdateInput;
  // Even a no-op update would change xmin and updatedAt.
  if (Object.entries(answers).some(([key, value]) => !isDeepStrictEqual(current[key as keyof typeof current], value)))
    await db.game.update({ where: { id }, data: answers });

  if (state === "sent_back") {
    const reviewId = "seed-review-sentback";
    await db.gameReview.upsert({
      where: { id: reviewId },
      update: {},
      create: { id: reviewId, gameId: id, pullId, staffUserId: STAFF.id, decision: "sent_back", decidedAt: START },
    });
    await db.gameReviewPart.createMany({
      data: FIXES.map(fix => ({ id: `seed-fix-${fix.part}`, reviewId, reason: "something_else", ...fix })),
      skipDuplicates: true,
    });
  }
}

async function seedReports(db: PrismaClient) {
  await db.gameReport.createMany({
    data: [
      {
        id: "seed-report-tide",
        userId: MEMBERS[0].id,
        gameId: "seed-game-tide",
        reason: "broken",
        madeAt: START,
        changedAt: START,
      },
      {
        id: "seed-report-bloom",
        userId: MEMBERS[1].id,
        gameId: "seed-game-bloom",
        reason: "ads",
        madeAt: START,
        changedAt: START,
      },
    ],
    skipDuplicates: true,
  });
  await db.pageReport.upsert({
    where: { userId_pageUserId: { userId: MEMBERS[0].id, pageUserId: MAKERS[0].id } },
    update: {},
    create: {
      id: "seed-report-pixel",
      userId: MEMBERS[0].id,
      pageUserId: MAKERS[0].id,
      reason: "scam",
      madeAt: START,
      changedAt: START,
    },
  });
}

const one = MEMBERS[0].id,
  two = MEMBERS[1].id,
  three = MEMBERS[2].id;
const four = MEMBERS[3].id,
  five = MEMBERS[4].id;
const pixel = MAKERS[0].id,
  moss = MAKERS[1].id;
const orbit = "seed-game-orbit",
  garden = "seed-game-moss",
  soon = "seed-game-soon";
const tide = "seed-game-tide",
  drift = "seed-game-drift",
  night = "seed-game-night";
const moment = (minutes: number) => new Date(Date.UTC(2026, 11, 4, 12, minutes));
const posted = (minutes: number) => ({ madeAt: moment(minutes), changedAt: moment(minutes) });

async function seedPlays(db: PrismaClient, now: number) {
  const plays = [
    [one, orbit, 120],
    [one, garden, 20],
    [two, orbit, 20],
    [two, garden, 20],
    [two, soon, 30],
    [moss, orbit, 20],
    [three, orbit, 9],
    [two, tide, 10, 0],
    [two, night, 20, 1],
    [two, "seed-game-bloom", 20, 2],
    [five, garden, 20],
  ] as const;
  const sessions = plays.map(([userId, gameId, minutes, daysAgo], i) => {
    const startedAt =
      daysAgo === undefined
        ? new Date(Date.UTC(2026, 11, 3, i * 3))
        : new Date(now - daysAgo * 86400000 - minutes * 60000);
    const expiresAt = new Date(startedAt.getTime() + 3 * 3_600_000);
    const pullId = games.find(game => game.id === gameId)!.pullId;
    const key = userId.split("-").at(-1) + "-" + gameId.slice("seed-game-".length);
    const passId = `seed-pass-${key}`.padEnd(22, "0");
    const id = `seed-play-${key}`.padEnd(22, "0");
    const basis = gameId === soon ? "playtest" : "member";
    return {
      pass: { id: passId, gameId, pullId, userId, madeAt: startedAt, createdAt: startedAt, expiresAt },
      session: {
        id,
        gameId,
        pullId,
        userId,
        passId,
        basis,
        startedAt,
        createdAt: startedAt,
        tokenHash: String(i).padStart(64, "0"),
      },
      minutes,
    } as const;
  });
  await db.playPass.createMany({ data: sessions.map(row => row.pass), skipDuplicates: true });
  await db.playSession.createMany({ data: sessions.map(row => row.session), skipDuplicates: true });
  for (const {
    session: { id: sessionId, startedAt },
    minutes,
  } of sessions) {
    if (await db.playBeat.count({ where: { sessionId } })) continue;
    await db.playBeat.createMany({
      data: Array.from({ length: minutes * 2 }, (_, i) => ({
        sessionId,
        attentive: true,
        receivedAt: new Date(startedAt.getTime() + (i + 1) * 30_000),
      })),
    });
  }
}

export const TASTES = [
  { id: "seedtastemoreorbit000000", direction: "more", value: orbit },
  { id: "seedtastelessdrift000000", direction: "less", value: drift },
] as const;

async function seedActions(db: PrismaClient) {
  const invite = { gameId: "seed-game-cloud", userId: one };
  await db.playtester.upsert({
    where: { gameId_userId: invite },
    update: {},
    create: { ...invite, id: "seed-invite-cloud", state: "in", via: "invite", decidedAt: START },
  });
  for (const [followerId, makerId] of [
    [one, pixel],
    [pixel, one],
    [one, two],
    [two, one],
    [two, three],
    [three, two],
    [moss, pixel],
    [one, five],
    [five, one],
    [three, one],
  ] as const) {
    const key = { followerId, makerId };
    await db.makerFollow.upsert({
      where: { followerId_makerId: key },
      update: {},
      create: { ...key, id: `${followerId}-follows-${makerId}`, followedAt: START },
    });
  }
  for (const gameId of [garden, tide, "seed-game-bloom"]) {
    for (const kind of ["like", "save", "repost"] as const) {
      const key = { userId: one, gameId, kind };
      await db.gameMark.upsert({
        where: { userId_gameId_kind: key },
        update: {},
        create: { ...key, id: `${gameId}-${kind}`, madeAt: moment(0) },
      });
    }
  }
  await db.gameFollow.upsert({
    where: { userId_gameId: { userId: one, gameId: garden } },
    update: {},
    create: { id: "seed-follow-moss", userId: one, gameId: garden, followedAt: moment(0) },
  });
  for (const { id, direction, value } of TASTES) {
    const key = { userId: one, direction, kind: "game" as const, value };
    await db.feedTaste.upsert({
      where: { userId_direction_kind_value: key },
      update: {},
      create: { ...key, id, gameId: value, createdAt: moment(0) },
    });
  }
  await db.wishlist.upsert({
    where: { userId_gameId: { userId: one, gameId: soon } },
    update: {},
    create: { id: "seed-wishlist-soon", userId: one, gameId: soon, addedAt: moment(0) },
  });
  for (const [fromId, toId, gameId, minute] of [
    [two, one, tide, 6],
    [pixel, one, tide, 5],
    [two, three, drift, 4],
    [two, three, night, 3],
    [two, one, night, 2],
    [two, one, orbit, 0],
  ] as const) {
    const key = { fromId, toId, gameId };
    await db.gameSend.upsert({
      where: { fromId_toId_gameId: key },
      update: {},
      create: { ...key, id: `${fromId}-to-${toId}-${gameId}`, sentAt: moment(minute) },
    });
  }
  await db.yourTurnRemoval.upsert({
    where: { userId_gameId: { userId: one, gameId: orbit } },
    update: {},
    create: { userId: one, gameId: orbit, removedAt: moment(1) },
  });
}

export const REVIEWS = [
  {
    id: "seedrevieworbitone000000",
    gameId: orbit,
    userId: one,
    stars: 5,
    playedSeconds: 7200,
    words: "I loved the last jump.",
    ...posted(10),
  },
  {
    id: "seedrevieworbittwo000000",
    gameId: orbit,
    userId: two,
    stars: 2,
    playedSeconds: 1200,
    yesCount: 1,
    ...posted(11),
  },
  { id: "seedrevieworbitmoss00000", gameId: orbit, userId: moss, stars: 4, playedSeconds: 1200, ...posted(12) },
  { id: "seedreviewmossone0000000", gameId: garden, userId: one, stars: 4, playedSeconds: 1200, ...posted(13) },
  {
    id: "seedreviewmosstwo0000000",
    gameId: garden,
    userId: two,
    stars: 3,
    playedSeconds: 1200,
    ...posted(14),
    hiddenAt: moment(20),
    hiddenReason: "other",
    hiddenById: STAFF.id,
  },
  {
    id: "seedreviewsoontwo0000000",
    gameId: soon,
    userId: two,
    stars: 5,
    playedSeconds: 1800,
    fromPlaytest: true,
    ...posted(15),
  },
  { id: "seedreviewnighttwo000000", gameId: night, userId: two, stars: 4, playedSeconds: 1200, ...posted(16) },
  { id: "seedreviewmossfive000000", gameId: garden, userId: five, stars: 5, playedSeconds: 1200, ...posted(17) },
] as const;

async function seedReviews(db: PrismaClient) {
  for (const create of REVIEWS) {
    const { gameId, userId } = create;
    await db.playerReview.upsert({ where: { gameId_userId: { gameId, userId } }, update: {}, create });
  }
  const reviewId = REVIEWS[0].id;
  await db.reviewAnswer.upsert({
    where: { reviewId },
    update: {},
    create: { reviewId, userId: pixel, words: "Thanks for playing!", ...posted(16) },
  });
  const vote = { reviewId: REVIEWS[1].id, userId: one };
  await db.reviewVote.upsert({
    where: { reviewId_userId: vote },
    update: {},
    create: { ...vote, helpful: true, votedAt: moment(17) },
  });
  const report = { userId: two, reviewId, onAnswer: false };
  await db.reviewReport.upsert({
    where: { userId_reviewId_onAnswer: report },
    update: {},
    create: { ...report, id: "seed-report-review", reason: "other", ...posted(18) },
  });
}

export const TALKS = [
  {
    id: "seedtalkorbitpinned00000",
    gameId: orbit,
    userId: pixel,
    title: "Welcome to Orbit Hop",
    pinnedAt: moment(22),
    ...posted(21),
  },
  {
    id: "seedtalkorbitclosed00000",
    gameId: orbit,
    userId: two,
    title: "First week scores",
    closedAt: moment(24),
    ...posted(23),
  },
  {
    id: "seedtalkorbitjumps000000",
    gameId: orbit,
    userId: one,
    title: "How do you reach the moon?",
    ...posted(25),
    likeCount: 1,
    replyCount: 2,
    lastReplyAt: moment(27),
  },
  { id: "seedtalkmossmaze00000000", gameId: garden, userId: two, title: "Which path is fastest?", ...posted(28) },
  {
    id: "seedtalkorbitroute000000",
    gameId: orbit,
    userId: one,
    title: "Which planet should I try first?",
    ...posted(30),
    replyCount: 1,
    lastReplyAt: moment(31),
  },
] as const;
const thread = TALKS[2].id;
const firstReply = "seedreplyorbitfirst00000";
export const REPLIES = [
  { id: firstReply, talkId: thread, userId: two, words: "Jump from the highest planet.", likeCount: 1, ...posted(26) },
  {
    id: "seedreplyorbitsecond0000",
    talkId: thread,
    parentId: firstReply,
    userId: one,
    words: "That worked!",
    ...posted(27),
  },
  { id: "seedreplyorbitroute00000", talkId: TALKS[4].id, userId: three, words: "Try the blue planet.", ...posted(31) },
  { id: "seedreplyleaving00000000", talkId: thread, userId: "seed-leaving", words: "Old tip.", ...posted(32) },
] as const;

async function seedTalks(db: PrismaClient) {
  await db.user.createMany({
    skipDuplicates: true,
    data: [
      { id: "seed-leaving", name: "Test Leaving", email: "leaving@" + TEST_EMAIL_DOMAIN, status: "pending_deletion" },
    ],
  });
  for (const create of TALKS) await db.talk.upsert({ where: { id: create.id }, update: {}, create });
  for (const create of REPLIES) await db.talkReply.upsert({ where: { id: create.id }, update: {}, create });
  const talk = { userId: two, talkId: thread };
  const reply = { userId: one, replyId: firstReply };
  await db.talkLike.upsert({
    where: { userId_talkId: talk },
    update: {},
    create: { ...talk, id: "seed-like-talk", likedAt: moment(29) },
  });
  await db.talkLike.upsert({
    where: { userId_replyId: reply },
    update: {},
    create: { ...reply, id: "seed-like-reply", likedAt: moment(30) },
  });
  const report = { userId: three, replyId: firstReply };
  await db.talkReport.upsert({
    where: { userId_replyId: report },
    update: {},
    create: { ...report, id: "seed-report-reply", reason: "other", ...posted(31) },
  });
}

const inboxId = (kind: string, index: number) => ("seed" + kind + index).padEnd(24, "x");
// Evaluate the six cases at midnight UTC on Dec 20, alongside the existing December fixtures.
const inboxTime = (minutes: number) => new Date(Date.UTC(2026, 11, 20, 0, minutes));
const questions = [
  [orbit, pixel, "How do I jump?", null],
  [garden, moss, "Where is my save?", null],
  [tide, pixel, "How do I steer?", "Use the arrow keys."],
  [orbit, pixel, "How do I pause?", "Press Escape."],
  [drift, pixel, "Where are the controls?", "Buy my guide first."],
  ["seed-game-bloom", pixel, "How do I water the flowers?", "Send your password."],
] as const;
export const HELP_THREADS = questions.map(([gameId, , , answer], i) => {
  const waiting = i === 1,
    fixed = i === 3;
  // The older Orbit question was fixed before the new one opened.
  const madeAt = inboxTime(waiting ? -3 * 1440 : fixed ? -120 : -60 + i);
  return {
    id: inboxId("thread", i),
    gameId,
    userId: one,
    topic: waiting ? ("save" as const) : ("other" as const),
    state: fixed ? ("fixed" as const) : ("open" as const),
    fixedAt: fixed ? inboxTime(-80) : null,
    madeAt,
    lastAt: answer ? inboxTime(fixed ? -90 : -20 + i) : madeAt,
  };
});
export const HELP_MESSAGES = questions.flatMap(([, maker, words, answer], i) => {
  const { id: threadId, madeAt, lastAt } = HELP_THREADS[i]!;
  return [
    { id: inboxId("question", i), threadId, userId: one, fromMaker: false, words, madeAt },
    ...(answer
      ? [
          {
            id: inboxId("answer", i),
            threadId,
            userId: maker,
            fromMaker: true,
            words: answer,
            madeAt: lastAt,
            ...(i === 5 ? { hiddenAt: inboxTime(-10), hiddenReason: "scam" as const, hiddenById: STAFF.id } : {}),
          },
        ]
      : []),
  ];
});

async function seedInbox(db: PrismaClient) {
  const voters = Array.from({ length: 12 }, (_, i) => "seed-voter-" + i);
  await db.user.createMany({
    skipDuplicates: true,
    data: voters.map(id => ({
      id,
      name: "Test " + id,
      email: id + "@" + TEST_EMAIL_DOMAIN,
    })),
  });
  // The first voter has no page. Pixel already follows One with a listed page.
  await db.makerFollow.createMany({
    skipDuplicates: true,
    data: [{ id: inboxId("follow", 0), followerId: voters[0]!, makerId: one, followedAt: moment(32) }],
  });
  const reviewId = REVIEWS[3].id;
  await db.reviewVote.createMany({
    skipDuplicates: true,
    data: voters.map((userId, i) => ({
      reviewId,
      userId,
      helpful: true,
      votedAt: moment(33 + i),
    })),
  });
  const yesCount = await db.reviewVote.count({ where: { reviewId, helpful: true } });
  await db.playerReview.updateMany({ where: { id: reviewId, NOT: { yesCount } }, data: { yesCount } });
  await db.wishlist.createMany({
    skipDuplicates: true,
    data: [{ id: inboxId("wishlist", 0), gameId: tide, userId: one, addedAt: new Date("2026-11-30") }],
  });
  await db.parentAsk.createMany({
    skipDuplicates: true,
    data: [
      {
        id: inboxId("parent", 0),
        teenUserId: one,
        phoneHash: "a".repeat(64),
        tokenHash: "b".repeat(64),
        askedAt: moment(45),
        answeredAt: moment(46),
        answer: "yes",
      },
    ],
  });
  await db.gameFollow.createMany({
    skipDuplicates: true,
    data: [{ id: inboxId("follow", 1), gameId: night, userId: three, followedAt: moment(47) }],
  });
  await db.updateTell.createMany({
    skipDuplicates: true,
    data: [{ updateId: "seed-update-testorbit2-1", askedAt: POSTS[1]!.publishedAt }],
  });
  await db.talkSend.createMany({
    skipDuplicates: true,
    data: [{ id: inboxId("send", 0), fromId: two, toId: one, talkId: TALKS[0].id, sentAt: moment(48) }],
  });
  await db.inboxState.createMany({
    skipDuplicates: true,
    data: [{ userId: one, seenAt: moment(28), changedAt: moment(28) }],
  });
  await db.reportOutcome.createMany({
    skipDuplicates: true,
    data: Array.from({ length: 22 }, (_, i) => ({
      id: inboxId("outcome", i),
      userId: i ? two : one,
      kind: i ? "talk" : "help_answer",
      outcome: i ? "left_up" : "taken_down",
      decidedAt: inboxTime(-10 - i),
    })),
  });
  await db.helpThread.createMany({ skipDuplicates: true, data: HELP_THREADS });
  await db.helpMessage.createMany({ skipDuplicates: true, data: HELP_MESSAGES });
  await db.helpReport.createMany({
    skipDuplicates: true,
    data: [
      {
        id: inboxId("report", 0),
        userId: one,
        messageId: inboxId("answer", 4),
        reason: "spam",
        madeAt: inboxTime(-11),
        changedAt: inboxTime(-11),
      },
    ],
  });
}

/** Refuse before writing anything. Never print an address or phone number. */
async function seedPeople(db: PrismaClient, now: number) {
  const changedAt = moment(40);
  await db.personLimit.createMany({
    skipDuplicates: true,
    data: [
      { userId: one, otherId: four, kind: "block", madeAt: changedAt },
      { userId: one, otherId: pixel, kind: "mute", madeAt: changedAt },
      { userId: one, otherId: three, kind: "restrict", madeAt: changedAt },
    ],
  });
  await db.friendSettings.createMany({ skipDuplicates: true, data: [{ userId: two, showEarned: false, changedAt }] });
  await db.pageExtra.createMany({
    skipDuplicates: true,
    data: [
      {
        pageId: "seed-page-" + MEMBERS[0].handle,
        bannerKey: PAGE_BANNER,
        sections: ["activity", "reposts", "reviews", "games"],
        changedAt,
      },
    ],
  });
  await db.gameMark.createMany({
    skipDuplicates: true,
    data: [{ id: "seed-five-repost", userId: five, gameId: garden, kind: "repost", madeAt: changedAt }],
  });
  const award = "seed-achievement-" + GAMES[0].publicId;
  await db.gameAchievement.updateMany({ where: { id: award + "-five", hidden: false }, data: { hidden: true } });
  await db.playerAchievement.createMany({
    skipDuplicates: true,
    data: [
      { userId: one, achievementId: award + "-first", earnedAt: new Date(now - 60000) },
      { userId: one, achievementId: award + "-five", earnedAt: new Date(now) },
    ],
  });
  // One and Three already follow Two.
  const followers = Array.from({ length: 23 }, (_, i) => ({
    id: "seed-fan-" + i,
    name: "Test Fan " + i,
    email: "fan-" + i + "@" + TEST_EMAIL_DOMAIN,
  }));
  await db.user.createMany({ skipDuplicates: true, data: followers });
  await db.makerPage.createMany({
    skipDuplicates: true,
    data: followers.map(({ id, name }) => ({
      id: "page-" + id,
      userId: id,
      name,
      handle: id,
      listed: true,
    })),
  });
  await db.personLimit.createMany({
    skipDuplicates: true,
    data: [{ userId: followers[0]!.id, otherId: one, kind: "block", madeAt: changedAt }],
  });
  await db.makerFollow.createMany({
    skipDuplicates: true,
    data: followers.map(({ id }) => ({
      id: "follow-" + id,
      followerId: id,
      makerId: two,
      followedAt: changedAt,
    })),
  });
}

const modId = (kind: string, index = 0) => ("seedmod" + kind + index).padEnd(24, "x");
const DAY = 86_400_000;
const lead = "seed-staff-lead",
  owner = "seed-staff-owner",
  newChecker = "seed-staff-new",
  helper = "seed-staff-help";
const down = "seed-mod-down",
  struck = "seed-mod-strike",
  suspended = "seed-mod-held",
  media = "seed-mod-media";
const writer = "seed-mod-writer",
  modMaker = "seed-mod-maker",
  reporter = "seed-mod-reporter-one";
const modGame = "seed-mod-game";

/**
 * The staff rows that decide who may do what, all in one transaction with a person's StaffMember row and only when
 * that row is new. So a job, a role, a tick or a code app that staff changed or took away stays that way.
 */
async function seedStaff(db: PrismaClient) {
  const one = { ...STAFF, job: "checker" as const, roles: ["curator"] as const };
  for (const { id: userId, email, job, roles } of [one, ...STAFF_PEOPLE, WEEK_PERSON]) {
    // Someone who left and was purged has no StaffMember row, and gets none back.
    if (!(await db.user.count({ where: { id: userId, email } }))) continue;
    const ended = userId === "seed-staff-left";
    const sealed =
      ended || userId === "seed-staff-fresh" ? null : await seal(staffSealKey(authSecret()), userId, CODE_APP_SECRET);
    await db.$transaction(async tx => {
      const { count } = await tx.staffMember.createMany({
        skipDuplicates: true,
        data: [
          {
            userId,
            job,
            addedAt: START,
            addedById: owner,
            aloneAt: userId === newChecker || userId === WEEK_PERSON.id ? null : START,
            ...(ended ? { endedAt: new Date("2026-12-08T12:00:00Z"), endedWhy: "Their time here ended." } : {}),
          },
        ],
      });
      if (!count) return;
      await tx.staffAssignment.createMany({
        skipDuplicates: true,
        data: roles.map(role => ({
          id: userId === STAFF.id ? "seed-curator" : `${userId}-${role}`,
          userId,
          role,
        })),
      });
      if (sealed)
        await tx.staffCodeApp.createMany({
          skipDuplicates: true,
          data: [{ userId, ...sealed, confirmedAt: START, madeAt: START }],
        });
      if (userId === helper)
        await tx.staffTick.createMany({
          skipDuplicates: true,
          data: [{ userId, room: "record", givenById: owner, givenAt: START }],
        });
    });
  }
}

const HIDDEN_REVIEW = modId("review", 0),
  UNSURE_REVIEW = modId("review", 1),
  PLAYER_MESSAGE = modId("message"),
  HIDDEN_TALK = modId("talk");
const TAKEDOWN = modId("takedown"),
  HELD_LINK = modId("link", 0),
  SHOWN_LINK = modId("link", 1);
const HIDE_CALL = modId("call", 0),
  SUGGESTION_CALL = modId("call", 5);

/** The Slice 8 rows a person opens by address: posts, asks, held things, record lines and AI calls. */
export const MOD_ADDRESSED = [
  HIDDEN_REVIEW,
  UNSURE_REVIEW,
  HIDDEN_TALK,
  PLAYER_MESSAGE,
  modId("thread"),
  HELD_LINK,
  SHOWN_LINK,
  modId("ask", 0),
  modId("ask", 1),
  ...[0, 1].map(i => modId("appeal", i)),
  ...[0, 1, 2, 3, 4].map(i => modId("media", i)),
  modId("heldpost"),
  ...[0, 1, 2, 3, 4, 5].map(i => modId("call", i)),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(i => modId("record", i)),
].map(id => ({ id }));

/**
 * The last full Chicago week, which the spot checks come from: its Monday, and noon on its Wednesday
 * for the AI calls. Noon is far from both ends of the week and from any clock change.
 */
export function lastWeek(now: number) {
  const today = Temporal.PlainDate.from(chicagoDayOf(now));
  const monday = today.subtract({ days: today.dayOfWeek + 6 });
  const noon = monday.add({ days: 2 }).toZonedDateTime({ timeZone: CALENDAR_ZONE, plainTime: "12:00" });
  return { week: new Date(monday.toString()), calledAt: new Date(noon.epochMilliseconds) };
}

/** A strike the Lead gave some days before `now`. It fades 12 months after it is given. */
function strike(now: number, index: number, userId: string, reason: "scam" | "harassment", days: number) {
  const givenAt = new Date(now - days * DAY),
    fadesAt = new Date(givenAt);
  fadesAt.setUTCFullYear(fadesAt.getUTCFullYear() + 1);
  return { id: modId("strike", index), userId, reason, givenById: lead, givenAt, fadesAt };
}

/** Posts, pages and people waiting for a staff decision, and some already decided. */
async function seedModeration(db: Prisma.TransactionClient, now: number) {
  const at = new Date(now);
  const ago = (days: number) => new Date(now - days * DAY);
  // A post is made, then reported, then the AI is asked, and the hide is at the moment of its call.
  const { calledAt } = lastWeek(now);
  const posted = new Date(calledAt.getTime() - 2 * DAY),
    reportedAt = new Date(calledAt.getTime() - DAY);
  const reported = { madeAt: reportedAt, changedAt: reportedAt };

  await db.pageReport.createMany({
    skipDuplicates: true,
    data: (["scam", "copied", "other"] as const).map((reason, i) => ({
      id: modId("pagereport", i),
      userId: MOD_PEOPLE[i + 1]!.id,
      pageUserId: "seed-mod-reported",
      reason,
      ...reported,
      note: reason === "scam" ? "It asks for passwords. [maybe bad]" : null,
    })),
  });
  await db.pageTakedown.createMany({
    skipDuplicates: true,
    data: [{ id: TAKEDOWN, pageUserId: down, reason: "copied", byId: lead, at: ago(2) }],
  });
  await db.moderationNotice.createMany({
    skipDuplicates: true,
    data: [
      { id: modId("notice", 0), userId: down, kind: "page_taken_down", reason: "copied", at: ago(2) },
      { id: modId("notice", 1), userId: reporter, kind: "page_report_taken_down", at: ago(2) },
    ],
  });

  await db.accountStrike.createMany({
    skipDuplicates: true,
    data: [
      strike(now, 0, struck, "scam", 5),
      strike(now, 1, suspended, "harassment", 10),
      strike(now, 2, suspended, "harassment", 0),
    ],
  });
  await db.accountHold.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("hold", 0),
        userId: suspended,
        kind: "days",
        reason: "harassment",
        fromAt: at,
        until: ago(-7),
        strikeId: modId("strike", 2),
        madeById: lead,
      },
      {
        id: modId("hold", 1),
        userId: "seed-mod-gone",
        kind: "for_good",
        reason: "fraud",
        fromAt: ago(3),
        madeById: owner,
      },
    ],
  });
  const { phoneNumber } = MOD_PEOPLE.find(person => person.id === "seed-mod-gone")!;
  await db.bannedPhone.createMany({
    skipDuplicates: true,
    data: [
      { phoneHash: createHmac("sha256", bannedPhoneKey(authSecret())).update(phoneNumber).digest("hex"), at: ago(3) },
    ],
  });

  const pageId = "seed-page-" + MOD_PEOPLE.find(person => person.id === media)!.handle;
  await db.pageLink.createMany({
    skipDuplicates: true,
    data: [
      { id: HELD_LINK, pageId, kind: "link", title: "My other page", url: "https://unsafe-site.example/", position: 0 },
      { id: SHOWN_LINK, pageId, kind: "link", title: "My website", url: "https://media.example/", position: 1 },
    ],
  });
  const check = { ownerId: media, at: ago(1) };
  await db.mediaCheck.createMany({
    skipDuplicates: true,
    data: [
      {
        ...check,
        id: modId("media", 0),
        kind: "photo",
        key: "photos/5eed0000000000a1.jpg",
        state: "held",
        why: "The check wasn't sure.",
      },
      {
        ...check,
        id: modId("media", 1),
        kind: "banner",
        key: "pages/banners/5eed0000000000a2.png",
        state: "held",
        why: "The check wasn't sure.",
      },
      {
        ...check,
        id: modId("media", 2),
        kind: "photo",
        key: "photos/5eed0000000000a3.jpg",
        state: "refused",
        why: "It shows an ad.",
        decidedAt: at,
        decidedById: lead,
      },
      { ...check, id: modId("media", 3), kind: "link", key: HELD_LINK, state: "held", why: "The check said no." },
      { ...check, id: modId("media", 4), kind: "link", key: SHOWN_LINK, state: "shown" },
    ],
  });

  // The words in square brackets are what the fake decides from (ai-decisions.ts).
  // One person has one review of a game, so the second review is another account's.
  const review = { gameId: modGame, playedSeconds: 1200, madeAt: posted, changedAt: posted };
  await db.playerReview.createMany({
    skipDuplicates: true,
    data: [
      {
        ...review,
        id: HIDDEN_REVIEW,
        userId: writer,
        stars: 1,
        words: "Send me your password for free coins. [clearly bad]",
        hiddenAt: calledAt,
        hiddenReason: "scam",
      },
      { ...review, id: UNSURE_REVIEW, userId: media, stars: 2, words: "This maker copies every game. [hard to say]" },
    ],
  });
  // The unsure review has no report: it would join the one queue whose length reviews.pg.ts holds.
  await db.reviewReport.createMany({
    skipDuplicates: true,
    data: [{ id: modId("reviewreport"), userId: reporter, reviewId: HIDDEN_REVIEW, reason: "scam", ...reported }],
  });
  await db.heldPost.createMany({
    skipDuplicates: true,
    data: [{ id: modId("heldpost"), kind: "review", postId: HIDDEN_REVIEW, aiCallId: HIDE_CALL, hiddenAt: calledAt }],
  });

  await db.helpThread.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("thread"),
        gameId: modGame,
        userId: writer,
        topic: "other",
        state: "open",
        madeAt: posted,
        lastAt: posted,
      },
    ],
  });
  await db.helpMessage.createMany({
    skipDuplicates: true,
    data: [
      {
        id: PLAYER_MESSAGE,
        threadId: modId("thread"),
        userId: writer,
        fromMaker: false,
        words: "Your game is trash. Quit. [maybe bad]",
        madeAt: posted,
      },
    ],
  });
  await db.helpReport.createMany({
    skipDuplicates: true,
    data: [{ id: modId("helpreport"), userId: modMaker, messageId: PLAYER_MESSAGE, reason: "hateful", ...reported }],
  });

  await db.appeal.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("appeal", 0),
        userId: down,
        subjectKind: "page",
        subjectId: TAKEDOWN,
        words: "I drew everything on my page.",
        askedAt: ago(1),
        firstCallById: lead,
      },
      {
        id: modId("appeal", 1),
        userId: struck,
        subjectKind: "strike",
        subjectId: modId("strike", 0),
        words: "It was a joke.",
        askedAt: ago(4),
        firstCallById: lead,
        decision: "kept",
        decidedById: owner,
        decidedAt: ago(3),
        why: "The link asked for a password.",
      },
    ],
  });
}

/** What happened to the three staff can open. It came later than the cases above, so it has a first line of its own. */
async function seedCasePeople(db: Prisma.TransactionClient, now: number) {
  const at = new Date(now),
    ago = (days: number) => new Date(now - days * DAY);
  const [reported, warned, held] = CASE_PEOPLE.map(({ id }) => id) as [string, string, string];
  const line = { actor: "person", actorId: lead, job: "lead", room: "safety", subjectKind: "account" } as const;
  await db.pageReport.createMany({
    skipDuplicates: true,
    data: [warned, held].map((userId, i) => ({
      id: modId("pagereport", 3 + i),
      userId,
      pageUserId: reported,
      reason: "copied",
      madeAt: ago(1),
      changedAt: ago(1),
    })),
  });
  await db.accountStrike.createMany({
    skipDuplicates: true,
    data: [strike(now, 3, warned, "scam", 5), strike(now, 4, held, "harassment", 0)],
  });
  await db.accountHold.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("hold", 2),
        userId: held,
        kind: "days",
        reason: "harassment",
        fromAt: at,
        until: ago(-7),
        strikeId: modId("strike", 4),
        madeById: lead,
      },
    ],
  });
  await db.staffRecord.createMany({
    skipDuplicates: true,
    data: [
      {
        ...line,
        id: modId("record", 8),
        at: ago(5),
        action: "account.strike",
        subjectId: warned,
        why: "The link asked for a password.",
      },
      {
        ...line,
        id: modId("record", 9),
        at,
        action: "account.hold",
        subjectId: held,
        why: "They keep being mean to one player.",
      },
    ],
  });
  await db.staffNote.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("note", 2),
        subjectKind: "account",
        subjectId: held,
        words: "They asked when they can play again.",
        byId: helper,
        at,
      },
    ],
  });
}

/**
 * A first week to look over, and past calls to practise on. It came after the two steps above, so it has a first line of its
 * own. Each case is still as the Lead's call left it.
 */
async function seedFirstWeek(db: Prisma.TransactionClient, now: number) {
  const ago = (days: number) => new Date(now - days * DAY),
    week = WEEK_PERSON.id;
  const past = { actor: "person", actorId: lead, job: "lead" } as const,
    call = { actor: "person", actorId: week, job: "checker", room: "reports" } as const;
  await db.talk.createMany({
    skipDuplicates: true,
    data: [
      {
        id: HIDDEN_TALK,
        gameId: modGame,
        userId: writer,
        title: "Free coins here",
        body: "Type your password on my site and get coins.",
        madeAt: ago(9),
        changedAt: ago(9),
        hiddenAt: ago(3),
        hiddenReason: "scam",
        hiddenById: lead,
      },
    ],
  });
  await db.staffRecord.createMany({
    skipDuplicates: true,
    data: [
      {
        ...past,
        id: modId("record", 10),
        at: ago(4),
        action: "game.let_in",
        room: "games",
        subjectKind: "game",
        subjectId: modGame,
      },
      {
        ...past,
        id: modId("record", 11),
        at: ago(3),
        action: "report.post.take_down",
        room: "reports",
        subjectKind: "talk",
        subjectId: HIDDEN_TALK,
        detail: { reason: "scam" },
      },
      {
        ...past,
        id: modId("record", 12),
        at: ago(3),
        action: "report.post.leave_up",
        room: "reports",
        subjectKind: "review",
        subjectId: UNSURE_REVIEW,
        why: "It says what they think.",
      },
      {
        ...call,
        id: modId("record", 13),
        at: ago(2),
        action: "report.page.leave_up",
        subjectKind: "page",
        subjectId: modMaker,
        why: "It breaks no rule.",
      },
      {
        ...call,
        id: modId("record", 14),
        at: ago(1),
        action: "report.game.leave_up",
        subjectKind: "game",
        subjectId: modGame,
        why: "It plays fine.",
      },
    ],
  });
  await db.staffLookOver.createMany({
    skipDuplicates: true,
    data: [
      {
        recordId: modId("record", 13),
        byId: lead,
        agreed: false,
        why: "The page copies another one. Take it down.",
        at: ago(1),
      },
    ],
  });
}

/** A second refund in 12 months, which waits for Money's yes. It came last, so it has a first line of its own. */
async function seedRefundAsk(db: Prisma.TransactionClient, now: number) {
  const ago = (days: number) => new Date(now - days * DAY),
    subjectId = CASE_PEOPLE[0]!.id,
    cents = 999;
  const line = {
    actor: "person",
    actorId: helper,
    job: "help",
    room: "find",
    subjectKind: "account",
    subjectId,
  } as const;
  await db.staffRecord.createMany({
    skipDuplicates: true,
    data: [
      {
        ...line,
        id: modId("record", 15),
        at: ago(5),
        action: "refund.done",
        why: "Charged twice",
        detail: { cents, why: "twice" },
      },
      {
        ...line,
        id: modId("record", 16),
        at: ago(1),
        action: "refund.ask",
        why: "They asked in a help chat",
        detail: { cents, why: "asked" },
      },
    ],
  });
  await db.staffAsk.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("ask", 1),
        kind: "refund",
        subjectKind: "account",
        subjectId,
        why: "They asked in a help chat",
        payload: { payment: ASKED_FOR, cents, reason: "asked" },
        askedById: helper,
        askedAt: ago(1),
      },
    ],
  });
}
const ASKED_FOR = modId("charge");
/** The payment that ask is about. A preview from before payments were kept has the ask, about one that was never there. */
async function seedAskedPayment(db: Prisma.TransactionClient, now: number) {
  const userId = CASE_PEOPLE[0]!.id,
    paidAt = new Date(now - 8 * DAY);
  await db.membershipCharge.createMany({
    skipDuplicates: true,
    data: [
      {
        id: ASKED_FOR,
        userId,
        provider: "fake",
        providerPaymentId: "seed-payment-" + userId,
        cents: 999,
        periodStart: paidAt,
        periodEnd: new Date("2099-12-31T00:00:00Z"),
        paidAt,
      },
    ],
  });
  await db.staffAsk.updateMany({
    where: { id: modId("ask", 1), answer: null, payload: { path: ["payment"], equals: "pay-2-" + userId } },
    data: { payload: { payment: ASKED_FOR, cents: 999, reason: "asked" } },
  });
}

/** The pages as they are first written, as if the Owner had saved each one. */
const {
  how: { first: FIRST },
} = pickStaffWords("en");
const HOW_TO = (
  [
    ["to_check", FIRST.games],
    ["reports", FIRST.reports],
    ["held", FIRST.held],
    ["safety", FIRST.safety],
    ["set_up", FIRST.set_up],
  ] as const
).map(([room, { title, steps }]) => ({ room, title, body: steps.join("\n") }));

/** What the team wrote down: the record, the AI's calls and this month's limit, notes, asks and the handbook. */
async function seedDesk(db: Prisma.TransactionClient, now: number) {
  const at = new Date(now);
  const ago = (days: number) => new Date(now - days * DAY);
  const { calledAt } = lastWeek(now);
  await db.aiCall.createMany({
    skipDuplicates: true,
    data: [{ id: SUGGESTION_CALL, at, port: "writer", adapter: "fake", purpose: "how_to" }],
  });
  // The newest limit carries over, so a month of its own is needed only when there is none.
  if (!(await db.aiBudget.count()))
    await db.aiBudget.createMany({
      skipDuplicates: true,
      data: [
        {
          month: new Date(chicagoDayOf(now).slice(0, 7) + "-01"),
          limitMicros: 5_000_000n,
          changedById: owner,
          changedAt: at,
        },
      ],
    });

  const person = (actorId: string, job: "owner" | "lead" | "checker" | "help") => ({
    actor: "person" as const,
    actorId,
    job,
  });
  await db.staffRecord.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("record", 0),
        at: ago(2),
        ...person(lead, "lead"),
        action: "report.page.take_down",
        room: "reports",
        subjectKind: "page",
        subjectId: down,
        why: "It copies another page.",
      },
      {
        id: modId("record", 1),
        at: ago(5),
        ...person(lead, "lead"),
        action: "account.strike",
        room: "safety",
        subjectKind: "account",
        subjectId: struck,
        why: "The link asked for a password.",
      },
      {
        id: modId("record", 2),
        at: ago(1),
        ...person(helper, "help"),
        action: "account.details",
        room: "find",
        subjectKind: "account",
        subjectId: writer,
        why: "They asked for help signing in.",
      },
      { id: modId("record", 3), at: ago(1), ...person(owner, "owner"), action: "sign_in", room: "sign_in" },
      {
        id: modId("record", 4),
        at: calledAt,
        actor: "ai",
        action: "ai.decide",
        room: "reports",
        subjectKind: "review",
        subjectId: HIDDEN_REVIEW,
        aiCallId: HIDE_CALL,
      },
      {
        id: modId("record", 5),
        at: calledAt,
        actor: "system",
        action: "post.hide",
        room: "held",
        subjectKind: "review",
        subjectId: HIDDEN_REVIEW,
        aiCallId: HIDE_CALL,
      },
      // The new Checker's two calls: the first is looked over below, the second waits.
      {
        id: modId("record", 6),
        at: ago(2),
        ...person(newChecker, "checker"),
        action: "report.page.leave_up",
        room: "reports",
        subjectKind: "page",
        subjectId: modMaker,
        why: "It breaks no rule.",
      },
      {
        id: modId("record", 7),
        at: ago(1),
        ...person(newChecker, "checker"),
        action: "report.game.leave_up",
        room: "reports",
        subjectKind: "game",
        subjectId: modGame,
        why: "It plays fine.",
      },
    ],
  });
  await db.staffLookOver.createMany({
    skipDuplicates: true,
    data: [{ recordId: modId("record", 6), byId: lead, agreed: true, at: ago(1) }],
  });
  await db.staffPractice.createMany({
    skipDuplicates: true,
    data: [
      { userId: newChecker, caseRef: modId("record", 0), call: "take_down", teamCall: "take_down", at: ago(1) },
      { userId: newChecker, caseRef: modId("record", 1), call: "skip", teamCall: "strike", at: ago(1) },
    ],
  });

  await db.staffNote.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("note", 0),
        subjectKind: "account",
        subjectId: suspended,
        words: "Second warning about the same thing.",
        byId: lead,
        at,
      },
      {
        id: modId("note", 1),
        subjectKind: "account",
        subjectId: struck,
        words: "They asked how strikes work.",
        byId: helper,
        at: ago(3),
      },
    ],
  });
  await db.staffAsk.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("ask", 0),
        kind: "ban",
        subjectKind: "account",
        subjectId: suspended,
        why: "They keep doing it.",
        askedById: lead,
        askedAt: at,
      },
    ],
  });
  // On again after it was off. No switch is seeded off.
  await db.staffSwitch.createMany({
    skipDuplicates: true,
    data: [{ name: "ai_game_check", off: false, why: "It works again.", byId: owner, at: ago(1) }],
  });
  await db.staffHowTo.createMany({
    skipDuplicates: true,
    data: HOW_TO.map((page, i) => ({
      ...page,
      id: modId("howto", i),
      slug: page.room.replaceAll("_", "-"),
      changedById: owner,
      changedAt: START,
    })),
  });
  await db.staffHowToSuggestion.createMany({
    skipDuplicates: true,
    data: [
      {
        id: modId("suggestion"),
        pageId: modId("howto", 2),
        state: "open",
        aiCallId: SUGGESTION_CALL,
        at,
        body: [...FIRST.held.steps, "Test suggestion: say who to ask when you are not sure."].join("\n"),
      },
    ],
  });
}

/**
 * The five AI calls the spot checks offer, one of them answered. They count for one week only and a call cannot be
 * changed, so a run in a later week adds five more under ids that hold that week's Monday.
 */
async function seedCalls(db: Prisma.TransactionClient, now: number) {
  const { week, calledAt } = lastWeek(now);
  const seeded = { id: { startsWith: "seedmodcall" }, port: "decisions" } as const;
  if (await db.aiCall.count({ where: { ...seeded, at: calledAt } })) return;
  const kind = (await db.aiCall.count({ where: seeded }))
    ? `call${week.toISOString().slice(0, 10).replaceAll("-", "")}n`
    : "call";
  const call = { at: calledAt, port: "decisions", adapter: "fake" } as const;
  await db.aiCall.createMany({
    skipDuplicates: true,
    data: [
      {
        ...call,
        id: modId(kind, 0),
        purpose: "post",
        subjectKind: "review",
        subjectId: HIDDEN_REVIEW,
        verdict: "no",
        sure: 97,
      },
      {
        ...call,
        id: modId(kind, 1),
        purpose: "post",
        subjectKind: "review",
        subjectId: UNSURE_REVIEW,
        verdict: "unsure",
        sure: 40,
      },
      {
        ...call,
        id: modId(kind, 2),
        purpose: "report",
        subjectKind: "page",
        subjectId: "seed-mod-reported",
        verdict: "no",
        sure: 75,
      },
      {
        ...call,
        id: modId(kind, 3),
        purpose: "report",
        subjectKind: "message",
        subjectId: PLAYER_MESSAGE,
        verdict: "no",
        sure: 75,
      },
      {
        ...call,
        id: modId(kind, 4),
        purpose: "game",
        subjectKind: "game",
        subjectId: modGame,
        verdict: "fine",
        sure: 97,
      },
    ],
  });
  await db.aiSpotCheck.createMany({
    skipDuplicates: true,
    data: [{ aiCallId: modId(kind, 4), week, checkedById: lead, agreed: true, at: new Date(now) }],
  });
}

/** Starts each seeded 7 days again once they are over, unless someone lifted them or their strike, another hold is on, or the person is on staff now. */
async function renewHold(db: Prisma.TransactionClient, now: number) {
  const at = new Date(now);
  for (const [userId, id] of [
    [suspended, modId("hold", 0)],
    [CASE_PEOPLE[2]!.id, modId("hold", 2)],
  ] as const) {
    const held = await db.accountHold.count({
      where: {
        userId,
        id: { not: id },
        liftedAt: null,
        OR: [{ until: null }, { until: { gt: at } }],
      },
    });
    if (!held)
      await db.accountHold.updateMany({
        where: {
          id,
          liftedAt: null,
          until: { lte: at },
          strike: { liftedAt: null },
          user: { staffMember: null, staffAssignments: { none: {} } },
        },
        data: { fromAt: at, until: new Date(now + 7 * DAY) },
      });
  }
}

/**
 * The cases are written once, in one transaction. A decision often deletes rows (a page's reports, a banned number, a
 * link), so a row that is missing later was decided on and must not come back. The first record line says they are in:
 * nothing can delete it. New rows for a preview that has the cases need a step of their own here.
 */
async function seedCases(db: PrismaClient, now: number) {
  await db.$transaction(
    async tx => {
      if (!(await tx.staffRecord.count({ where: { id: modId("record", 0) } }))) {
        await seedModeration(tx, now);
        await seedDesk(tx, now);
      }
      if (!(await tx.staffRecord.count({ where: { id: modId("record", 8) } }))) await seedCasePeople(tx, now);
      if (!(await tx.staffRecord.count({ where: { id: modId("record", 10) } }))) await seedFirstWeek(tx, now);
      if (!(await tx.staffRecord.count({ where: { id: modId("record", 15) } }))) await seedRefundAsk(tx, now);
      await seedAskedPayment(tx, now);
      await seedCalls(tx, now);
      await renewHold(tx, now);
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

async function onlyTestAccounts(db: PrismaClient) {
  const real = await db.user.count({
    where: { NOT: { OR: TEST_DOMAINS.map(endsWith => ({ email: { endsWith } })) } },
  });
  if (real) {
    throw new RealAccountsFound(
      `This database holds ${real} account(s) not marked as test data, so it is not the preview's.`,
    );
  }
}

export async function seed(db: PrismaClient, remote = false, clock: Clock = systemClock, books = seedCreatorMoney) {
  await onlyTestAccounts(db);
  const phones = await db.user.findMany({ where: { phoneNumber: { not: null } }, select: { phoneNumber: true } });
  if (phones.some(({ phoneNumber }) => phoneNumber === null || !isMadeUpNumber(phoneNumber))) {
    throw new RealAccountsFound("This database holds a phone number not marked as test data.");
  }
  // The half of a preview that runs a pull request's code has no key to the bucket. The other half does this (`--files`).
  if (!remote || process.env.CLOUDFLARE_API_TOKEN) await cleanPreview(db, remote, clock);
  await freeNumbers(db);
  await seedAccounts(db);
  for (const game of games) {
    await seedGame(db, game);
    await seedPage(db, game);
  }
  await db.playtester.createMany({
    skipDuplicates: true,
    data: [
      { gameId: "seed-game-soon", userId: "seed-member-one", state: "asked", via: "ask", askedAt: START },
      { gameId: "seed-game-soon", userId: "seed-member-two", state: "in", via: "link", decidedAt: START },
    ],
  });
  await seedReports(db);
  const now = clock.epochMs();
  await seedPlays(db, now);
  await seedActions(db);
  await seedReviews(db);
  await seedTalks(db);
  await seedInbox(db);
  await seedPeople(db, now);
  await seedStaff(db);
  await seedCases(db, now);
  await seedStore(db, STORE_PLAYERS);
  await seedRace(db, STORE_PLAYERS);
  await seedLanguages(db);
  await seedCreators(db, moneyGame("lantern"), moneyGame("comet"));
  await books(db, MONEY_PLAYERS, now);
  const { gameId, shape, id, key, file, metadata } = HELD_CLIP;
  await db.gameHeldClip.upsert({
    where: { id },
    update: {},
    create: { id, gameId, shape, key, contentType: "video/mp4", bytes: statSync(join(ROOT, file)).size, ...metadata },
  });
  await db.gameUpdate.upsert({
    where: { id: "seed-update-waiting" },
    update: {},
    create: {
      id: "seed-update-waiting",
      gameId,
      title: "New flowers",
      body: "Try growing a sunflower.",
      waiting: true,
      publishedAt: new Date("2026-12-01T00:00:00Z"),
      pictureKey: pictures(GAMES[4].publicId)[0]!.key,
    },
  });
  for (const one of CLIPS) {
    const { id, gameId, shape, key, file } = one;
    const bytes = statSync(join(ROOT, file)).size;
    const current = await db.gameClip.upsert({
      where: { id },
      create: { id, gameId, shape, key, contentType: "video/mp4", bytes, ...one.metadata },
      update: {},
      select: { position: true, ladder: true, width: true, height: true, durationMs: true, encodedAt: true },
    });
    // Upgrade Slice 1 rows once. Even an identical update would change updatedAt.
    if (!isDeepStrictEqual(current, one.metadata)) await db.gameClip.update({ where: { id }, data: one.metadata });
  }
}

export function shouldUpload(local: boolean, token: string | undefined): boolean {
  return !local && Boolean(token);
}

async function main() {
  const target = checkTarget(process.env);
  if (!target.ok) {
    console.error(`Refused: ${target.why} The seed writes only to the Neon preview branch or this machine's Postgres.`);
    process.exit(1);
  }
  // Loaded only once the guard has passed, so a refusal never touches a database.
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("../tests/support/generated/prisma/client.ts");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: target.url }) });
  const uploads = shouldUpload(target.local, process.env.CLOUDFLARE_API_TOKEN);
  let fanClips: typeof FAN_CLIPS = [];
  try {
    if (process.argv.includes("--files")) {
      if (!uploads) throw new Error("--files is for the preview bucket, and needs its key.");
      await onlyTestAccounts(prisma);
      await cleanPreview(prisma, true, systemClock);
    } else await seed(prisma, !target.local);
    if (uploads) fanClips = await unchangedClips(prisma);
  } catch (error) {
    if (error instanceof RealAccountsFound) {
      console.error(`Refused: ${error.message}`);
      process.exit(1);
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
  if (uploads) {
    const put = await putSamples(wranglerUpload, fanClips);
    if (put.ok) console.log(`Put sample clips, pictures and games in ${PREVIEW_BUCKET}.`);
    else
      console.log(
        `::warning::The sample rows are written, but the files could not be put in ${PREVIEW_BUCKET}: ${put.why}`,
      );
  } else if (!target.local) {
    console.log(`The sample rows are written. preview-publish.yml puts their files in ${PREVIEW_BUCKET}.`);
  }
  console.log(
    `Seeded ${games.length} games, ${CLIPS.length} clips, ${MAKERS.length} makers, ${MEMBERS.length} members, ${STAFF_PEOPLE.length + 2} staff, ${MOD_PEOPLE.length} moderation, ${STORE_PEOPLE.length + STORE_PLAYERS.length} store, ${MONEY_PEOPLE.length + MONEY_PLAYERS.length} money and ${CREATOR_PEOPLE.length} creator accounts.`,
  );
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) await main();
