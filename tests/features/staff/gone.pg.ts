import { afterAll, beforeAll, describe, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, MEMBERS, seed, STAFF_PEOPLE } from "../../../scripts/seed-preview.ts";
import { caseForStaff, reported } from "../../../src/features/gethelp/repository.ts";
import { postOf } from "../../../src/features/looks/repository.ts";
import { ownerOf } from "../../../src/features/looks/store/posts.ts";
import type { RecordLine } from "../../../src/features/record/record.ts";
import {
  flagged,
  gamesOf,
  hiddenPosts,
  judgedThings,
  openAppeals,
  thingsOf,
} from "../../../src/features/staff/repository.ts";
import { postCase, reportedTalks, whosePosts } from "../../../src/features/talks/repository.ts";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";
import { betweenReads } from "../../support/between-reads.ts";
import type { PrismaClient as NodeClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Something is deleted while a staff page reads it. The page leaves it out and still opens. desk.pg.ts has the account of
// somebody on staff, and held.pg.ts a picture's owner.
setDefaultTimeout(60_000);
const at = new Date(Date.now() - 3_600_000),
  dates = { madeAt: at, changedAt: at },
  gameId = GAMES[0].id;
const [writer, reporter] = MEMBERS,
  lead = STAFF_PEOPLE.find(({ job }) => job === "lead")!.id;
let database: TestDatabase,
  db: TestDatabase["prisma"],
  number = 0;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as NodeClient);
});
afterAll(async () => {
  await database?.stop();
});

async function within<T>(client: PrismaClient, read: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => client,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await read();
      return new Response();
    },
  });
  return answer!;
}
type Kind = "reply" | "message" | "answer";
const about = (subjectKind: Kind, id: string) => ({ subjectKind, subjectId: id });
const line = (kind: Kind, id: string) => ({ ...about(kind, id), id, at: new Date().toISOString() }) as RecordLine;
const looks = (kind: "reply" | "answer") => () => openAppeals([kind], { id: lead, owner: false });

/** Something a member wrote, open to staff in the way each read looks for it: reported, still up while the AI isn't sure, hidden by the AI, or hidden by a person and asked about. */
type State = "reported" | "not sure" | "by the AI" | "by a person";
async function written(kind: Kind, state: State) {
  const id = "gone" + number++,
    words = "Words of " + id,
    hiddenById = state === "by a person" ? "seed-staff-one" : null;
  const hidden =
    state === "reported" || state === "not sure" ? {} : { hiddenAt: at, hiddenReason: "other" as const, hiddenById };
  const reports = { create: state === "not sure" ? [] : [{ userId: reporter.id, reason: "other" as const, ...dates }] };
  const post = { id, userId: writer.id, words, madeAt: at, ...hidden, reports };
  let remove: () => Promise<unknown>;
  if (kind === "reply") {
    const { id: talk } = await db.talk.create({
      data: {
        gameId,
        userId: reporter.id,
        title: "Any tips?",
        ...dates,
        replies: { create: { ...post, changedAt: at } },
      },
    });
    remove = () => db.talk.delete({ where: { id: talk } });
  } else if (kind === "message") {
    const { id: thread } = await db.helpThread.create({
      data: {
        gameId,
        userId: writer.id,
        topic: "other",
        state: "fixed",
        madeAt: at,
        lastAt: at,
        fixedAt: at,
        messages: { create: { ...post, fromMaker: false } },
      },
    });
    remove = () => db.helpThread.delete({ where: { id: thread } });
  } else {
    await db.playerReview.deleteMany({ where: { gameId, userId: reporter.id } });
    await db.playerReview.create({
      data: {
        id,
        gameId,
        userId: reporter.id,
        stars: 4,
        playedSeconds: 900,
        ...dates,
        answer: { create: { userId: writer.id, words, ...dates, ...hidden } },
      },
    });
    remove = () => db.playerReview.delete({ where: { id } });
  }
  if (state === "by the AI")
    await db.heldPost.create({ data: { kind: kind as "reply", postId: id, aiCallId: "call-" + id, hiddenAt: at } });
  if (state === "not sure")
    await db.aiFlag.create({ data: { kind, thingId: id, personId: writer.id, reason: "other", wouldHide: false, at } });
  if (state === "by a person")
    await db.appeal.create({
      data: {
        userId: writer.id,
        subjectKind: kind,
        subjectId: id + "." + at.getTime(),
        words: "Please look.",
        askedAt: at,
        firstCallById: hiddenById,
      },
    });
  return { id, remove };
}

const READS: { page: string; kind: Kind; state?: State; read: (id: string) => Promise<unknown> }[] = [
  { page: "Held's hidden posts", kind: "reply", state: "by the AI", read: hiddenPosts },
  { page: "Held's posts the AI isn't sure about", kind: "reply", state: "not sure", read: flagged },
  { page: "who a post is about", kind: "reply", read: id => whosePosts([{ kind: "reply", id }]) },
  { page: "Reports' list of talk posts", kind: "reply", read: () => reportedTalks(lead) },
  { page: "a reported reply", kind: "reply", read: replyId => postCase(lead, { replyId }) },
  { page: "Look again", kind: "reply", state: "by a person", read: looks("reply") },
  { page: "Look again", kind: "answer", state: "by a person", read: looks("answer") },
  { page: "Reports' list of messages", kind: "message", read: () => reported(lead) },
  { page: "a reported message", kind: "message", read: id => caseForStaff(lead, id) },
  ...(["reply", "message"] as const).flatMap(kind => [
    { page: "the Record's names", kind, read: (id: string) => gamesOf([about(kind, id)]) },
    {
      page: "the AI's spot checks",
      kind,
      read: (id: string) => judgedThings([{ purpose: "post", ...about(kind, id) }]),
    },
    { page: "a first week's calls", kind, read: (id: string) => thingsOf([line(kind, id)]) },
  ]),
];
/** The query that reads what it belongs to. */
const PARENT: Record<Kind, RegExp> = {
  reply: /"Talk"\."id" (IN \(|= )\$/,
  message: /"HelpThread"\."id" (IN \(|= )\$/,
  answer: /"PlayerReview"\."id" (IN \(|= )\$/,
};

describe("what is deleted while a page reads it", () => {
  for (const { page, kind, state = "reported", read } of READS)
    it(`is left out of ${page} (${kind})`, async () => {
      const { id, remove } = await written(kind, state),
        says = async (client: PrismaClient) => Bun.inspect(await within(client, () => read(id)), { depth: 9 });
      expect(await says(db)).toContain(id);
      expect(await betweenReads(database.url, PARENT[kind], remove, says)).not.toContain(id);
    });
  // The page of a link and the owner of a picture go with their account.
  for (const [kind, parent] of [
    ["link", /"MakerPage"\."id" (IN \(|= )\$/],
    ["photo", /"User"\."id" (IN \(|= )\$/],
  ] as const)
    it(`is left out of Held's cards about a ${kind}`, async () => {
      const personId = "gone" + number++,
        about = "about-" + personId;
      await db.user.create({
        data: {
          id: personId,
          name: "Name of " + personId,
          email: personId + "@example.test",
          makerPage: {
            create: {
              handle: personId,
              name: "Theirs",
              links: { create: { id: about, kind: "link", title: "Shop", url: "https://shop.example/", position: 0 } },
            },
          },
        },
      });
      await db.mediaCheck.create({
        data: { id: about, ownerId: personId, kind: "photo", key: "photos/" + personId, state: "shown", at },
      });
      await db.aiFlag.create({ data: { kind, thingId: about, personId, reason: "scam", wouldHide: true, at } });
      const says = async (client: PrismaClient) => Bun.inspect(await within(client, () => flagged()), { depth: 9 });
      const leave = () =>
        db.$transaction([
          db.aiFlag.deleteMany({ where: { personId } }),
          db.mediaCheck.deleteMany({ where: { ownerId: personId } }),
          db.makerPage.delete({ where: { userId: personId } }),
          db.user.delete({ where: { id: personId } }),
        ]);
      expect(await says(db)).toContain(about);
      expect(await betweenReads(database.url, parent, leave, says)).not.toContain(about);
    });
});

/** Takes one row away at once, though others still point to it, as a read in two parts can find it. */
const drop = (table: "Game" | "User" | "MakerPage", id: string) => () =>
  db.$transaction([
    db.$executeRaw`SET LOCAL session_replication_role = replica`,
    db.$executeRawUnsafe(`DELETE FROM "${table}" WHERE id = $1`, id),
  ]);

describe("a post that staff press on while it goes", () => {
  for (const kind of ["review", "answer", "talk", "reply", "message"] as const)
    for (const goes of ["Game", "User"] as const)
      it(`is gone when the ${goes === "Game" ? "game" : "writer"} of a ${kind} is deleted`, async () => {
        const id = "press" + number++,
          words = "Words of " + id,
          by = { userId: id, words, madeAt: at };
        await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
        const { id: made } = await db.game.create({
          data: {
            id: "game" + id,
            publicId: "pressgame" + "abcdefghijklmnopqrstuvwxyz"[number % 26],
            slug: id,
            name: "Game of " + id,
            makerUserId: reporter.id,
          },
        });
        const under = { gameId: made, userId: reporter.id, ...dates };
        if (kind === "review" || kind === "answer")
          await db.playerReview.create({
            data: {
              ...under,
              id,
              stars: 4,
              playedSeconds: 900,
              ...(kind === "review" ? { userId: id, words } : { answer: { create: { ...by, changedAt: at } } }),
            },
          });
        else if (kind === "talk")
          await db.talk.create({ data: { ...under, id, userId: id, title: "Any tips?", body: words } });
        else if (kind === "reply")
          await db.talk.create({
            data: { ...under, title: "Any tips?", replies: { create: { ...by, id, changedAt: at } } },
          });
        else
          await db.helpThread.create({
            data: {
              gameId: made,
              userId: reporter.id,
              topic: "other",
              state: "fixed",
              madeAt: at,
              lastAt: at,
              fixedAt: at,
              messages: { create: { ...by, id, fromMaker: false } },
            },
          });
        const read = (client: PrismaClient) => postOf(client, kind, id);
        expect((await read(db))?.wrote).toContain(words);
        const parent = goes === "Game" ? /"Game"\."id" (IN \(|= )\$/ : /"User"\."id" (IN \(|= )\$/;
        expect(await betweenReads(database.url, parent, drop(goes, goes === "Game" ? made : id), read)).toBeNull();
      });

  it("has no owner when the page of a link is deleted", async () => {
    const id = "press" + number++;
    await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
    const link = { id, kind: "link" as const, title: "Shop", url: "https://shop.example/", position: 0 };
    await db.makerPage.create({ data: { id, userId: id, handle: id, name: "Theirs", links: { create: link } } });
    const read = (client: PrismaClient) => ownerOf(client, "link", id);
    expect(await read(db)).toBe(id);
    expect(
      await betweenReads(database.url, /"MakerPage"\."id" (IN \(|= )\$/, drop("MakerPage", id), read),
    ).toBeUndefined();
  });
});
