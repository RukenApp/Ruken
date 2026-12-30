import { GAMES, MAKERS, MEMBERS } from "../../../../scripts/seed-preview.ts";
import { checksRepository, createChecks } from "../../../../src/features/checks/checks.ts";
import { revision } from "../../../../src/features/staff/case.ts";
import { systemClock } from "../../../../src/lib/clock.ts";
import { played } from "../../../support/press.ts";
import type { Drive, Made, Whose } from "./drive.ts";

type Db = Parameters<Drive["make"]>[0];
const someone: string = MAKERS[0].id,
  gameId = GAMES[0].id;
const at = () => new Date(),
  report = { reason: "other" as const };
const by = (reporter: string = MEMBERS[0].id) =>
  [reporter, MEMBERS[1].id].map(userId => ({ userId, madeAt: at(), changedAt: at(), ...report }));

let made = 0;
/** A game with files, waiting to be let in or live already. */
async function game(db: Db, state: "waiting" | "live", maker = someone) {
  const publicId = "pressed" + String.fromCharCode(97 + Math.floor(made / 26), 97 + (made % 26)) + "a",
    slug = "pressed-" + ++made;
  const { id } = await db.game.create({
    data: {
      name: "Waves",
      oneLine: "Catch a wave.",
      publicId,
      slug,
      makerUserId: maker,
      playsOn: "computer_only",
      repoFullName: "example/waves",
      ageRating: "age_7",
    },
  });
  await db.gamePull.create({
    data: {
      id: slug,
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: at(),
    },
  });
  return db.game.update({
    where: { id },
    data:
      state === "live"
        ? { state, livePullId: slug, changedAt: at() }
        : { state, pendingPullId: slug, pendingSince: at(), changedAt: at() },
  });
}

const saved: Drive = {
  press: "POST /api/staff/record",
  action: "record.save",
  room: "record",
  again: true,
  alone: true,
  make: async db => {
    const { id: first } = await db.staffRecord.create({
      data: { at: at(), actor: "system", action: "game.let_in", room: "games" },
    });
    const body = { first, last: first, count: 1, show: "presses", search: "let in" };
    return {
      params: {},
      body,
      stale: { ...body, first: "gone" },
      detail: { lines: 1, searched: true, show: "presses" },
    };
  },
};

const onGame = (
  action: string,
  order: object,
  says: Pick<Made, "why" | "detail"> = {},
  state: "waiting" | "live" = "waiting",
): Drive => ({
  press: "POST /api/staff/games/[slug]",
  action,
  own: action === "game.take_down" ? ["writer", "reporter"] : ["writer"],
  make: async (db, { writer, reporter }) => {
    const { id, slug } = await game(db, state, writer);
    if (reporter) await db.gameReport.create({ data: { ...by(reporter)[0]!, gameId: id } });
    if (action === "game.let_in") await played(db, { kind: "game", id });
    const version = revision((await checksRepository(systemClock, db).game(slug))!);
    return {
      params: { slug },
      body: { ...order, version },
      stale: { ...order, version: "old" },
      subject: { kind: "game", id },
      ...says,
    };
  },
});
const onReports = (action: string, order: object, says: Pick<Made, "why"> = {}): Drive => ({
  press: "POST /api/staff/reports/[slug]",
  action,
  own: ["writer", "reporter"],
  make: async (db, { writer, reporter }) => {
    const { id, slug } = await game(db, "live", writer);
    await db.gameReport.createMany({ data: by(reporter).map(row => ({ ...row, gameId: id })) });
    const { version } = await createChecks({} as never, systemClock, checksRepository(systemClock, db)).reported(
      "jobchecker",
      slug,
    );
    return {
      params: { slug },
      body: { ...order, version },
      stale: { ...order, version: "old" },
      subject: { kind: "game", id },
      detail: { reports: 2 },
      ...says,
    };
  },
});

export const kinds = ["review", "answer", "talk", "reply"] as const;
export async function post(
  db: Db,
  kind: (typeof kinds)[number],
  { writer = someone, reporter, maker }: Whose,
  reports = by(reporter),
) {
  const dates = { madeAt: at(), changedAt: at() },
    said = { ...dates, words: "Words of a post" };
  // One person writes one review of a game, so each post is on a game of its own.
  const { id: gameId } = await game(db, "live", maker);
  if (kind === "talk" || kind === "reply") {
    const talk = await db.talk.create({
      data: { ...dates, gameId, userId: writer, title: "Tips", body: "Words of a post" },
    });
    const { id } =
      kind === "talk" ? talk : await db.talkReply.create({ data: { ...said, talkId: talk.id, userId: writer } });
    await db.talkReport.createMany({
      data: reports.map(row => ({ ...row, ...(kind === "talk" ? { talkId: id } : { replyId: id }) })),
    });
    return { id, changedAt: dates.changedAt };
  }
  const { id: player } = await db.user.create({
    data: { name: "Player", email: crypto.randomUUID() + "@example.test" },
  });
  const { id } = await db.playerReview.create({
    data: { ...said, gameId, userId: kind === "review" ? writer : player, stars: 4, playedSeconds: 900 },
  });
  if (kind === "answer") await db.reviewAnswer.create({ data: { ...said, reviewId: id, userId: writer } });
  await db.reviewReport.createMany({
    data: reports.map(row => ({ ...row, reviewId: id, onAnswer: kind === "answer" })),
  });
  return { id, changedAt: dates.changedAt };
}
const onPost = (kind: (typeof kinds)[number], down: boolean): Drive => ({
  press: "POST /api/staff/posts/[kind=post]/[id=id]",
  action: down ? "report.post.take_down" : "report.post.leave_up",
  own: ["writer", "reporter", "maker"],
  make: async (db, whose) => {
    const { id, changedAt } = await post(db, kind, whose);
    const order = { action: down ? "take-down" : "leave-up", reason: down ? "scam" : null };
    return {
      params: { kind, id },
      body: { ...order, version: changedAt.toISOString() },
      stale: { ...order, version: at().toISOString() + "0" },
      subject: { kind, id },
      detail: { reports: 2, ...(down && { reason: "scam" }) },
    };
  },
});

/** The same press about a post that nobody reported, and that our AI wasn't sure about. */
const onFlag = (kind: (typeof kinds)[number], down: boolean): Drive => ({
  ...onPost(kind, down),
  own: ["writer", "maker"],
  room: "held",
  make: async (db, whose) => {
    const { id, changedAt } = await post(db, kind, whose, []),
      order = { action: down ? "take-down" : "leave-up", reason: down ? "scam" : null };
    await db.aiFlag.create({
      data: { kind, thingId: id, personId: whose.writer ?? someone, reason: "scam", wouldHide: down, at: at() },
    });
    return {
      params: { kind, id },
      body: { ...order, version: changedAt.toISOString() },
      stale: { ...order, version: at().toISOString() + "0" },
      subject: { kind, id },
      detail: { reports: 0, ...(down && { reason: "scam" }) },
    };
  },
});

const onMessage = (down: boolean): Drive => ({
  press: "POST /api/staff/help/[message=id]",
  action: down ? "report.message.take_down" : "report.message.leave_up",
  own: ["writer", "reporter"],
  make: async (db, { writer = someone, reporter }) => {
    const [asker, other] = by(reporter).map(({ userId }) => userId) as [string, string];
    const {
      messages: [message],
    } = await db.helpThread.create({
      include: { messages: true },
      data: {
        userId: asker,
        gameId,
        topic: "save",
        state: "fixed",
        madeAt: at(),
        lastAt: at(),
        messages: { create: { userId: writer, fromMaker: true, words: "Words of a post", madeAt: at() } },
      },
    });
    const { id } = message!;
    await db.helpReport.createMany({
      data: [asker, other].map(userId => ({ userId, messageId: id, ...report, madeAt: at(), changedAt: at() })),
    });
    return {
      params: { message: id },
      body: down ? { decision: "take_down", reason: "spam" } : { decision: "leave" },
      subject: { kind: "message", id },
      detail: { reports: 2, ...(down && { reason: "spam" }) },
    };
  },
});

/** Unit D's presses. A take-down's reason is typed, so it holds what a person might type and must not be kept as it is. */
export const drives: Drive[] = [
  { ...onGame("game.look", { do: "look" }), again: true },
  onGame("game.let_in", { do: "accept" }),
  onGame(
    "game.send_back",
    {
      do: "send-back",
      parts: [
        { part: "name", reason: "rude" },
        { part: "about", reason: "something_else", note: "Ask sam@example.test" },
      ],
    },
    { why: "About: Ask •••", detail: { name: "rude", about: "something_else" } },
  ),
  onGame(
    "game.take_down",
    { do: "take-down", reason: " Copied. Call 312-555-0101. " },
    { why: "Copied. Call •••." },
    "live",
  ),
  onReports("report.game.leave_up", { do: "leave-up" }),
  onReports("report.game.take_down", { do: "take-down", reason: "Full of ads" }, { why: "Full of ads" }),
  ...kinds.flatMap(kind => [onPost(kind, false), onPost(kind, true), onFlag(kind, false), onFlag(kind, true)]),
  onMessage(false),
  onMessage(true),
  saved,
];
