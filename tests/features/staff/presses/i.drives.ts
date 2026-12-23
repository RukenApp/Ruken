import type { Drive } from "./drive.ts";

let made = 0;
/** A review the AI hid, which is still reported, on a game of its own. */
const hidden = (action: string, go: string, reason?: string): Drive => ({
  press: "POST /api/staff/held/[id=id]", action, own: ["writer", "reporter", "maker"], room: "held", limit: "api:staff:held:", status: 204,
  make: async (db, { writer, reporter, maker }) => {
    const n = String(++made).padStart(4, "0"), at = new Date(), id = "hiddenreview" + n, held = "hiddenpost" + n;
    const person = async (is: string) => (await db.user.create({ data: { name: "Pebble", email: is + n + "@hidden.example.test" } })).id;
    const makerUserId = maker ?? await person("maker"), userId = writer ?? await person("writer"), reporterId = reporter ?? await person("reporter");
    const { id: gameId } = await db.game.create({ data: { publicId: "hidden" + n.replace(/\d/g, digit => "abcdefghij"[Number(digit)]!), slug: "hidden-game-" + n, name: "Hidden " + n, makerUserId } });
    await db.playerReview.create({ data: { id, gameId, userId, stars: 1, words: "Free coins", playedSeconds: 1200, madeAt: at, changedAt: at, hiddenAt: at, hiddenReason: "scam" } });
    await db.reviewReport.create({ data: { userId: reporterId, reviewId: id, onAnswer: false, reason: "scam", madeAt: at, changedAt: at } });
    await db.heldPost.create({ data: { id: held, kind: "review", postId: id, aiCallId: "hidden-call-" + n, hiddenAt: at } });
    return { params: { id: held }, body: { do: go }, subject: { kind: "review", id }, detail: { reports: 1, ...reason && { reason } } };
  },
});

/** Unit I's presses. */
export const drives: Drive[] = [hidden("held.keep_hidden", "keep-hidden", "scam"), hidden("held.put_back", "put-back")];
