import { MAKERS, MEMBERS } from "../../../../scripts/seed-preview.ts";
import { played } from "../../../support/press.ts";
import type { Drive, Made } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
let made = 0;
/** An extra or an achievement that waits for a check, in a game that is live or that waits too. */
async function waiting(db: Db, kind: "extra" | "achievement", live: boolean, makerUserId: string = MAKERS[0].id) {
  const code = "listing-" + ++made,
    publicId = "listing" + String.fromCharCode(97 + Math.floor(made / 26), 97 + (made % 26)) + "a",
    at = new Date();
  const { id: gameId } = await db.game.create({
    data: {
      name: "Waves",
      oneLine: "Catch a wave.",
      publicId,
      slug: code,
      makerUserId,
      playsOn: "computer_only",
      repoFullName: "example/waves",
      ageRating: "age_7",
    },
  });
  await db.gamePull.create({
    data: { id: code, gameId, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 3, connectHosts: [], pulledAt: at },
  });
  await db.game.update({
    where: { id: gameId },
    data: live ? { state: "live", livePullId: code } : { state: "waiting", pendingPullId: code, pendingSince: at },
  });
  const sent = { gameId, code, state: "waiting", version: 1, sentAt: at } as const;
  const { id } =
    kind === "extra"
      ? await db.extraDraft.create({
          data: { ...sent, kind: "keep", name: "Sky levels", says: "Ten more levels.", priceCents: 299 },
        })
      : await db.achievementDraft.create({
          data: { ...sent, title: "Dry feet", description: "Never touch the water." },
        });
  return { id, gameId };
}
const answer = (action: string, kind: "extra" | "achievement", order: object, detail?: object): Drive => ({
  press: "POST /api/staff/listings/[listing=id]",
  action,
  own: ["writer"],
  room: "games",
  make: async (db, { writer }) => {
    // The line is about the game when that isn't out, as its own waiting version is what they play.
    const game = action === "game.look",
      { id, gameId } = await waiting(db, kind, !game, writer),
      subject = game ? { kind: "game", id: gameId } : { kind, id };
    if (action === "listing.accept") await played(db, { kind, id });
    return {
      params: { listing: id },
      body: { ...order, version: 1 },
      stale: { ...order, version: 2 },
      subject,
      detail: game ? { listing: id } : detail,
    };
  },
});

/** A live game whose store is on, or off already. */
async function selling(db: Db, off: boolean, makerUserId: string = MAKERS[0].id, reporter?: string) {
  const slug = "selling-" + ++made,
    publicId = "selling" + String.fromCharCode(97 + Math.floor(made / 26), 97 + (made % 26)) + "a",
    at = new Date();
  const { id: gameId } = await db.game.create({
    data: {
      name: "Waves",
      oneLine: "Catch a wave.",
      publicId,
      slug,
      makerUserId,
      playsOn: "computer_only",
      repoFullName: "example/waves",
      ageRating: "age_7",
    },
  });
  await db.gamePull.create({
    data: { id: slug, gameId, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 3, connectHosts: [], pulledAt: at },
  });
  await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: slug } });
  await db.gameExtra.create({
    data: {
      gameId,
      code: "red-hat",
      kind: "keep",
      name: "Red hat",
      says: "A hat.",
      priceCents: 299,
      version: 1,
      position: 0,
      acceptedAt: at,
    },
  });
  if (off) await db.gameStoreOff.create({ data: { gameId, why: "Too many reports", byId: MEMBERS[0].id, at } });
  if (reporter)
    await db.gameReport.create({ data: { userId: reporter, gameId, reason: "other", madeAt: at, changedAt: at } });
  return { slug, gameId, at };
}
const drive = (action: string, off: boolean, why?: string, says: Pick<Made, "why"> = {}): Drive => ({
  press: "POST /api/staff/games/[slug]/store",
  action,
  own: ["writer", "reporter"],
  make: async (db, { writer, reporter }) => {
    const { slug, gameId, at } = await selling(db, !off, writer, reporter);
    // An old page shows an earlier stop than the one there is now.
    const sent = off
      ? { body: { off, why } }
      : { body: { off, at: at.toISOString() }, stale: { off, at: new Date(at.getTime() - 1000).toISOString() } };
    return { params: { slug }, ...sent, subject: { kind: "game", id: gameId }, ...says };
  },
});

export const drives: Drive[] = [
  ...(["extra", "achievement"] as const).flatMap(kind => [
    { ...answer("listing.look", kind, { do: "look" }), again: true as const },
    { ...answer("game.look", kind, { do: "look" }), again: true as const },
    answer("listing.accept", kind, { decision: "accepted" }),
    answer(
      "listing.send_back",
      kind,
      { decision: "sent_back", reasons: ["rude", "something_else"], note: "Ask sam@example.test" },
      { rude: true, something_else: true },
    ),
  ]),
  drive("game.store_off", true, " It never unlocks. Call 312-555-0101. ", { why: "It never unlocks. Call •••." }),
  drive("game.store_on", false),
];
