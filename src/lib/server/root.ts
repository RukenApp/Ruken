// The composition root (spec section 11): the only file that reads the platform's env and knows Cloudflare's bindings.
// Everything else asks the request's Root for what it needs, so no other code needs Cloudflare and every test can
// build its own. SvelteKit 3 hands a Worker's bindings to no hook (there is no `platform.env`): they belong to the
// running request and are read from Cloudflare's own module.
import { env as platformEnv, waitUntil } from "cloudflare:workers";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { createSharedClient, poolOptions, prisma } from "./db.ts";

import { r2FileStore, type R2Bucket } from "../files/r2-store.ts";
import type { FileStore } from "../files/store.ts";

interface PrivateFeed {
  page(req: unknown): Promise<unknown>;
  notes(req: unknown): Promise<unknown>;
  health(): Promise<unknown>;
}

/** What a request can ask of the outside world. */
export interface Root {
  files: FileStore;
  feedPublic: string;
  privateFeed(): PrivateFeed | null;
  /** Asks the database the smallest question there is; throws when it cannot answer. */
  askDatabase(): Promise<void>;
  /**
   * This Worker's settings for the two outside services: Sentry's address and PostHog's project key (both public,
   * empty when the Worker has none).
   */
  services: { sentryDsn: string; posthogKey: string };
}

/** The bindings this Worker has (wrangler.jsonc). The database and the two services' settings are used in slice 1. */
interface Env {
  GAME_FILES: R2Bucket;
  FEED_PUBLIC?: string;
  PRIVATE?: { feed: PrivateFeed };
  HYPERDRIVE: { connectionString: string };
  SENTRY_DSN?: string;
  PUBLIC_POSTHOG_KEY?: string;
}

// The one client the whole Worker uses (db.ts says why), made when the first request needs it. The connection string
// is read per request, from that request's binding.
let workerClient: PrismaClient | undefined;

function sharedClient(): PrismaClient {
  workerClient ??= createSharedClient(
    () => new PrismaPg(poolOptions((platformEnv as Env).HYPERDRIVE.connectionString)).connect(),
    PrismaClient,
  );
  return workerClient;
}

/** The running request's Root, and the database client its connection goes through. */
export function rootOf(): { root: Root; client: () => PrismaClient; afterAnswer: (work: Promise<unknown>) => void } {
  const env = platformEnv as Env | undefined;
  if (env?.HYPERDRIVE === undefined) throw new Error("The Worker has no HYPERDRIVE binding (wrangler.jsonc).");
  if (env.GAME_FILES === undefined) throw new Error("The Worker has no GAME_FILES binding (wrangler.jsonc).");
  return {
    client: sharedClient,
    afterAnswer: waitUntil,
    root: {
      files: r2FileStore(env.GAME_FILES),
      feedPublic: env.FEED_PUBLIC ?? "",
      privateFeed: () => env.PRIVATE?.feed ?? null,
      askDatabase: async () => {
        await prisma().$queryRaw`SELECT 1`;
      },
      services: { sentryDsn: env.SENTRY_DSN ?? "", posthogKey: env.PUBLIC_POSTHOG_KEY ?? "" },
    },
  };
}
