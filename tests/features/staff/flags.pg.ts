import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, MEMBERS, seed } from "../../../scripts/seed-preview.ts";
import { moderateReview, reviewRepository } from "../../../src/features/reviews/reviews.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { decideHidden, heldWaiting, keepSeen, waitingCounts } from "../../../src/features/staff/repository.ts";
import { heldQueue, reportedPost, staffLoad } from "../../../src/features/staff/staff.ts";
import { moderatePost, talkRepository } from "../../../src/features/talks/talks.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What our AI isn't sure about stays up and waits in Held, and one decision of a person ends it (AI moderation spec, section 11).
// presses.pg.ts makes each of these presses on each kind of post.
setDefaultTimeout(60_000);
const rae = "rae",
  { id: gameId, name: game } = GAMES[0],
  reporter = MEMBERS[1].id,
  HOUR = 3_600_000;
const kinds = ["review", "answer", "talk", "reply"] as const;
type Post = { kind: (typeof kinds)[number]; id: string; userId: string };
let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;

const ago = (hours: number) => new Date(Date.now() - hours * HOUR);
const nextId = () => "flags" + String(++made).padStart(19, "0");
async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
const eventBy = (job: "checker" | "owner") =>
    ({
      params: {},
      locals: {
        root: {
          files: new MemoryFileStore(),
          looks: { postLockSince: null },
          play: {},
          ai: { decisions: createOffDecisions(), writer: createOffWriter() },
        },
        viewer: { userId: rae },
        staff: { userId: rae, job, ticks: [] },
      },
    }) as never,
  event = eventBy("checker");
const queue = (query = "") =>
  inside(() =>
    staffLoad(event, "reports", access => heldQueue(access, new URL("https://example.test/staff/held" + query))),
  );
const inReports = async ({ kind, id }: Post, by = event) => {
  const view = await inside(() => staffLoad(by, "reports", access => reportedPost(access, kind, id)));
  if ("gone" in view) throw new Error("The post is gone");
  return view;
};

async function person(name = "Pebble") {
  const id = nextId();
  await db.user.create({ data: { id, name, email: id + "@example.test" } });
  return id;
}
/** Something somebody wrote three hours ago. A reply answers a talk, and a maker's answer a review. */
async function post(kind: Post["kind"], by?: string): Promise<Post> {
  const userId = by ?? (await person()),
    id = nextId(),
    dates = { madeAt: ago(3), changedAt: ago(3) },
    words = "Words of a post";
  if (kind === "talk") await db.talk.create({ data: { id, gameId, userId, title: "Tips", body: words, ...dates } });
  if (kind === "reply") {
    const { id: talkId } = await db.talk.create({
      data: { gameId, userId: await person(), title: "Any tips?", ...dates },
    });
    await db.talkReply.create({ data: { id, talkId, userId, words, ...dates } });
  }
  if (kind === "review" || kind === "answer")
    await db.playerReview.create({
      data: {
        id,
        gameId,
        userId: kind === "review" ? userId : await person(),
        stars: 4,
        playedSeconds: 900,
        words: kind === "review" ? words : "Too hard for me",
        ...dates,
      },
    });
  if (kind === "answer") await db.reviewAnswer.create({ data: { reviewId: id, userId, words, ...dates } });
  return { kind, id, userId };
}
const flag = ({ kind, id, userId }: Post, rest: { wouldHide?: boolean; at?: Date } = {}) =>
  db.aiFlag.create({
    data: { kind, thingId: id, personId: userId, reason: "scam", wouldHide: false, at: ago(2), ...rest },
  });
const report = ({ kind, id }: Post) => {
  const by = { userId: reporter, reason: "other" as const, madeAt: ago(1), changedAt: ago(1) };
  return kind === "talk" || kind === "reply"
    ? db.talkReport.create({ data: { ...by, ...(kind === "talk" ? { talkId: id } : { replyId: id }) } })
    : db.reviewReport.create({ data: { ...by, reviewId: id, onAnswer: kind === "answer" } });
};
const changedAt = async ({ kind, id }: Post) =>
  (kind === "talk"
    ? await db.talk.findUniqueOrThrow({ where: { id } })
    : kind === "reply"
      ? await db.talkReply.findUniqueOrThrow({ where: { id } })
      : kind === "review"
        ? await db.playerReview.findUniqueOrThrow({ where: { id } })
        : await db.reviewAnswer.findUniqueOrThrow({ where: { reviewId: id } })
  ).changedAt;
async function press(about: Post, action: "take-down" | "leave-up") {
  const { kind, id } = about,
    order = {
      action,
      reason: action === "take-down" ? "scam" : null,
      version: (await changedAt(about)).toISOString(),
    } as never;
  const who = { userId: rae, ageBand: "adult" } as never,
    by = pressBy(rae),
    key = crypto.randomUUID();
  return inside(() =>
    kind === "review" || kind === "answer"
      ? moderateReview(reviewRepository(), who, key, kind, id, order, by)
      : moderatePost(talkRepository(), who, key, kind === "talk" ? { talkId: id } : { replyId: id }, order, by),
  );
}
const decisions = async () =>
  (await db.aiFlag.findMany({ orderBy: { id: "asc" } })).map(({ decision, decidedById }) => [decision, decidedById]);
const listed = async () => (await queue()).flagged.posts.map(({ id }) => id);

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.user.create({
    data: {
      id: rae,
      name: "Rae",
      email: "rae@example.test",
      staffAssignments: { create: rolesOf("checker").map(role => ({ role })) },
    },
  });
  await atWork(db, rae, "checker");
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  for (const table of [db.aiFlag, db.aiLook, db.heldPost, db.talkReport, db.reviewReport] as {
    deleteMany(): Promise<unknown>;
  }[])
    await table.deleteMany();
});

it("lists what it would have hidden first, then the longest wait, each with what it answers", async () => {
  const before = { desk: await inside(heldWaiting), ask: (await inside(waitingCounts)).held };
  const reply = await post("reply"),
    review = await post("review"),
    talk = await post("talk"),
    answer = await post("answer");
  await flag(talk, { at: ago(1) });
  await flag(reply, { at: ago(2) });
  await flag(review, { at: ago(1.5) });
  const { at } = await flag(answer, { at: ago(0.5), wouldHide: true });
  const { posts, floods, more } = (await queue()).flagged;
  expect([posts.map(({ id }) => id), floods, more]).toEqual([[answer.id, reply.id, review.id, talk.id], [], false]);
  expect(posts[0]).toEqual({
    id: answer.id,
    kind: "answer",
    name: "Pebble",
    game,
    title: null,
    words: "Words of a post",
    to: "Too hard for me",
    since: at.toISOString(),
    version: (await changedAt(answer)).toISOString(),
    ai: { state: "sure", verdict: "no", saw: "scam" },
    own: null,
  });
  expect(posts[1]).toMatchObject({
    title: null,
    to: "Any tips?",
    ai: { state: "unsure", verdict: "unsure", saw: "scam" },
  });
  expect(posts[3]).toMatchObject({ title: "Tips", to: null });
  expect((await queue("?show=posts")).flagged.posts).toHaveLength(4);
  expect((await queue("?show=links")).flagged).toEqual({ posts: [], labels: [], floods: [], more: false });
  expect((await inside(heldWaiting)).n - before.desk.n).toBe(4);
  expect((await inside(waitingCounts)).held - before.ask).toBe(4);
});

describe.each(kinds)("a %s our AI isn't sure about", kind => {
  it("waits in Reports alone once it is reported, with what the AI said first, and one decision ends both", async () => {
    const one = await post(kind);
    await flag(one, { wouldHide: true });
    expect(await listed()).toEqual([one.id]);
    await report(one);
    expect(await listed()).toEqual([]);
    expect((await inReports(one)).went).toEqual({ state: "sure", verdict: "no", saw: "scam" });
    // Whoever looks is told whom to go to about harm to a child, and the Owner has nobody.
    expect([(await inReports(one)).owner, (await inReports(one, eventBy("owner"))).owner]).toEqual([false, true]);
    expect(await press(one, "take-down")).toMatchObject({ result: { hidden: true } });
    expect([await decisions(), (await db.talkReport.count()) + (await db.reviewReport.count())]).toEqual([
      [["taken_down", rae]],
      0,
    ]);
  });

  it("goes once a person leaves it up, and can't be decided twice", async () => {
    const one = await post(kind);
    await flag(one);
    expect(await press(one, "leave-up")).toMatchObject({ result: { hidden: false } });
    expect([await decisions(), await listed(), await press(one, "take-down")]).toEqual([[["left_up", rae]], [], 404]);
  });
});

it("lists nothing that isn't up any more", async () => {
  const hidden = await post("talk"),
    deleted = await post("talk"),
    under = await post("reply"),
    left = await post("review"),
    answer = await post("answer");
  for (const one of [hidden, deleted, under, left, answer]) await flag(one);
  expect(await listed()).toHaveLength(5);
  const down = { hiddenAt: ago(1), hiddenReason: "other" as const, hiddenById: rae };
  await db.talk.update({ where: { id: hidden.id }, data: down });
  await db.talk.delete({ where: { id: deleted.id } });
  await db.talk.update({
    where: { id: (await db.talkReply.findUniqueOrThrow({ where: { id: under.id } })).talkId },
    data: down,
  });
  await db.user.update({ where: { id: left.userId }, data: { status: "pending_deletion" } });
  await db.playerReview.update({ where: { id: answer.id }, data: down });
  expect(await listed()).toEqual([]);
});

it("closes the card of a post it hid too, by either decision", async () => {
  const [kept, back] = [await post("talk"), await post("talk")];
  for (const one of [kept, back]) {
    await flag(one);
    await db.talk.update({ where: { id: one.id }, data: { hiddenAt: ago(1), hiddenReason: "scam" } });
    const { id } = await db.heldPost.create({
      data: { kind: "talk", postId: one.id, aiCallId: "none", hiddenAt: ago(1) },
    });
    expect(await listed()).toEqual([]);
    await inside(() => decideHidden(id, pressBy(rae), one === kept, new Date()));
  }
  expect((await decisions()).sort()).toEqual([
    ["kept_hidden", rae],
    ["put_back", rae],
  ]);
});

it("says who can't decide", async () => {
  const theirs = await post("talk", rae);
  await flag(theirs);
  await db.aiFlag.create({
    data: {
      id: "raeposts",
      kind: "person",
      thingId: rae,
      personId: rae,
      reason: "flood",
      wouldHide: false,
      at: ago(0),
    },
  });
  const { posts, floods } = (await queue()).flagged;
  expect([posts[0]!.own, floods[0]!.own]).toEqual(["yours", "yours"]);
  expect(await press(theirs, "leave-up")).toBe(404);
  expect(await inside(() => keepSeen("raeposts", pressBy(rae), new Date()))).toBe("own");
  expect(await decisions()).toEqual([
    [null, null],
    [null, null],
  ]);
});

it("counts what somebody posted that day, and closes their card once a person has looked", async () => {
  const userId = await person("Fern"),
    at = ago(0),
    look = { kind: "talk", personId: userId, state: "waiting", dueAt: at };
  await db.aiLook.createMany({
    data: [...[1, 2, 3].map(n => ({ ...look, thingId: "today" + n, at })), { ...look, thingId: "before", at: ago(48) }],
  });
  const { id } = await db.aiFlag.create({
    data: { kind: "person", thingId: userId, personId: userId, reason: "flood", wouldHide: false, at },
  });
  expect((await queue()).flagged).toEqual({
    more: false,
    posts: [],
    labels: [],
    floods: [{ id, name: "Fern", account: "/staff/accounts/" + userId, n: 3, since: at.toISOString(), own: null }],
  });
  const seen = () => inside(() => keepSeen(id, pressBy(rae), new Date()));
  expect([await seen(), await seen(), await decisions()]).toEqual(["done", "gone", [["seen", rae]]]);
  expect((await queue()).flagged.floods).toEqual([]);
  // A post's own card needs a decision about the post.
  const other = await flag(await post("talk"));
  expect(await inside(() => keepSeen(other.id, pressBy(rae), new Date()))).toBe("gone");
});

it("keeps the card about a person on the list, however many posts come before it", async () => {
  const userId = await person("Fern"),
    dates = { madeAt: ago(3), changedAt: ago(3) },
    talks = Array.from({ length: 100 }, () => ({ id: nextId(), gameId, userId, title: "Tips", ...dates }));
  await db.talk.createMany({ data: talks });
  await db.aiFlag.createMany({
    data: talks.map(({ id }) => ({
      kind: "talk",
      thingId: id,
      personId: userId,
      reason: "scam",
      wouldHide: true,
      at: ago(2),
    })),
  });
  await db.aiFlag.create({
    data: { kind: "person", thingId: userId, personId: userId, reason: "flood", wouldHide: false, at: ago(0) },
  });
  const { posts, floods, more } = (await queue()).flagged;
  expect([floods.map(({ name }) => name), posts.length, more]).toEqual([["Fern"], 99, true]);
});

it("tells whoever reads a report that the full look found nothing, and says nothing for the free checker or for older words", async () => {
  const went = async (purpose: "look" | "look_free", at: Date) => {
    const one = await post("talk"),
      call = await db.aiCall.create({
        data: {
          at,
          port: "decisions",
          adapter: "fake",
          purpose,
          subjectKind: "talk",
          subjectId: one.id,
          answer: "fine",
        },
      });
    await db.aiLook.create({
      data: {
        kind: "talk",
        thingId: one.id,
        personId: one.userId,
        state: "done",
        dueAt: at,
        at,
        doneAt: ago(1),
        aiCallId: call.id,
      },
    });
    await report(one);
    return (await inReports(one)).went;
  };
  expect(await went("look", ago(2))).toEqual({ state: "fairly", verdict: "fine", saw: "" });
  expect(await went("look_free", ago(2))).toBeNull();
  expect(await went("look", ago(9))).toBeNull();
});
