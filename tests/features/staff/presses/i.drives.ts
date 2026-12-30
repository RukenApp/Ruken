import type { Drive } from "./drive.ts";

let made = 0;
/** A review the AI hid, which is still reported, on a game of its own. */
const hidden = (action: string, go: string, reason?: string): Drive => ({
  press: "POST /api/staff/held/[id=id]",
  action,
  own: ["writer", "reporter", "maker"],
  room: "held",
  limit: "api:staff:held:",
  status: 204,
  make: async (db, { writer, reporter, maker }) => {
    const n = String(++made).padStart(4, "0"),
      at = new Date(),
      id = "hiddenreview" + n,
      held = "hiddenpost" + n;
    const person = async (is: string) =>
      (await db.user.create({ data: { name: "Pebble", email: is + n + "@hidden.example.test" } })).id;
    const makerUserId = maker ?? (await person("maker")),
      userId = writer ?? (await person("writer")),
      reporterId = reporter ?? (await person("reporter"));
    const { id: gameId } = await db.game.create({
      data: {
        publicId: "hidden" + n.replace(/\d/g, digit => "abcdefghij"[Number(digit)]!),
        slug: "hidden-game-" + n,
        name: "Hidden " + n,
        makerUserId,
      },
    });
    await db.playerReview.create({
      data: {
        id,
        gameId,
        userId,
        stars: 1,
        words: "Free coins",
        playedSeconds: 1200,
        madeAt: at,
        changedAt: at,
        hiddenAt: at,
        hiddenReason: "scam",
      },
    });
    await db.reviewReport.create({
      data: { userId: reporterId, reviewId: id, onAnswer: false, reason: "scam", madeAt: at, changedAt: at },
    });
    await db.heldPost.create({
      data: { id: held, kind: "review", postId: id, aiCallId: "hidden-call-" + n, hiddenAt: at },
    });
    return {
      params: { id: held },
      body: { do: go },
      subject: { kind: "review", id },
      detail: { reports: 1, ...(reason && { reason }) },
    };
  },
});

/** Unit I's presses. */
export const drives: Drive[] = [
  hidden("held.keep_hidden", "keep-hidden", "scam"),
  hidden("held.put_back", "put-back"),
  // The preview brings the week's five calls, and four of them wait. A call can't be made for a test, as it could be a sixth.
  {
    press: "PUT /api/staff/ai/spot/[id=id]",
    action: "ai.spot_check",
    room: "ai",
    make: async db => {
      const { id } = await db.aiCall.findFirstOrThrow({
        where: { id: { startsWith: "seedmodcall" }, spotCheck: { is: null } },
        orderBy: { id: "asc" },
      });
      return {
        params: { id },
        body: { agreed: false, why: "It was a joke." },
        why: "It was a joke.",
        detail: { agreed: false },
        aiCallId: id,
      };
    },
  },
  // One ask waits at a time, so any other goes first.
  {
    press: "POST /api/staff/ai/limit",
    action: "ask.make",
    room: "ai",
    make: async db => {
      await db.staffAsk.deleteMany({ where: { kind: "ai_limit" } });
      const { limitMicros } = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } }),
        was = Number(limitMicros) / 10_000,
        cents = was + 100;
      return {
        params: {},
        body: { cents, was, why: "It ran out." },
        stale: { cents, was: was - 1, why: "It ran out." },
        why: "It ran out.",
        detail: { cents, was },
      };
    },
  },
  {
    press: "PUT /api/staff/ai/limit",
    action: "ai.limit",
    room: "ai",
    make: async db => {
      const { limitMicros } = await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } }),
        was = Number(limitMicros) / 10_000,
        cents = was + 100;
      return { params: {}, body: { cents, was }, stale: { cents, was: was + 1 }, detail: { cents, was } };
    },
  },
  {
    press: "POST /api/staff/ai/again",
    action: "ai.again",
    room: "ai",
    make: async db => {
      const row = { off: true, why: "It cost more", byId: "system", at: new Date() };
      await db.staffSwitch.upsert({
        where: { name: "ai_over_staff" },
        create: { name: "ai_over_staff", ...row },
        update: row,
      });
      return { params: {}, body: { what: "staff" }, stale: { what: "words" }, detail: { what: "staff" } };
    },
  },
];
