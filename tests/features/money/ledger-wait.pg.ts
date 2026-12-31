// A change to the books waits for its turn longer than a page waits for anything else (inLedger), on Postgres.
import { expect, it } from "bun:test";
import pg from "pg";
import { inLedger } from "../../../src/features/money/store/ledger.ts";
import { createSharedClient, databasePerRequest } from "../../../src/lib/server/db.ts";
import { connectRequest } from "../../../src/lib/server/pool.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");

it("waits for a long change by someone else, past what one question may take", async () => {
  const other = new pg.Client({ connectionString: database });
  await other.connect();
  const after: Promise<unknown>[] = [];
  const client = createSharedClient(() => connectRequest(database, () => {}), PrismaClient as never);
  const request = databasePerRequest(
    () => client,
    work => after.push(work),
    true,
    200,
  );
  try {
    await other.query("BEGIN");
    await other.query("SELECT pg_advisory_xact_lock(hashtextextended('money:ledger', 0))");
    setTimeout(() => void other.query("COMMIT"), 1_000);
    let limit: string | undefined;
    await request({
      event: {} as never,
      resolve: async () => {
        limit = await inLedger(
          async tx => (await tx.$queryRaw<{ ms: string }[]>`SELECT current_setting('statement_timeout') AS ms`)[0]!.ms,
        );
        return new Response();
      },
    });
    expect(limit).toBe("1min");
  } finally {
    await Promise.all(after);
    await other.end();
  }
}, 20_000);
