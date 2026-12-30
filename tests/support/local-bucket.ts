// Share the persisted local R2 state with the journeys' wrangler dev process.
import { readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { seedHomeGame, uploadHomeGame } from "./seed-home-game.ts";
import { downloads, keyOf } from "../../src/features/pages/apps/downloads.ts";
import { checkTarget, seed, uploadSamples } from "../../scripts/seed-preview.ts";

interface Bindings {
  GAME_FILES: {
    put(key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
  };
}

// Chromium CI reaches its disposable Postgres service by container name. Keep that exception
// here, outside the preview command, and never give the journeys a remote uploader.
const url = process.env.TEST_DATABASE_URL;
if (!url || url !== process.env.DIRECT_DATABASE_URL || url !== process.env.DATABASE_URL)
  throw new Error("Journeys need one test database.");
const address = new URL(url);
const target = checkTarget(process.env);
const container =
  process.env.GITHUB_ACTIONS === "true" &&
  process.env.GITHUB_WORKFLOW === "CI" &&
  process.env.GITHUB_JOB === "journeys" &&
  address.protocol === "postgresql:" &&
  address.host === "postgres:5432" &&
  address.pathname === "/postgres" &&
  !address.search;
if (!(target.ok && target.local) && !container) throw new Error("Journeys need a local test database.");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  await seed(db);
  await seedHomeGame(db);
} finally {
  await db.$disconnect();
}

const proxy = await getPlatformProxy<Bindings>({
  persist: { path: ".wrangler/journeys/v3" },
  remoteBindings: false,
});
try {
  const put = async (key: string, bytes: Uint8Array, contentType: string) => {
    await proxy.env.GAME_FILES.put(key, bytes, { httpMetadata: { contentType } });
  };
  await uploadSamples((_, key, file, contentType) => put(key, readFileSync(file), contentType));
  await uploadHomeGame(put);
  // Something in the place of each of Ruken's own apps, which are only in the live bucket.
  for (const one of Object.values(downloads))
    await put(keyOf(one), new TextEncoder().encode("a stand-in for " + one.file), "application/octet-stream");
} finally {
  await proxy.dispose();
}
