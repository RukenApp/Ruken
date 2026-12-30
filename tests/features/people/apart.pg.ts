import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, MEMBERS, STAFF, seed } from "../../../scripts/seed-preview.ts";
import {
  actionRepository,
  followedMakerIds,
  friendLikesOf,
  markedGames,
} from "../../../src/features/actions/actions.ts";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import { createFeedService } from "../../../src/features/feed/service.ts";
import { createSearch } from "../../../src/features/feed/search.ts";
import { gamePage } from "../../../src/features/games/games.ts";
import { ask, threadForAsker } from "../../../src/features/gethelp/gethelp.ts";
import { inboxNew, inboxPage } from "../../../src/features/inbox/inbox.ts";
import { setLimit } from "../../../src/features/people/people.ts";
import { followsPage, makerPage } from "../../../src/features/profiles/profiles.ts";
import { load } from "../../../src/routes/[handle=at]/+page.server.ts";
import { GET as follows } from "../../../src/routes/api/pages/[handle]/follows/+server.ts";
import { GET as items } from "../../../src/routes/api/pages/[handle]/items/+server.ts";
import { GET, POST, DELETE } from "../../../src/routes/api/pages/[handle]/report/+server.ts";
import { GET as out } from "../../../src/routes/out/[link]/+server.ts";
import { isHttpError } from "@sveltejs/kit";
import { mayPlay } from "../../../src/features/play/play.ts";
import { makerReviews, reviewRepository, reviewsOf } from "../../../src/features/reviews/reviews.ts";
import { friendsOf, hasUnseen, sendGame, sendTalk, yourTurn } from "../../../src/features/sends/sends.ts";
import { makerTalks, postCase, repliesOf, talkRepository, talksOf, thread } from "../../../src/features/talks/talks.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { rules } from "../sends/handlers.ts";

const reads = [
  "profiles",
  "activity",
  "follows",
  "search-members",
  "search-games",
  "search-makers",
  "fresh",
  "followed",
  "game",
  "library",
  "play",
  "faces",
  "turn",
  "dot",
  "friends",
  "send-game",
  "send-talk",
  "follow",
  "reviews",
  "answers",
  "talks",
  "thread",
  "replies",
  "helpful",
  "like",
  "reply",
  "inbox",
  "unread",
  "ask",
  "open",
  "studio",
  "staff",
  "counts",
];
let database: TestDatabase;
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const clock = new TestClock("2026-12-20T12:00:00Z");
const now = new Date(clock.epochMs()),
  dates = { madeAt: now, changedAt: now };
const options = { opensAt: null, clock };
const key = () => crypto.randomUUID();
const page = { sort: "newest", cursor: null } as const;
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

async function person(userId: string, index: 0 | 1, young: boolean) {
  const db = database.prisma,
    game = GAMES[index],
    other = GAMES[index ? 0 : 1];
  const viewer = {
    userId,
    name: userId,
    handle: userId,
    sessionId: key(),
    isMember: true,
    isStaff: false,
    ageVerified: !young,
    ageBand: young ? ("under18" as const) : ("adult" as const),
  };
  await db.user.create({
    data: {
      id: userId,
      name: userId,
      email: userId + "@example.test",
      adultOn: young ? null : now,
      makerPage: {
        create: {
          handle: userId,
          name: userId,
          listed: true,
          links: { create: { id: userId, kind: "link", title: userId, position: 0, url: "https://example.test/" } },
        },
      },
    },
  });
  const live = await db.game.update({
    where: { id: game.id },
    data: {
      makerUserId: userId,
      ageRating: "age_3",
      releasedAt: now,
      freeToPlay: true,
    },
  });
  const data = { userId, gameId: other.id, ...dates };
  await db.playerAchievement.create({
    data: { userId, earnedAt: now, achievementId: "seed-achievement-" + game.publicId + "-first" },
  });
  const talk = await db.talk.create({ data: { ...data, title: userId } });
  const review = await db.playerReview.create({ data: { ...data, stars: 4, playedSeconds: 900 } });
  await db.gameMark.createMany({
    data: [
      { userId, gameId: other.id, kind: "save", madeAt: now },
      { userId, gameId: game.id, kind: "like", madeAt: now },
    ],
  });
  const help = await db.helpThread.create({
    data: { userId, gameId: other.id, topic: "other", madeAt: now, lastAt: now, state: "open" },
  });
  return { viewer, userId, game: live, talkId: talk.id, reviewId: review.id, help: help.id };
}
type Person = Awaited<ReturnType<typeof person>>;

async function connect(a: Person, b: Person) {
  const db = database.prisma;
  await db.makerFollow.create({ data: { followerId: a.userId, makerId: b.userId, followedAt: now } });
  await db.gameSend.create({ data: { fromId: a.userId, toId: b.userId, gameId: a.game.id, sentAt: now } });
  await db.talkSend.create({ data: { fromId: a.userId, toId: b.userId, talkId: a.talkId, sentAt: now } });
  const reply = await db.talkReply.create({ data: { talkId: b.talkId, userId: a.userId, words: a.userId, ...dates } });
  await db.talkReport.create({ data: { replyId: reply.id, userId: b.userId, reason: "other", ...dates } });
  await db.reviewAnswer.create({ data: { reviewId: b.reviewId, userId: a.userId, words: a.userId, ...dates } });
  return reply.id;
}

const covered = new Set<string>();
const cases = ["none", "block", "reverse", "mute", "restrict", "leaving", "young"] as const;
for (const [i, kind] of cases.entries())
  it(
    "§2.2 in both directions: " + kind,
    async () =>
      handle({
        event: {} as never,
        resolve: async () => {
          const db = database.prisma;
          const a = await person("reader" + i, 0, false),
            b = await person("writer" + i, 1, kind === "young");
          const c = { viewer: { ...a.viewer, userId: MEMBERS[1].id } };
          const block = kind === "block" || kind === "reverse";
          if (block || kind === "mute" || kind === "restrict") {
            const [owner, target] = kind === "reverse" ? [b, a] : [a, b];
            await db.$transaction(tx =>
              setLimit(tx, {
                userId: owner.userId,
                otherId: target.userId,
                kind: block ? "block" : kind === "mute" ? "mute" : "restrict",
                on: true,
                now,
              }),
            );
          }
          // Keep stale edges even for blocks to exercise the reads independently of block cleanup.
          const ab = await connect(a, b),
            ba = await connect(b, a);
          if (kind === "leaving")
            await db.user.update({ where: { id: b.userId }, data: { status: "pending_deletion" } });
          for (const [me, other, replyId] of [
            [a, b, ba],
            [b, a, ab],
          ] as const) {
            const { userId, viewer, game, talkId } = me;
            const leaving = kind === "leaving" && other === b,
              apart = block || leaving;
            const see = !apart && !(me === a && kind === "mute");
            const reply = see && !(me === a && kind === "restrict");
            const tested = new Set<string>();
            function check(read: string, actual: boolean, expected = true) {
              expect(actual, userId + " " + read).toBe(expected);
              tested.add(read);
              covered.add(read);
            }
            for (const tab of ["followers", "following"] as const) {
              const list = await followsPage(userId, viewer, tab, "", null, clock);
              check(
                "follows",
                !!list?.people.some(row => row.handle === other.userId),
                see && !(kind === "leaving" && me === b),
              );
            }
            const hidden = leaving || (block && (kind === "block" ? me === b : me === a));
            const profile = await makerPage(other.userId, viewer, clock, undefined, undefined, true);
            check("profiles", !!profile, !hidden);
            check("activity", !!profile?.activity?.length, see && !(other === a && kind === "restrict"));
            if (profile) {
              expect(profile.relation).toBe(block ? "blocked" : kind === "mute" && me === a ? "muted" : "friend");
              expect(profile.restricted).toBe(kind === "restrict" && me === a);
              if (block) expect(profile).toMatchObject({ sections: [], games: [], details: null });
            }
            await checkRoutes(me, other, hidden, apart, kind === "young" && other === b);
            const deps = {
              ...feedRepository(clock),
              clock,
              followedMakerIds,
              log: () => {},
              media: (key: string) => key,
            };
            const feed = createFeedService(deps),
              target = other.game;
            const found = await createSearch(deps).find(other.userId, viewer.ageBand, userId);
            expect(found.members).toEqual([]);
            // Without the live game the same page is eligible for Members instead.
            const people = createSearch({ ...deps, liveGames: async () => [] });
            const matches = await people.find("@" + other.userId, viewer.ageBand, userId);
            check(
              "search-members",
              matches.members.some(m => m.handle === other.userId),
              see,
            );
            check(
              "search-makers",
              found.makers.some(m => m.handle === other.userId),
              see,
            );
            check(
              "search-games",
              found.games.some(g => g.slug === target.slug),
              !apart,
            );
            check(
              "fresh",
              (await feed.page(null, undefined, userId)).clips.some(c => c.slug === target.slug),
              see,
            );
            check(
              "followed",
              (await feed.followedPage(userId)).page.clips.some(c => c.slug === target.slug),
              see,
            );
            check("game", (await gamePage(target.slug, viewer, clock)).state === "ready");
            check(
              "library",
              (await markedGames(viewer, "save")).some(r => r.game.id === target.id),
            );
            check("play", "basis" in mayPlay(target, viewer, now));
            check("faces", (await friendLikesOf(userId, [target.id], clock)).has(target.id), see);
            check(
              "turn",
              (await yourTurn(userId, clock)).some(r => r.gameId === target.id),
              see,
            );
            check("dot", await hasUnseen(userId, [target.id]), see);
            check(
              "friends",
              (await friendsOf(userId)).some(f => f.handle === other.userId),
              !apart,
            );
            const inactive = kind === "leaving" && me === b;
            const notices = (await inboxPage(viewer, options)).rows;
            check(
              "inbox",
              notices.some(n => n.kind === "talk_shared"),
              see && !inactive,
            );
            check(
              "inbox",
              notices.some(n => n.kind === "review_answer"),
              reply && !inactive,
            );
            check("unread", (await inboxNew(viewer, options)) === (inactive ? 0 : Number(see) + 2 * Number(reply)));
            const reviews = await reviewsOf(viewer, game.slug, page, clock);
            check("reviews", !!reviews?.reviews.some(r => r.id === other.reviewId), see);
            check("answers", !!(await reviewsOf(viewer, target.slug, page, clock))?.mine?.answer, reply && !inactive);
            check("counts", reviews?.score.count === (await reviewsOf(null, game.slug, page, clock))?.score.count);
            check(
              "studio",
              !!(await makerReviews(viewer, game.slug, null, clock))?.reviews.some(r => r.id === other.reviewId),
              !leaving,
            );
            const studio = await makerTalks(viewer, game.slug, "newest", 0, clock);
            check("studio", !!studio?.talks.some(t => t.id === other.talkId), !leaving);
            if ((apart && !leaving) || (me === a && kind === "mute")) {
              const report = { reason: "other", note: null } as const;
              expect(
                await reviewRepository(clock).save(viewer, key(), {
                  kind: "report-review",
                  post: "review",
                  reviewId: other.reviewId,
                  report,
                }),
              ).toHaveProperty("result");
              expect(
                await talkRepository(clock).save(viewer, key(), {
                  kind: "report",
                  post: { talkId: other.talkId },
                  report,
                }),
              ).toHaveProperty("result");
            }
            check("staff", !!(await postCase(STAFF.id, { replyId })), !leaving && !inactive);
            check("talks", !!(await talksOf(viewer, game.slug, "newest"))?.talks.find(t => t.id === other.talkId), see);
            check("thread", !!(await thread(viewer, other.talkId)), see);
            check(
              "replies",
              !!(await repliesOf(viewer, talkId))?.replies.some(r => r.id === replyId),
              reply && !inactive,
            );
            check("open", !!(await threadForAsker(viewer, me.help, clock)));
            if (inactive) continue; // A leaving viewer cannot authenticate a command.
            const to = [other.userId];
            const result = (value: unknown, code: number | null) =>
              code ? value === code : typeof value === "object" && !!value && "result" in value;
            check(
              "follow",
              result(
                await actionRepository(clock).save(viewer, key(), {
                  kind: "follow-maker",
                  makerId: other.userId,
                  on: true,
                }),
                apart ? 404 : null,
              ),
            );
            check(
              "send-game",
              result(await sendGame(viewer, key(), { game: game.slug, to }, rules, clock), apart ? 403 : null),
            );
            check("send-talk", result(await sendTalk(viewer, key(), talkId, to, rules, clock), apart ? 403 : null));
            check(
              "helpful",
              result(
                await reviewRepository(clock).save(viewer, key(), {
                  kind: "helpful",
                  reviewId: other.reviewId,
                  vote: "yes",
                }),
                see ? null : 404,
              ),
            );
            const talks = talkRepository(clock);
            check(
              "like",
              result(
                await talks.save(viewer, key(), { kind: "like", post: { replyId }, on: true }),
                reply ? null : 404,
              ),
            );
            check(
              "reply",
              result(
                await talks.save(viewer, key(), { kind: "reply", talkId: other.talkId, under: null, words: "new" }),
                see ? null : 404,
              ),
            );
            if (see) {
              const own = await repliesOf(viewer, other.talkId);
              expect(own?.replies.some(r => r.words === "new" && r.mine)).toBe(true);
              if (kind === "restrict" && me === b) {
                for (const reader of [null, c.viewer]) {
                  expect((await repliesOf(reader, other.talkId))?.replies).toEqual([]);
                  expect(
                    (await reviewsOf(reader, game.slug, page))?.reviews.find(r => r.id === other.reviewId)?.answer,
                  ).toBeNull();
                }
                expect((await thread(other.viewer, other.talkId))?.replyCount).toBe(0);
              }
              await db.talkReply.deleteMany({ where: { talkId: other.talkId, words: "new" } });
            }
            await db.helpThread.update({ where: { id: me.help }, data: { state: "fixed" } });
            check("ask", result(await ask(viewer, key(), target.slug, "other", "Help", clock), apart ? 404 : null));
            expect([...tested].sort()).toEqual([...reads].sort());
          }
          if (kind === "restrict") {
            // Neither starter nor parent alone covers both ways a reply can be addressed.
            const { id: talkId } = await db.talk.create({
              data: { gameId: b.game.id, userId: STAFF.id, title: "Third", ...dates },
            });
            const { id: under } = await db.talkReply.create({
              data: { talkId, userId: a.userId, words: "Parent", ...dates },
            });
            const repo = talkRepository(clock);
            expect(await repo.save(b.viewer, key(), { kind: "reply", talkId, under, words: "Child" })).toHaveProperty(
              "result",
            );
            const own = (await repliesOf(b.viewer, talkId, 0, under))!.replies;
            expect(own).toMatchObject([{ words: "Child", mine: true }]);
            for (const reader of [a.viewer, null, c.viewer]) {
              expect((await repliesOf(reader, talkId))?.replies[0]?.children).toEqual([]);
              expect((await repliesOf(reader, talkId, 0, under))?.replies).toEqual([]);
              expect((await thread(reader, talkId))?.replyCount).toBe(1);
              expect((await talksOf(reader, b.game.slug, "busy"))?.talks.find(t => t.id === talkId)?.replyCount).toBe(
                1,
              );
            }
            await db.game.update({ where: { id: b.game.id }, data: { makerUserId: c.viewer.userId } });
            expect(
              (await makerTalks(c.viewer, b.game.slug, "busy"))?.talks.find(t => t.id === talkId)?.replyCount,
            ).toBe(2);
            await db.game.update({ where: { id: b.game.id }, data: { makerUserId: b.userId } });
            const replyId = own[0]!.id;
            expect(await repo.save(a.viewer, key(), { kind: "like", post: { replyId }, on: true })).toBe(404);
            expect(await repo.save(a.viewer, key(), { kind: "reply", talkId, under: replyId, words: "No" })).toBe(404);
            expect((await inboxPage(a.viewer, options)).rows.some(r => r.targetId === talkId)).toBe(false);
            expect(
              await reviewRepository(clock).save(b.viewer, key(), {
                kind: "answer",
                reviewId: a.reviewId,
                game: b.game.slug,
                words: "Private",
              }),
            ).toHaveProperty("result");
            expect(
              (await reviewsOf(b.viewer, b.game.slug, page))?.reviews.find(r => r.id === a.reviewId)?.answer?.words,
            ).toBe("Private");
            expect((await reviewsOf(a.viewer, b.game.slug, page))?.mine?.answer).toBeNull();
          }
          return new Response();
        },
      }),
    30000,
  );

it("covers every §2.2 read", () => {
  expect([...covered].sort()).toEqual([...reads].sort());
});

async function checkRoutes(me: Person, other: Person, hidden: boolean, apart: boolean, young: boolean) {
  const db = database.prisma;
  const taps = async () => (await db.pageLink.findUniqueOrThrow({ where: { id: other.userId } })).taps;
  const before = await taps();
  for (const [route, method, status] of [
    [load, "GET", hidden ? 404 : 200],
    [out, "GET", apart || young ? 404 : 303],
    [items, "GET", apart ? 404 : 200],
    [follows, "GET", apart ? 404 : 200],
    [GET, "GET", hidden ? 404 : 200],
    [POST, "POST", hidden ? 404 : 204],
    [DELETE, "DELETE", hidden ? 404 : 204],
  ] as const) {
    async function read(id: string) {
      const url = new URL("https://example.test/?tab=" + (route === follows ? "followers" : "reviews"));
      const request = new Request(url, {
        method,
        headers: { origin: url.origin, "content-type": "application/json" },
        body: method === "POST" ? JSON.stringify({ reason: "scam", note: null }) : undefined,
      });
      const headers = new Headers();
      const event = {
        request,
        url,
        params: { handle: route === load ? "@" + id : id, link: id },
        locals: { viewer: me.viewer, root: { auth: { secret: "test" } } },
        parent: async () => ({ languages: [] }),
        setHeaders: (values: Record<string, string>) => {
          for (const [key, value] of Object.entries(values)) headers.set(key, value);
        },
      } as never;
      try {
        const result = await route(event);
        return result instanceof Response ? result : Response.json(result, { headers });
      } catch (error) {
        if (!isHttpError(error)) throw error;
        return Response.json(error.body, { status: error.status, headers });
      }
    }
    const actual = await read(other.userId);
    expect(actual.status).toBe(status);
    if (status === 404) {
      const missing = await read("nobody-here");
      expect(missing.status).toBe(404);
      expect([...actual.headers]).toEqual([...missing.headers]);
      expect(await actual.bytes()).toEqual(await missing.bytes());
    }
  }
  expect(await taps()).toBe(before + (apart || young ? 0 : 1));
}
