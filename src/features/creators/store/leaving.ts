import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { notBuilt } from "../not-built.ts";

/** What the purge takes of somebody who posted: section 8.2 of the Slice 10a spec. It answers the keys of the files that go. Unit A8. */
export const closeCreator: (tx: Prisma.TransactionClient, userId: string, now: Date) => Promise<string[]> = notBuilt;
