import { PrismaPg } from "@prisma/adapter-pg";
import type { PrismaClient } from "../../src/lib/server/db.ts";
import { PrismaClient as Client } from "./generated/prisma/client.ts";

/**
 * A client for one read, and something that happens in the middle of it: right before the first query `before` matches.
 * Prisma reads a row and what it belongs to in two queries, and this is how a test gets between them.
 */
export async function betweenReads<T>(
  url: string,
  before: RegExp,
  happens: () => Promise<unknown>,
  read: (db: PrismaClient) => Promise<T>,
): Promise<T> {
  const factory = new PrismaPg({ connectionString: url }),
    connect = factory.connect.bind(factory);
  let left = 1;
  factory.connect = async () => {
    const adapter = await connect(),
      queryRaw = adapter.queryRaw.bind(adapter);
    adapter.queryRaw = async query => {
      if (left && before.test(query.sql)) {
        left = 0;
        await happens();
      }
      return queryRaw(query);
    };
    return adapter;
  };
  const client = new Client({ adapter: factory });
  try {
    const answer = await read(client as unknown as PrismaClient);
    if (left) throw new Error("no query matched " + before);
    return answer;
  } finally {
    await client.$disconnect();
  }
}
