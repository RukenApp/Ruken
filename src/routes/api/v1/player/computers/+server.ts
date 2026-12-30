import { accountsOf } from "../../../../../features/accounts/accounts.ts";
import { reads, saves } from "../player.server.ts";

/** The computers that may act for them. `here` is the one that asks. */
export const GET = reads(async ({ locals: { viewer, root } }) => ({
  computers: (await accountsOf(root).computersOf(viewer.userId)).map(({ id, name, createdAt, lastUsedAt }) => ({
    id,
    name,
    createdAt,
    lastUsedAt,
    here: id === viewer.sessionId,
  })),
}));
export const PUT = saves(async ({ locals: { viewer, root } }, { id, name }) =>
  typeof id === "string" && typeof name === "string" ? accountsOf(root).renameComputer(viewer.userId, id, name) : null,
);
export const DELETE = saves(async ({ locals: { viewer, root } }, { id }) =>
  typeof id === "string" ? accountsOf(root).removeComputer(viewer.userId, id) : null,
);
