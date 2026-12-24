import { MAKERS, MEMBERS } from "../../../../scripts/seed-preview.ts";
import type { Drive, Made } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
/** A live game whose store is on, or off already. */
async function selling(db: Db, off: boolean, makerUserId: string = MAKERS[0].id, reporter?: string) {
  const slug = "selling-" + ++made, publicId = "selling" + String.fromCharCode(97 + Math.floor(made / 26), 97 + made % 26) + "a", at = new Date();
  const { id: gameId } = await db.game.create({ data: { name: "Waves", oneLine: "Catch a wave.", publicId, slug, makerUserId,
    playsOn: "computer_only", repoFullName: "example/waves", ageRating: "age_7" } });
  await db.gamePull.create({ data: { id: slug, gameId, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 3, connectHosts: [], pulledAt: at } });
  await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: slug } });
  await db.gameExtra.create({ data: { gameId, code: "red-hat", kind: "keep", name: "Red hat", says: "A hat.", priceCents: 299, version: 1, position: 0, acceptedAt: at } });
  if (off) await db.gameStoreOff.create({ data: { gameId, why: "Too many reports", byId: MEMBERS[0].id, at } });
  if (reporter) await db.gameReport.create({ data: { userId: reporter, gameId, reason: "other", madeAt: at, changedAt: at } });
  return { slug, gameId, at };
}
const drive = (action: string, off: boolean, why?: string, says: Pick<Made, "why"> = {}): Drive => ({
  press: "POST /api/staff/games/[slug]/store", action, own: ["writer", "reporter"], make: async (db, { writer, reporter }) => {
    const { slug, gameId, at } = await selling(db, !off, writer, reporter);
    // An old page shows an earlier stop than the one there is now.
    const sent = off ? { body: { off, why } } : { body: { off, at: at.toISOString() }, stale: { off, at: new Date(at.getTime() - 1000).toISOString() } };
    return { params: { slug }, ...sent, subject: { kind: "game", id: gameId }, ...says };
  },
});

export const drives: Drive[] = [
  drive("game.store_off", true, " It never unlocks. Call 312-555-0101. ", { why: "It never unlocks. Call •••." }),
  drive("game.store_on", false),
];
