// The composition root (spec section 11): the only file that reads the platform's env and knows Cloudflare's bindings.
// Everything else asks the request's Root for what it needs, so no other code needs Cloudflare and every test can
// build its own. SvelteKit 3 hands a Worker's bindings to no hook (there is no `platform.env`): they belong to the
// running request and are read from Cloudflare's own module.
import { env as platformEnv, waitUntil } from "cloudflare:workers";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { createSharedClient, poolOptions, prisma } from "./db.ts";

/** What a request can ask of the outside world. */
export interface Root {
  /** Asks the database the smallest question there is; throws when it cannot answer. */
  askDatabase(): Promise<void>;
  /**
   * This Worker's settings for the two outside services: Sentry's address and PostHog's project key (both public,
   * empty when the Worker has none), and which copy of the app this is (`production` only on the deploy).
   */
  services: { sentryDsn: string; posthogKey: string; environment: string | undefined };
}

/** The bindings this Worker has (wrangler.jsonc). The database and the two services' settings are used in slice 1. */
interface Env {
  HYPERDRIVE: { connectionString: string };
  SENTRY_DSN?: string;
  PUBLIC_POSTHOG_KEY?: string;
  ENVIRONMENT?: string;
}

// The one client the whole Worker uses (db.ts says why), made when the first request needs it. The connection string
// is read per request, from that request's binding.
let workerClient: PrismaClient | undefined;
let databaseUrl = "";

function sharedClient(): PrismaClient {
  workerClient ??= createSharedClient(
    () => new PrismaPg(poolOptions(databaseUrl)).connect(),
    PrismaClient,
  );
  return workerClient;
}

/** The running request's Root, and the database client its connection goes through. */
export function rootOf(): { root: Root; client: () => PrismaClient; afterAnswer: (work: Promise<unknown>) => void } {
  const env = platformEnv as Env | undefined;
  if (env?.HYPERDRIVE === undefined) throw new Error("The Worker has no HYPERDRIVE binding (wrangler.jsonc).");
  databaseUrl = env.HYPERDRIVE.connectionString;
  return {
    client: sharedClient,
    afterAnswer: waitUntil,
    root: {
      askDatabase: async () => {
        await prisma().$queryRaw`SELECT 1`;
      },
      services: { sentryDsn: env.SENTRY_DSN ?? "", posthogKey: env.PUBLIC_POSTHOG_KEY ?? "", environment: env.ENVIRONMENT },
    },
  };
}
