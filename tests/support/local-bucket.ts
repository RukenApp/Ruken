// Share the persisted local R2 state with the journeys' wrangler dev process.
import { readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { checkTarget, seed, uploadClips } from "../../scripts/seed-preview.ts";

interface Bindings {
  GAME_FILES: { put(key: string, bytes: Uint8Array, options: { httpMetadata: { contentType: string } }): Promise<unknown> };
}

// Chromium CI reaches its disposable Postgres service by container name. Keep that exception
// here, outside the preview command, and never give the journeys a remote uploader.
const url = process.env.TEST_DATABASE_URL;
if (!url || url !== process.env.DIRECT_DATABASE_URL || url !== process.env.DATABASE_URL)
  throw new Error("Journeys need one test database.");
const address = new URL(url);
const target = checkTarget(process.env);
const container = process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_WORKFLOW === "CI" &&
  process.env.GITHUB_JOB === "journeys" && address.protocol === "postgresql:" && address.host === "postgres:5432" &&
  address.pathname === "/postgres" && !address.search;
if (!(target.ok && target.local) && !container) throw new Error("Journeys need a local test database.");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  await seed(db as unknown as Parameters<typeof seed>[0]);
} finally {
  await db.$disconnect();
}

const proxy = await getPlatformProxy<Bindings>({
  persist: { path: ".wrangler/journeys/v3" },
  remoteBindings: false,
});
try {
  await uploadClips(async (_, key, file, contentType) => {
    await proxy.env.GAME_FILES.put(key, readFileSync(file), { httpMetadata: { contentType } });
  });
} finally {
  await proxy.dispose();
}
