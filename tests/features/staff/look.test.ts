import { expect, it } from "bun:test";
import { revision } from "../../../src/features/staff/case.ts";
import { decideGame, decideListing } from "../../../src/features/staff/rooms/games.ts";

// Only a look that says the browser can run an Unreal game may open one. Opened, it counts as played, and then it can be accepted.
it("takes only a plain yes for a browser that can run an Unreal game", async () => {
  const told: unknown[] = [],
    waiting = {
      id: "game",
      state: "in_review",
      pendingPullId: "pull",
      livePullId: null,
      pendingSince: null,
      changedAt: null,
    };
  const access = {
    userId: "staff",
    slug: "test-game",
    power: "games",
    staff: { id: "staff", powers: ["games"] },
    checks: {
      requireStaff: async () => {},
      limit: async () => ({ allowed: true }),
      gameForReview: async () => waiting,
      look: async (...[, , runs]: unknown[]) => {
        told.push(runs);
        return {};
      },
      lookListing: async (...[, , , runs]: unknown[]) => {
        told.push(runs);
        return {};
      },
    },
  } as never;
  for (const runs of [true, false, undefined, "true"]) {
    await decideGame(access, { do: "look", version: revision(waiting as never), runs }, {} as never);
    await decideListing(access, { do: "look", version: 1, runs }, { params: { listing: "extra" } } as never);
  }
  expect(told).toEqual([true, true, false, false, false, false, false, false]);
});
