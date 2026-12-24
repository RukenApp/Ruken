import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { notBuilt } from "../not-built.ts";
import type { PostState } from "../ports.ts";
import type { Why } from "../states.ts";

/**
 * Puts a locked post where `afterLock()` says, and answers that, or null when it isn't locked any more. `rest` is what its look said without the
 * harm. `childsafety` calls it once the Owner says that it isn't harm, and nobody else does. Unit A7.
 */
export const fromLock: (tx: Prisma.TransactionClient, postId: string, rest: { to: "shown" } | { to: "sent_back"; why: Why }, now: Date) =>
  Promise<PostState | null> = notBuilt;
