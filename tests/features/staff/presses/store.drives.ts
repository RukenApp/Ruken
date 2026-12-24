import { MAKERS } from "../../../../scripts/seed-preview.ts";
import { played } from "../../../support/press.ts";
import type { Drive } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
/** An extra or an achievement that waits for a check, in a game that is live or that waits too. */
async function waiting(db: Db, kind: "extra" | "achievement", live: boolean, makerUserId: string = MAKERS[0].id) {
  const code = "listing-" + ++made, publicId = "listing" + String.fromCharCode(97 + Math.floor(made / 26), 97 + made % 26) + "a", at = new Date();
  const { id: gameId } = await db.game.create({ data: { name: "Waves", oneLine: "Catch a wave.", publicId, slug: code, makerUserId,
    playsOn: "computer_only", repoFullName: "example/waves", ageRating: "age_7" } });
  await db.gamePull.create({ data: { id: code, gameId, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 3, connectHosts: [], pulledAt: at } });
  await db.game.update({ where: { id: gameId }, data: live ? { state: "live", livePullId: code } : { state: "waiting", pendingPullId: code, pendingSince: at } });
  const sent = { gameId, code, state: "waiting", version: 1, sentAt: at } as const;
  const { id } = kind === "extra" ? await db.extraDraft.create({ data: { ...sent, kind: "keep", name: "Sky levels", says: "Ten more levels.", priceCents: 299 } })
    : await db.achievementDraft.create({ data: { ...sent, title: "Dry feet", description: "Never touch the water." } });
  return { id, gameId };
}
const drive = (action: string, kind: "extra" | "achievement", order: object, detail?: object): Drive => ({
  press: "POST /api/staff/listings/[listing=id]", action, own: ["writer"], room: "games", make: async (db, { writer }) => {
    // The line is about the game when that isn't out, as its own waiting version is what they play.
    const game = action === "game.look", { id, gameId } = await waiting(db, kind, !game, writer), subject = game ? { kind: "game", id: gameId } : { kind, id };
    if (action === "listing.accept") await played(db, { kind, id });
    return { params: { listing: id }, body: { ...order, version: 1 }, stale: { ...order, version: 2 }, subject, detail: game ? { listing: id } : detail };
  },
});

export const drives: Drive[] = (["extra", "achievement"] as const).flatMap(kind => [
  { ...drive("listing.look", kind, { do: "look" }), again: true as const },
  { ...drive("game.look", kind, { do: "look" }), again: true as const },
  drive("listing.accept", kind, { decision: "accepted" }),
  drive("listing.send_back", kind, { decision: "sent_back", reasons: ["rude", "something_else"], note: "Ask sam@example.test" }, { rude: true, something_else: true }),
]);
