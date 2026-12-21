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
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { isDeepStrictEqual } from "node:util";
import type { Prisma, PrismaClient } from "../tests/support/generated/prisma/client.ts";
import { ladderFolderOf } from "../src/features/games/ladders.ts";
import { systemClock } from "../src/lib/clock.ts";
import { isMadeUpNumber } from "../src/lib/server/text.ts";
import { purgePreviewAccounts } from "../src/features/accounts/accounts.ts";
import { r2FileStore, type R2Bucket } from "../src/lib/files/r2-store.ts";
import { servedTypeFor } from "../src/lib/files/content-types.ts";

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
    if (!["postgres:", "postgresql:"].includes(address.protocol) ||
        [...address.searchParams.keys()].some((key) => /^(host|hostaddr)$/i.test(key))) {
      return { ok: false, why: "Use a Postgres address without a host override." };
    }
    host = address.hostname;
  } catch {
    return { ok: false, why: "The database address cannot be read." };
  }
  if (LOCAL_HOSTS.has(host)) return { ok: true, url, local: true };
  const previewJob = env.GITHUB_ACTIONS === "true" && env.GITHUB_WORKFLOW === "Preview" && env.GITHUB_JOB === "preview";
  if (!previewJob) {
    return { ok: false, why: "A database on another machine is seeded only from the preview workflow's own job." };
  }
  return { ok: true, url, local: false };
}

// Public test input, shared by the journeys and the synthetic sign-ins.
export const FIXTURE_PASSWORD = TEST_EMAIL_DOMAIN;
export const PAGE_BANNER = "pages/banners/5eed00000000face.png";
export const PHOTO = "photos/5eed000000000001.jpg";
export const MAKERS = [
  { id: "seed-maker-pixel", name: "Test Maker Pixel", email: `maker-pixel@${TEST_EMAIL_DOMAIN}`, adultOn: "2000-01-01", phoneNumber: "+13125550104", handle: "test-pixel", listed: true, photoKey: PHOTO },
  { id: "seed-maker-moss", name: "Test Maker Moss", email: `maker-moss@${TEST_EMAIL_DOMAIN}`, adultOn: "2000-01-01", phoneNumber: "+13125550105", handle: "test-moss", listed: false, photoKey: null },
] as const;

export const MEMBERS = [
  { id: "seed-member-one", name: "Test Player One", email: `player-one@${TEST_EMAIL_DOMAIN}`, adultOn: "2000-01-01", phoneNumber: "+13125550101", handle: "test-player-one", listed: true, photoKey: null },
  { id: "seed-member-two", name: "Test Player Two", email: `player-two@${TEST_EMAIL_DOMAIN}`, adultOn: "2000-01-01", phoneNumber: "+13125550102", handle: "test-player-two", listed: true, photoKey: null },
  { id: "seed-member-three", name: "Test Player Three", email: `player-three@${TEST_EMAIL_DOMAIN}`, adultOn: "2029-12-01", phoneNumber: "+13125550103", handle: "test-player-three", listed: true, photoKey: null },
  { id: "seed-member-four", name: "Test Player Four", email: `player-four@${TEST_EMAIL_DOMAIN}`, adultOn: "2000-01-01", phoneNumber: "+13125550107", handle: "test-player-four", listed: false, photoKey: null },
  { id: "seed-member-five", name: "Test Player Five", email: `player-five@${TEST_EMAIL_DOMAIN}`, adultOn: "2027-12-01", phoneNumber: "+13125550108", handle: "test-player-five", listed: true, photoKey: null },
] as const;

export const STAFF = {
  id: "seed-staff-one", name: "Test Staff One", email: `staff-one@${TEST_EMAIL_DOMAIN}`,
  adultOn: "2000-01-01", phoneNumber: "+13125550106", handle: "test-staff-one", listed: false, photoKey: null,
} as const;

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
] as const;

export const STUDIO_GAMES = ([
  { code: "draft", publicId: "testdraft2", state: "draft", name: "Test Star Jump" },
  { code: "waiting", publicId: "testwaiti3", state: "waiting", name: "Test Sky Catch" },
  { code: "sentback", publicId: "testbackk4", state: "sent_back", name: "Test Star Trail" },
  { code: "off", publicId: "testoffff5", state: "taken_off", name: "Test Moon Run" },
  { code: "soon", publicId: "testsoonn6", state: "live", name: "Test Solar Hop" },
] as const).map(({ code, ...game }, i) => ({
  ...game, id: `seed-game-${code}`, slug: `test-${code}`, makerUserId: MAKERS[0].id,
  oneLine: "Catch the falling stars.", pullId: `seed-pull-${code}`, commitSha: `a${i}`.padStart(40, "0"),
}));
const games = [...GAMES.map(game => ({ ...game, state: "live" as const })), ...STUDIO_GAMES];
const BANNER = `pictures/${GAMES[0].publicId}/5eed00000000face.png`;

// Key: clips/<publicId>/<shape>-<16 hex>.mp4, as every clip's (GameClip.key).
const clip = (game: { id: string; publicId: string }, shape: "upright" | "wide", hex: string, position = 0) => {
  const sample = shape === "upright" ? "tall" : "wide";
  const folder = join(ROOT, "src/stories/clips/ladder", sample);
  const facts = JSON.parse(readFileSync(join(folder, "facts.json"), "utf8")) as {
    width: number; height: number; durationMs: number; sizes: number[];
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
export async function uploadSamples(upload: Upload) {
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
export async function putSamples(upload: Upload): Promise<{ ok: true } | { ok: false; why: string }> {
  try {
    await uploadSamples(upload);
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
    ["exec", "wrangler", "r2", "object", "put", `${bucket}/${key}`, "--file", file, "--content-type", contentType, "--remote"],
    { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] },
  );
};

export class RealAccountsFound extends Error {}

const TEST_DOMAINS = [`@${TEST_EMAIL_DOMAIN}`, "@preview.ruken.invalid", "@deleted.invalid"];
const CUSTODIAN = {
  id: "ruken-custodian", name: "Ruken", email: `custodian@${TEST_EMAIL_DOMAIN}`,
  adultOn: "2000-01-01", phoneNumber: null, handle: "ruken", listed: false, photoKey: null,
};
const START = new Date("2026-12-01T12:00:00Z");

async function seedMembership(db: PrismaClient, userId: string) {
  const provider = "fake";
  const plan = "monthly";
  const checkoutIntentId = `seed-checkout-${userId}`;
  const providerSubscriptionId = `seed-sub-${userId}`;
  await db.billingCustomer.upsert({
    where: { userId }, update: {},
    create: { id: `seed-billing-${userId}`, userId, provider, providerCustomerId: `seed-customer-${userId}` },
  });
  await db.checkoutIntent.upsert({
    where: { id: checkoutIntentId }, update: {},
    create: {
      id: checkoutIntentId, userId, provider, plan, providerSessionId: `seed-session-${userId}`,
      returnTo: "/feed", state: "completed", completedAt: START,
    },
  });
  await db.premiumMembership.upsert({
    where: { userId }, update: {},
    create: {
      id: `seed-membership-${userId}`, userId, provider, providerSubscriptionId, plan, state: "active",
      isBetaFree: true, currentPeriodEnd: new Date("2027-01-01T12:00:00Z"),
    },
  });
  await db.membershipStart.upsert({
    where: { checkoutIntentId }, update: {},
    create: { id: `seed-start-${userId}`, checkoutIntentId, userId, provider, providerSubscriptionId, plan, startedAt: START },
  });
}

async function seedAccounts(db: PrismaClient) {
  const { hashPassword } = await import("better-auth/crypto");
  for (const person of [...MEMBERS, ...MAKERS, STAFF, CUSTODIAN]) {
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
      where: { id }, create: { id, name, email, ...data }, update: {},
      select: {
        email: true, countryCode: true, phoneNumber: true, phoneNumberVerified: true, phoneConfirmedAt: true,
        adultOn: true, ageVerifiedAt: true, ageCheckTier: true,
      },
    });
    if (existingEmail !== email) continue;
    if (!isDeepStrictEqual(current, data)) await db.user.update({ where: { id }, data });
    const pixel = id === MAKERS[0].id;
    const details = pixel ? { oneLine: "Small games for short breaks.", themeId: 2 } : {};
    const page = await db.makerPage.upsert({
      select: { id: true, listed: true, photoKey: true, oneLine: true, themeId: true },
      where: { userId: id },
      create: { id: `seed-page-${handle}`, userId: id, handle, name, listed, photoKey, ...details },
      update: {},
    });
    if (page.listed !== listed || page.photoKey !== photoKey ||
        (pixel && (page.themeId !== details.themeId || page.oneLine !== details.oneLine)))
      await db.makerPage.update({ where: { userId: id }, data: { listed, photoKey, ...details } });
    if (pixel) await seedMaker(db, id, page.id);
    if (id === STAFF.id) await db.staffAssignment.upsert({
      where: { userId_role: { userId: id, role: "curator" } }, update: {},
      create: { id: "seed-curator", userId: id, role: "curator" },
    });
    if (!login) continue;
    const credentialId = `seed-credential-${id}`;
    if (!await db.account.findUnique({ where: { id: credentialId } })) {
      await db.account.create({
        data: {
          id: credentialId, userId: id, accountId: id, providerId: "credential",
          password: await hashPassword(FIXTURE_PASSWORD),
        },
      });
    }
    if (verified) {
      const attempt = `seed-check-${id}`;
      await db.ageCheckAttempt.upsert({
        where: { id: attempt }, update: {},
        create: {
          id: attempt, userId: id, provider: "fake", providerSessionId: attempt,
          tier: "face", status: "passed", createdAt: START, completedAt: START,
        },
      });
    }
    if (id === "seed-member-one" || id === "seed-member-three") await seedMembership(db, id);
  }
}

const repoFor = (game: typeof games[number]) => game.state === "waiting" ? outsideRepo : sampleRepo;

async function seedMaker(db: PrismaClient, userId: string, pageId: string) {
  await db.makerAgreement.upsert({
    where: { userId_version: { userId, version: "4" } }, update: {},
    create: { id: "seed-agreement-pixel", userId, version: "4", acceptedAt: START },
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
    where: { userId_installationId: { userId, installationId } }, update: {},
    create: { id: "seed-installation", userId, installationId, accountLogin },
  });
  await db.gitHubRepository.createMany({
    data: repositories.map((repo, i) => ({
      id: `seed-repository-${i}`, connectionId: connection.id, ...repo,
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
  { title: "A faster fall", body: "Each star you catch makes the next one fall faster.", publishedAt: new Date("2026-12-08T12:00:00Z") },
];

function pictures(publicId: string) {
  return ["right", "left", "middle"].map((side, position) => ({
    file: join(SAMPLE, `${position}.jpg`),
    key: `pictures/${publicId}/5eed00000000000${position}.jpg`,
    position,
    alt: `A flying saucer catches a star on the ${side} of the screen.`,
  }));
}

async function seedPage(db: PrismaClient, { id: gameId, publicId, state }: typeof games[number]) {
  const shots = pictures(publicId);
  for (const { file, ...shot } of shots) {
    const id = `seed-picture-${publicId}-${shot.position}`;
    await db.gamePicture.upsert({
      where: { id }, update: {},
      create: { id, gameId, ...shot, contentType: "image/jpeg", bytes: statSync(file).size, width: 800, height: 450 },
    });
  }
  if (state !== "live") return;
  for (const [position, post] of POSTS.entries()) {
    const id = `seed-update-${publicId}-${position}`;
    await db.gameUpdate.upsert({
      where: { id }, update: {}, create: { id, gameId, ...post, pictureKey: shots[position]!.key },
    });
  }
  for (const [position, award] of AWARDS.entries()) {
    const id = `seed-achievement-${publicId}-${award.code}`;
    await db.gameAchievement.upsert({
      where: { id }, update: {}, create: { id, gameId, position, ...award },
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
async function cleanPreview(db: PrismaClient, remote: boolean) {
  let local: Awaited<ReturnType<typeof getLocal>> | undefined;
  async function getLocal() {
    const { getPlatformProxy } = await import("wrangler");
    return getPlatformProxy<{ GAME_FILES: R2Bucket }>({
      persist: { path: ".wrangler/journeys/v3" }, remoteBindings: false,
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
    await purgePreviewAccounts({
      // Both clients use the same schema, with different generated runtimes.
      prisma: db as unknown as import("../src/lib/server/db.ts").PrismaClient,
      clock: systemClock, secret: process.env.BETTER_AUTH_SECRET || "ruken-synthetic-preview-accounts-only",
      files: {
        list,
        async delete(key) {
          if (!remote) return (await store()).delete(key);
          const keys = (await list(key)).filter(found => found === key);
          if (keys.length) await objects(new URLSearchParams(), keys);
        },
        async deleteAll(prefix) {
          if (!remote) return (await store()).deleteAll(prefix);
          const keys = await list(prefix);
          for (let i = 0; i < keys.length; i += 1000)
            await objects(new URLSearchParams(), keys.slice(i, i + 1000));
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

async function seedGame(db: PrismaClient, game: typeof games[number]) {
  const { id, publicId, slug, name, oneLine, makerUserId, pullId, commitSha, state } = game;
  const draft = state === "draft";
  const adult = id === "seed-game-night";
  const waiting = state === "waiting";
  // The pull needs a game before the game can point to its live or waiting pull.
  const current = await db.game.upsert({
    where: { id }, update: {}, create: { id, publicId, slug, name, makerUserId },
  });
  const repoFullName = repoFor(game);
  const file = previewFile(repoFullName);
  const bytes = file.bytes.length;
  await db.gamePull.upsert({
    where: { id: pullId }, update: {},
    create: { id: pullId, gameId: id, commitSha, fileCount: 1, totalBytes: bytes, connectHosts: [], pulledAt: new Date(0) },
  });
  const stored = await db.gameFile.upsert({
    where: { pullId_path: { pullId, path: "index.html" } }, update: {},
    create: { id: `seed-file-${publicId}`, pullId, path: "index.html", bytes, contentType: servedTypeFor("index.html").contentType },
  });
  if (stored.bytes !== bytes) await db.gameFile.update({ where: { id: stored.id }, data: { bytes } });
  const scan = scanFiles([file], { playsOffline: draft ? null : true, connectHosts: [] });
  await db.gamePullScan.upsert({
    where: { pullId }, update: {},
    create: { pullId, scannedAt: START, ...scan },
  });
  const answers = {
    state, oneLine, playsOn: "phone_and_computer", repoFullName, madeWith: "custom_web",
    livePullId: state === "live" ? pullId : null,
    pendingPullId: waiting ? pullId : null, pendingSince: waiting ? START : null,
    toFix: state === "sent_back" ? FIXES.map(fix => fix.part) : [],
    controls: ["gamepad", "touch", "keyboard_mouse"],
    about: draft ? null : `${oneLine} In this preview, guide your saucer under falling stars and try to catch ten in a row.`,
    releasedAt: id === "seed-game-cloud" ? new Date("2027-07-01T17:00:00Z")
      : id === "seed-game-soon" ? new Date("2027-06-01T17:00:00Z") : state === "live" ? START : null,
    playtestAsking: id === "seed-game-soon" || id === "seed-game-cloud",
    ...(draft ? {} : {
      playerModes: ["alone", "online"], languages: ["en"], genres: ["jumping"], moods: ["cozy"],
      serverAreas: ["anywhere"], goodToKnow: ["one_hand"], playsOffline: true,
      contentAnswers: {
        fighting: "none", scary: "none", language: "none", drugs: "none",
        nudity: adult ? "sex_or_nudity" : "none", gambling: "none", jokes: "none", lootBoxes: "none",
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
      where: { id: reviewId }, update: {},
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
      { id: "seed-report-tide", userId: MEMBERS[0].id, gameId: "seed-game-tide", reason: "broken", madeAt: START, changedAt: START },
      { id: "seed-report-bloom", userId: MEMBERS[1].id, gameId: "seed-game-bloom", reason: "ads", madeAt: START, changedAt: START },
    ],
    skipDuplicates: true,
  });
  await db.pageReport.upsert({
    where: { userId_pageUserId: { userId: MEMBERS[0].id, pageUserId: MAKERS[0].id } }, update: {},
    create: {
      id: "seed-report-pixel", userId: MEMBERS[0].id, pageUserId: MAKERS[0].id, reason: "scam",
      madeAt: START, changedAt: START,
    },
  });
}

const one = MEMBERS[0].id, two = MEMBERS[1].id, three = MEMBERS[2].id;
const four = MEMBERS[3].id, five = MEMBERS[4].id;
const pixel = MAKERS[0].id, moss = MAKERS[1].id;
const orbit = "seed-game-orbit", garden = "seed-game-moss", soon = "seed-game-soon";
const tide = "seed-game-tide", drift = "seed-game-drift", night = "seed-game-night";
const moment = (minutes: number) => new Date(Date.UTC(2026, 11, 4, 12, minutes));
const posted = (minutes: number) => ({ madeAt: moment(minutes), changedAt: moment(minutes) });

async function seedPlays(db: PrismaClient, now: number) {
  const plays = [
    [one, orbit, 120], [one, garden, 20], [two, orbit, 20], [two, garden, 20],
    [two, soon, 30], [moss, orbit, 20], [three, orbit, 9],
    [one, tide, 10, 0], [one, night, 20, 1], [one, drift, 20, 2], [five, garden, 20, 3],
  ] as const;
  const sessions = plays.map(([userId, gameId, minutes, daysAgo], i) => {
    const startedAt = daysAgo === undefined ? new Date(Date.UTC(2026, 11, 3, i * 3))
      : new Date(now - daysAgo * 86400000 - minutes * 60000);
    const expiresAt = new Date(startedAt.getTime() + 3 * 3_600_000);
    const pullId = games.find(game => game.id === gameId)!.pullId;
    const key = userId.split("-").at(-1) + "-" + gameId.slice("seed-game-".length);
    const passId = `seed-pass-${key}`.padEnd(22, "0");
    const id = `seed-play-${key}`.padEnd(22, "0");
    const basis = gameId === soon ? "playtest" : "member";
    return {
      pass: { id: passId, gameId, pullId, userId, madeAt: startedAt, createdAt: startedAt, expiresAt },
      session: { id, gameId, pullId, userId, passId, basis, startedAt, createdAt: startedAt, tokenHash: String(i).padStart(64, "0") },
      minutes,
    } as const;
  });
  await db.playPass.createMany({ data: sessions.map(row => row.pass), skipDuplicates: true });
  await db.playSession.createMany({ data: sessions.map(row => row.session), skipDuplicates: true });
  for (const { session: { id: sessionId, startedAt }, minutes } of sessions) {
    if (await db.playBeat.count({ where: { sessionId } })) continue;
    await db.playBeat.createMany({ data: Array.from({ length: minutes * 2 }, (_, i) => ({
      sessionId, attentive: true, receivedAt: new Date(startedAt.getTime() + (i + 1) * 30_000),
    })) });
  }
}

export const TASTES = [
  { id: "seedtastemoreorbit000000", direction: "more", value: orbit },
  { id: "seedtastelessdrift000000", direction: "less", value: drift },
] as const;

async function seedActions(db: PrismaClient) {
  const invite = { gameId: "seed-game-cloud", userId: one };
  await db.playtester.upsert({
    where: { gameId_userId: invite }, update: {},
    create: { ...invite, id: "seed-invite-cloud", state: "in", via: "invite", decidedAt: START },
  });
  for (const [followerId, makerId] of [
    [one, pixel], [pixel, one], [one, two], [two, one], [two, three], [three, two], [moss, pixel],
    [one, five], [five, one], [three, one],
  ] as const) {
    const key = { followerId, makerId };
    await db.makerFollow.upsert({
      where: { followerId_makerId: key }, update: {},
      create: { ...key, id: `${followerId}-follows-${makerId}`, followedAt: START },
    });
  }
  for (const gameId of [garden, tide, "seed-game-bloom"]) {
    for (const kind of ["like", "save", "repost"] as const) {
      const key = { userId: one, gameId, kind };
      await db.gameMark.upsert({
        where: { userId_gameId_kind: key }, update: {}, create: { ...key, id: `${gameId}-${kind}`, madeAt: moment(0) },
      });
    }
  }
  await db.gameFollow.upsert({
    where: { userId_gameId: { userId: one, gameId: garden } }, update: {},
    create: { id: "seed-follow-moss", userId: one, gameId: garden, followedAt: moment(0) },
  });
  for (const { id, direction, value } of TASTES) {
    const key = { userId: one, direction, kind: "game" as const, value };
    await db.feedTaste.upsert({
      where: { userId_direction_kind_value: key }, update: {}, create: { ...key, id, gameId: value, createdAt: moment(0) },
    });
  }
  await db.wishlist.upsert({
    where: { userId_gameId: { userId: one, gameId: soon } }, update: {},
    create: { id: "seed-wishlist-soon", userId: one, gameId: soon, addedAt: moment(0) },
  });
  for (const [fromId, toId, gameId, minute] of [
    [two, one, tide, 6], [pixel, one, tide, 5], [two, three, drift, 4],
    [two, three, night, 3], [two, one, night, 2], [two, one, orbit, 0],
  ] as const) {
    const key = { fromId, toId, gameId };
    await db.gameSend.upsert({
      where: { fromId_toId_gameId: key }, update: {},
      create: { ...key, id: `${fromId}-to-${toId}-${gameId}`, sentAt: moment(minute) },
    });
  }
  await db.yourTurnRemoval.upsert({
    where: { userId_gameId: { userId: one, gameId: orbit } }, update: {},
    create: { userId: one, gameId: orbit, removedAt: moment(1) },
  });
}

export const REVIEWS = [
  { id: "seedrevieworbitone000000", gameId: orbit, userId: one, stars: 5, playedSeconds: 7200, words: "I loved the last jump.", ...posted(10) },
  { id: "seedrevieworbittwo000000", gameId: orbit, userId: two, stars: 2, playedSeconds: 1200, yesCount: 1, ...posted(11) },
  { id: "seedrevieworbitmoss00000", gameId: orbit, userId: moss, stars: 4, playedSeconds: 1200, ...posted(12) },
  { id: "seedreviewmossone0000000", gameId: garden, userId: one, stars: 4, playedSeconds: 1200, ...posted(13) },
  { id: "seedreviewmosstwo0000000", gameId: garden, userId: two, stars: 3, playedSeconds: 1200, ...posted(14),
    hiddenAt: moment(20), hiddenReason: "other", hiddenById: STAFF.id },
  { id: "seedreviewsoontwo0000000", gameId: soon, userId: two, stars: 5, playedSeconds: 1800, fromPlaytest: true, ...posted(15) },
  { id: "seedreviewnightone000000", gameId: night, userId: one, stars: 4, playedSeconds: 1200, ...posted(16) },
  { id: "seedreviewmossfive000000", gameId: garden, userId: five, stars: 5, playedSeconds: 1200, ...posted(17) },
] as const;

async function seedReviews(db: PrismaClient) {
  for (const create of REVIEWS) {
    const { gameId, userId } = create;
    await db.playerReview.upsert({ where: { gameId_userId: { gameId, userId } }, update: {}, create });
  }
  const reviewId = REVIEWS[0].id;
  await db.reviewAnswer.upsert({
    where: { reviewId }, update: {}, create: { reviewId, userId: pixel, words: "Thanks for playing!", ...posted(16) },
  });
  const vote = { reviewId: REVIEWS[1].id, userId: one };
  await db.reviewVote.upsert({
    where: { reviewId_userId: vote }, update: {}, create: { ...vote, helpful: true, votedAt: moment(17) },
  });
  const report = { userId: two, reviewId, onAnswer: false };
  await db.reviewReport.upsert({
    where: { userId_reviewId_onAnswer: report }, update: {},
    create: { ...report, id: "seed-report-review", reason: "other", ...posted(18) },
  });
}

export const TALKS = [
  { id: "seedtalkorbitpinned00000", gameId: orbit, userId: pixel, title: "Welcome to Orbit Hop", pinnedAt: moment(22), ...posted(21) },
  { id: "seedtalkorbitclosed00000", gameId: orbit, userId: two, title: "First week scores", closedAt: moment(24), ...posted(23) },
  { id: "seedtalkorbitjumps000000", gameId: orbit, userId: one, title: "How do you reach the moon?", ...posted(25),
    likeCount: 1, replyCount: 3, lastReplyAt: moment(31) },
  { id: "seedtalkmossmaze00000000", gameId: garden, userId: two, title: "Which path is fastest?", ...posted(28) },
] as const;
const thread = TALKS[2].id;
const firstReply = "seedreplyorbitfirst00000";
export const REPLIES = [
  { id: firstReply, talkId: thread, userId: two, words: "Jump from the highest planet.", likeCount: 1, ...posted(26) },
  { id: "seedreplyorbitsecond0000", talkId: thread, parentId: firstReply, userId: one, words: "That worked!", ...posted(27) },
  { id: "seedreplyrestricted00000", talkId: thread, userId: three, words: "Try the blue planet.", ...posted(31) },
  { id: "seedreplyleaving00000000", talkId: thread, userId: "seed-leaving", words: "Old tip.", ...posted(32) },
] as const;

async function seedTalks(db: PrismaClient) {
  await db.user.createMany({ skipDuplicates: true, data: [
    { id: "seed-leaving", name: "Test Leaving", email: "leaving@" + TEST_EMAIL_DOMAIN, status: "pending_deletion" },
  ] });
  for (const create of TALKS) await db.talk.upsert({ where: { id: create.id }, update: {}, create });
  for (const create of REPLIES) await db.talkReply.upsert({ where: { id: create.id }, update: {}, create });
  // Upgrade an existing preview that predates the restricted reply.
  await db.talk.updateMany({
    where: { id: thread, replyCount: 2, lastReplyAt: moment(27) },
    data: { replyCount: 3, lastReplyAt: moment(31) },
  });
  const talk = { userId: two, talkId: thread };
  const reply = { userId: one, replyId: firstReply };
  await db.talkLike.upsert({
    where: { userId_talkId: talk }, update: {}, create: { ...talk, id: "seed-like-talk", likedAt: moment(29) },
  });
  await db.talkLike.upsert({
    where: { userId_replyId: reply }, update: {}, create: { ...reply, id: "seed-like-reply", likedAt: moment(30) },
  });
  const report = { userId: three, replyId: firstReply };
  await db.talkReport.upsert({
    where: { userId_replyId: report }, update: {}, create: { ...report, id: "seed-report-reply", reason: "other", ...posted(31) },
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
  const waiting = i === 1, fixed = i === 3;
  // The older Orbit question was fixed before the new one opened.
  const madeAt = inboxTime(waiting ? -3 * 1440 : fixed ? -120 : -60 + i);
  return {
    id: inboxId("thread", i), gameId, userId: one, topic: waiting ? "save" as const : "other" as const,
    state: fixed ? "fixed" as const : "open" as const, fixedAt: fixed ? inboxTime(-80) : null,
    madeAt, lastAt: answer ? inboxTime(fixed ? -90 : -20 + i) : madeAt,
  };
});
export const HELP_MESSAGES = questions.flatMap(([, maker, words, answer], i) => {
  const { id: threadId, madeAt, lastAt } = HELP_THREADS[i]!;
  return [
    { id: inboxId("question", i), threadId, userId: one, fromMaker: false, words, madeAt },
    ...(answer ? [{ id: inboxId("answer", i), threadId, userId: maker, fromMaker: true, words: answer, madeAt: lastAt,
      ...i === 5 ? { hiddenAt: inboxTime(-10), hiddenReason: "scam" as const, hiddenById: STAFF.id } : {} }] : []),
  ];
});

async function seedInbox(db: PrismaClient) {
  const voters = Array.from({ length: 12 }, (_, i) => "seed-voter-" + i);
  await db.user.createMany({ skipDuplicates: true, data: voters.map(id => ({
    id, name: "Test " + id, email: id + "@" + TEST_EMAIL_DOMAIN,
  })) });
  // The first voter has no page. Pixel already follows One with a listed page.
  await db.makerFollow.createMany({ skipDuplicates: true, data: [
    { id: inboxId("follow", 0), followerId: voters[0]!, makerId: one, followedAt: moment(32) },
  ] });
  const reviewId = REVIEWS[3].id;
  await db.reviewVote.createMany({ skipDuplicates: true, data: voters.map((userId, i) => ({
    reviewId, userId, helpful: true, votedAt: moment(33 + i),
  })) });
  const yesCount = await db.reviewVote.count({ where: { reviewId, helpful: true } });
  await db.playerReview.updateMany({ where: { id: reviewId, NOT: { yesCount } }, data: { yesCount } });
  await db.wishlist.createMany({ skipDuplicates: true, data: [
    { id: inboxId("wishlist", 0), gameId: tide, userId: one, addedAt: new Date("2026-11-30") },
  ] });
  await db.parentAsk.createMany({ skipDuplicates: true, data: [
    { id: inboxId("parent", 0), teenUserId: one, phoneHash: "a".repeat(64), tokenHash: "b".repeat(64),
      askedAt: moment(45), answeredAt: moment(46), answer: "yes" },
  ] });
  await db.gameFollow.createMany({ skipDuplicates: true, data: [
    { id: inboxId("follow", 1), gameId: night, userId: three, followedAt: moment(47) },
  ] });
  await db.updateTell.createMany({ skipDuplicates: true, data: [
    { updateId: "seed-update-testorbit2-1", askedAt: POSTS[1]!.publishedAt },
  ] });
  await db.talkSend.createMany({ skipDuplicates: true, data: [
    { id: inboxId("send", 0), fromId: two, toId: one, talkId: TALKS[0].id, sentAt: moment(48) },
  ] });
  await db.inboxState.createMany({ skipDuplicates: true, data: [
    { userId: one, seenAt: moment(28), changedAt: moment(28) },
  ] });
  await db.reportOutcome.createMany({ skipDuplicates: true, data: Array.from({ length: 22 }, (_, i) => ({
    id: inboxId("outcome", i), userId: i ? two : one, kind: i ? "talk" : "help_answer",
    outcome: i ? "left_up" : "taken_down", decidedAt: inboxTime(-10 - i),
  })) });
  await db.helpThread.createMany({ skipDuplicates: true, data: HELP_THREADS });
  await db.helpMessage.createMany({ skipDuplicates: true, data: HELP_MESSAGES });
  await db.helpReport.createMany({ skipDuplicates: true, data: [
    { id: inboxId("report", 0), userId: one, messageId: inboxId("answer", 4), reason: "spam",
      madeAt: inboxTime(-11), changedAt: inboxTime(-11) },
  ] });
}

/** Refuse before writing anything. Never print an address or phone number. */
async function seedPeople(db: PrismaClient, now: number) {
  const changedAt = moment(40);
  await db.personLimit.createMany({ skipDuplicates: true, data: [
    { userId: one, otherId: four, kind: "block", madeAt: changedAt },
    { userId: one, otherId: pixel, kind: "mute", madeAt: changedAt },
    { userId: one, otherId: three, kind: "restrict", madeAt: changedAt },
  ] });
  await db.friendSettings.createMany({ skipDuplicates: true, data: [{ userId: two, showEarned: false, changedAt }] });
  await db.pageExtra.createMany({ skipDuplicates: true, data: [{
    pageId: "seed-page-" + MEMBERS[0].handle, bannerKey: PAGE_BANNER,
    sections: ["activity", "reposts", "reviews", "games"], changedAt,
  }] });
  await db.gameMark.createMany({ skipDuplicates: true, data: [
    { id: "seed-five-repost", userId: five, gameId: garden, kind: "repost", madeAt: changedAt },
  ] });
  const award = "seed-achievement-" + GAMES[0].publicId;
  await db.gameAchievement.updateMany({ where: { id: award + "-five", hidden: false }, data: { hidden: true } });
  await db.playerAchievement.createMany({ skipDuplicates: true, data: [
    { userId: one, achievementId: award + "-first", earnedAt: new Date(now - 60000) },
    { userId: one, achievementId: award + "-five", earnedAt: new Date(now) },
  ] });
  // One and Three already follow Two.
  const followers = Array.from({ length: 23 }, (_, i) => ({
    id: "seed-fan-" + i, name: "Test Fan " + i, email: "fan-" + i + "@" + TEST_EMAIL_DOMAIN,
  }));
  await db.user.createMany({ skipDuplicates: true, data: followers });
  await db.makerPage.createMany({ skipDuplicates: true, data: followers.map(({ id, name }) => ({
    id: "page-" + id, userId: id, name, handle: id, listed: true,
  })) });
  await db.personLimit.createMany({ skipDuplicates: true, data: [
    { userId: followers[0]!.id, otherId: one, kind: "block", madeAt: changedAt },
  ] });
  await db.makerFollow.createMany({ skipDuplicates: true, data: followers.map(({ id }) => ({
    id: "follow-" + id, followerId: id, makerId: two, followedAt: changedAt,
  })) });
}

export async function seed(db: PrismaClient, remote = false) {
  const real = await db.user.count({
    where: { NOT: { OR: TEST_DOMAINS.map(endsWith => ({ email: { endsWith } })) } },
  });
  if (real) {
    throw new RealAccountsFound(`This database holds ${real} account(s) not marked as test data, so it is not the preview's.`);
  }
  const phones = await db.user.findMany({ where: { phoneNumber: { not: null } }, select: { phoneNumber: true } });
  if (phones.some(({ phoneNumber }) => phoneNumber === null || !isMadeUpNumber(phoneNumber))) {
    throw new RealAccountsFound("This database holds a phone number not marked as test data.");
  }
  await cleanPreview(db, remote);
  await seedAccounts(db);
  for (const game of games) {
    await seedGame(db, game);
    await seedPage(db, game);
  }
  await db.playtester.createMany({ skipDuplicates: true, data: [
    { gameId: "seed-game-soon", userId: "seed-member-one", state: "asked", via: "ask", askedAt: START },
    { gameId: "seed-game-soon", userId: "seed-member-two", state: "in", via: "link", decidedAt: START },
  ] });
  await seedReports(db);
  const now = systemClock.epochMs();
  await seedPlays(db, now);
  await seedActions(db);
  await seedReviews(db);
  await seedTalks(db);
  await seedInbox(db);
  await seedPeople(db, now);
  const { gameId, shape, id, key, file, metadata } = HELD_CLIP;
  await db.gameHeldClip.upsert({
    where: { id }, update: {},
    create: { id, gameId, shape, key, contentType: "video/mp4", bytes: statSync(join(ROOT, file)).size, ...metadata },
  });
  await db.gameUpdate.upsert({
    where: { id: "seed-update-waiting" }, update: {},
    create: { id: "seed-update-waiting", gameId, title: "New flowers", body: "Try growing a sunflower.",
      waiting: true, publishedAt: new Date("2026-12-01T00:00:00Z"), pictureKey: pictures(GAMES[4].publicId)[0]!.key },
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
  try {
    await seed(prisma, !target.local);
  } catch (error) {
    if (error instanceof RealAccountsFound) {
      console.error(`Refused: ${error.message}`);
      process.exit(1);
    }
    throw error;
  } finally {
    await prisma.$disconnect();
  }
  if (shouldUpload(target.local, process.env.CLOUDFLARE_API_TOKEN)) {
    const put = await putSamples(wranglerUpload);
    if (put.ok) console.log(`Put sample clips, pictures and games in ${PREVIEW_BUCKET}.`);
    else console.log(`::warning::The sample rows are written, but the files could not be put in ${PREVIEW_BUCKET}: ${put.why}`);
  } else if (!target.local) {
    console.log(`::warning::No CLOUDFLARE_API_TOKEN: the sample rows are written, but no file was put in ${PREVIEW_BUCKET}.`);
  }
  console.log(`Seeded ${games.length} games, ${CLIPS.length} clips, ${MAKERS.length} makers, ${MEMBERS.length} members and one curator.`);
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) await main();
