// The preview seed (spec slice 1, criterion 7): test data for the Neon `preview` branch, never production. The preview
// workflow runs it as `pnpm seed:preview` after `prisma migrate deploy`, on every push, so it is idempotent: every row
// has a fixed id, and a second run finds each one and changes nothing.
//
// Where it may write: this machine's own Postgres (CI's postgres service, a builder's container), or any other address
// only from the preview workflow's own job (GitHub sets GITHUB_WORKFLOW and GITHUB_JOB; the deploy's are different). It
// refuses before it connects, and it refuses a database that holds an account not marked as test data, so a production
// address handed to it by mistake is never written.
//
// Test data is marked three ways: ids start with "seed-", names with "Test ", and every email is at test.ruken.invalid
// (a domain that can never receive mail). Clips are the test kit's own sample MP4s (scripts/sample-clips.sh), never a
// maker's, uploaded to the preview bucket when the preview key is there.
import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

export const MAKERS = [
  { id: "seed-maker-pixel", name: "Test Maker Pixel", email: `maker-pixel@${TEST_EMAIL_DOMAIN}`, handle: "test-pixel" },
  { id: "seed-maker-moss", name: "Test Maker Moss", email: `maker-moss@${TEST_EMAIL_DOMAIN}`, handle: "test-moss" },
] as const;

export const MEMBERS = [
  { id: "seed-member-one", name: "Test Player One", email: `player-one@${TEST_EMAIL_DOMAIN}` },
  { id: "seed-member-two", name: "Test Player Two", email: `player-two@${TEST_EMAIL_DOMAIN}` },
  { id: "seed-member-three", name: "Test Player Three", email: `player-three@${TEST_EMAIL_DOMAIN}` },
] as const;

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
] as const;

// Key: clips/<publicId>/<shape>-<16 hex>.mp4, as every clip's (GameClip.key).
const clip = (gameIndex: number, shape: "upright" | "wide", hex: string) => {
  const game = GAMES[gameIndex]!;
  return {
    id: `seed-clip-${game.publicId}-${shape}`,
    gameId: game.id,
    shape,
    key: `clips/${game.publicId}/${shape}-${hex}.mp4`,
    file: `src/stories/clips/${shape === "upright" ? "tall" : "wide"}.mp4`,
  };
};

/** The first game has clips of both shapes; the others one each. */
export const CLIPS = [
  clip(0, "upright", "5eed00000000a001"),
  clip(0, "wide", "5eed00000000a002"),
  clip(1, "upright", "5eed00000000b001"),
  clip(2, "wide", "5eed00000000c002"),
] as const;

export type Upload = (bucket: string, key: string, file: string) => Promise<void>;

/** Puts every sample clip into the preview bucket. A put of the same key replaces it, so a second run is the same. */
export async function uploadClips(upload: Upload) {
  for (const one of CLIPS) await upload(PREVIEW_BUCKET, one.key, join(ROOT, one.file));
}

/**
 * Puts the clips in, and says what went wrong instead of stopping when it cannot: a preview without its clips is still a
 * preview, so a key that may not write to the bucket is told loudly in the run, never by a failed preview.
 */
export async function putClips(upload: Upload): Promise<{ ok: true } | { ok: false; why: string }> {
  try {
    await uploadClips(upload);
    return { ok: true };
  } catch (error) {
    const said = error instanceof Error ? error.message : String(error);
    return { ok: false, why: said.split("\n")[0]!.slice(0, 300) };
  }
}

/** The preview's own wrangler (the lockfile's), with the preview key the workflow hands this step. */
const wranglerUpload: Upload = async (bucket, key, file) => {
  execFileSync(
    "pnpm",
    ["exec", "wrangler", "r2", "object", "put", `${bucket}/${key}`, "--file", file, "--content-type", "video/mp4", "--remote"],
    { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] },
  );
};

/** The part of Prisma's client the seed uses, so it is the same with Node's client and in a test. */
interface Db {
  user: {
    count(args: { where: object }): Promise<number>;
    upsert(args: { where: { id: string }; create: object; update: object }): Promise<unknown>;
  };
  makerPage: { upsert(args: { where: { userId: string }; create: object; update: object }): Promise<unknown> };
  game: {
    upsert(args: { where: { id: string }; create: object; update: object }): Promise<{ state: string; livePullId: string | null } | null>;
    update(args: { where: { id: string }; data: object }): Promise<unknown>;
  };
  gamePull: {
    findUnique(args: { where: { id: string } }): Promise<unknown>;
    create(args: { data: object }): Promise<unknown>;
  };
  gameClip: { upsert(args: { where: { id: string }; create: object; update: object }): Promise<unknown> };
}

export class RealAccountsFound extends Error {}

/** Writes the test rows. Refuses a database that holds any account not marked as test data. */
export async function seed(db: Db) {
  const real = await db.user.count({ where: { NOT: { email: { endsWith: `@${TEST_EMAIL_DOMAIN}` } } } });
  if (real > 0) {
    throw new RealAccountsFound(`This database holds ${real} account(s) not marked as test data, so it is not the preview's.`);
  }
  for (const person of [...MAKERS, ...MEMBERS]) {
    const { id, name, email } = person;
    await db.user.upsert({ where: { id }, create: { id, name, email }, update: {} });
  }
  for (const maker of MAKERS) {
    await db.makerPage.upsert({
      where: { userId: maker.id },
      create: { id: `seed-page-${maker.handle}`, userId: maker.id, handle: maker.handle, name: maker.name },
      update: {},
    });
  }
  for (const game of GAMES) {
    const { id, publicId, slug, name, oneLine, makerUserId, pullId, commitSha } = game;
    // A live game has every answer (Game_answered_check) and a pull to serve (Game_live_check). The pull names its game,
    // so the game is made first as a draft, then its pull, then it goes live on that pull.
    const answers = { oneLine, playsOn: "phone_and_computer", repoFullName: "ruken-test/sample-game", ageRating: "age_7" };
    const current = await db.game.upsert({ where: { id }, create: { id, publicId, slug, name, makerUserId, ...answers }, update: {} });
    // A pull is only ever added (GamePull_append_only), so it is made once and never written again.
    if ((await db.gamePull.findUnique({ where: { id: pullId } })) === null) {
      await db.gamePull.create({
        data: { id: pullId, gameId: id, commitSha, fileCount: 1, totalBytes: 1, connectHosts: [], pulledAt: new Date(0) },
      });
    }
    if (current?.state !== "live" || current.livePullId !== pullId)
      await db.game.update({ where: { id }, data: { state: "live", livePullId: pullId } });
  }
  for (const one of CLIPS) {
    const { id, gameId, shape, key, file } = one;
    const bytes = statSync(join(ROOT, file)).size;
    await db.gameClip.upsert({ where: { id }, create: { id, gameId, shape, key, contentType: "video/mp4", bytes }, update: {} });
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
    await seed(prisma as unknown as Db);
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
    const put = await putClips(wranglerUpload);
    if (put.ok) console.log(`Put ${CLIPS.length} sample clips in ${PREVIEW_BUCKET}.`);
    else console.log(`::warning::The clip rows are written, but the clips could not be put in ${PREVIEW_BUCKET}: ${put.why}`);
  } else if (!target.local) {
    console.log(`::warning::No CLOUDFLARE_API_TOKEN: the clip rows are written, but no clip was put in ${PREVIEW_BUCKET}.`);
  }
  console.log(`Seeded ${GAMES.length} games, ${CLIPS.length} clips, ${MAKERS.length} makers and ${MEMBERS.length} accounts.`);
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) await main();
