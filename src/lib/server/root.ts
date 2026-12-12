// The composition root (spec section 11): the only file that reads the platform's env and knows Cloudflare's bindings.
// Everything else asks the request's Root for what it needs, so no other code needs Cloudflare and every test can
// build its own. SvelteKit 3 hands a Worker's bindings to no hook (there is no `platform.env`): they belong to the
// running request and are read from Cloudflare's own module.
import { env as platformEnv } from "cloudflare:workers";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { createSharedClient, prisma } from "./db.ts";

/** What a request can ask of the outside world. */
export interface Root {
  /** Asks the database the smallest question there is; throws when it cannot answer. */
  askDatabase(): Promise<void>;
}

/** The bindings this Worker has (wrangler.jsonc). Only the database is used in slice 1. */
interface Env {
  HYPERDRIVE: { connectionString: string };
}

// Each request keeps its pool to one connection: Hyperdrive pools the real connections in front of Neon.
const POOL_MAX = 1;

// The one client the whole Worker uses (db.ts says why), made when the first request needs it. The connection string
// is read per request, from that request's binding.
let workerClient: PrismaClient | undefined;
let databaseUrl = "";

function sharedClient(): PrismaClient {
  workerClient ??= createSharedClient(
    () => new PrismaPg({ connectionString: databaseUrl, max: POOL_MAX }).connect(),
    PrismaClient,
  );
  return workerClient;
}

/** The running request's Root, and the database client its connection goes through. */
export function rootOf(): { root: Root; client: () => PrismaClient } {
  const env = platformEnv as Env | undefined;
  if (env?.HYPERDRIVE === undefined) throw new Error("The Worker has no HYPERDRIVE binding (wrangler.jsonc).");
  databaseUrl = env.HYPERDRIVE.connectionString;
  return {
    client: sharedClient,
    root: {
      askDatabase: async () => {
        await prisma().$queryRaw`SELECT 1`;
      },
    },
  };
}
