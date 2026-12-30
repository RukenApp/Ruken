import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { FOLLOWED_BACK_MS, FOLLOWED_MOST, LIVE_FOR_MS } from "../../../src/features/creators/limits.ts";
import type { PostCard } from "../../../src/features/creators/ports.ts";
import { postForAddress, postsOfGame, postsOfPeople, postsOfPerson } from "../../../src/features/creators/posts.ts";
import type { Person } from "../../../src/features/creators/states.ts";
import { seenPosts } from "../../../src/features/creators/store/posts.ts";
import { STREAMS_SWITCH } from "../../../src/features/creators/store/settings.ts";
import { feedPosts } from "../../../src/features/feed/posts.ts";
import { apartOf } from "../../../src/features/people/people.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { AppRoot } from "../../../src/lib/server/root.ts";
import { GET } from "../../../src/routes/api/feed/posts/+server.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Reading creators' posts: who sees which, and what each card says (sections 3.2 and 5.1 of the Slice 10a spec). No post can be deleted from
// the database, so each test has people of its own, and what it changes about a game it puts back.
setDefaultTimeout(60_000);
const [orbit, moss, tide, drift] = GAMES,
  night = GAMES.find(game => game.slug === "test-night")!,
  pixel = orbit.makerUserId;
const preview = { auth: { production: false } },
  grown = new Date("2000-01-01"),
  teen = new Date("2028-06-01");
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
  people = 0;

async function inside<T>(work: () => Promise<T>, on = db): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => on,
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
const now = () => new Date(clock.epochMs()),
  before = (ms: number) => new Date(clock.epochMs() - ms);
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  clock = new TestClock("2027-01-02T18:00:00Z");
  await seed(db as unknown as PrismaClient);
});
afterAll(async () => {
  await database?.stop();
});
// What one test put up is older than what the next does, and none of its streams is still on.
beforeEach(() => {
  clock.advance({ hours: 1 });
});

async function person(adultOn = grown, page?: { listed: boolean }): Promise<string> {
  const id = `reads-${++people}`;
  await db.user.create({ data: { id, name: "Account " + id, email: id + "@example.test", adultOn } });
  if (page)
    await db.makerPage.create({
      data: { userId: id, handle: id, name: "Page " + id, photoKey: `photos/${id}.png`, ...page },
    });
  return id;
}
type State = "making" | "waiting" | "sent_back" | "shown" | "taken_down" | "locked" | "deleted";
async function to(id: string, state: State | "ended", at = now()) {
  const more =
    state === "shown"
      ? { shownAt: at }
      : state === "making"
        ? { sentAt: at }
        : state === "locked"
          ? { lockedAt: at }
          : state === "sent_back"
            ? { why: "music" }
            : state === "taken_down"
              ? { why: "music", downAt: at, downById: "staff" }
              : {};
  await db.creatorPost.update({ where: { id }, data: { state, ...more } });
}
/** A clip that went all the way, or as far as `states` says. */
async function clip(
  creatorUserId: string,
  { game = orbit.id as string, at = now(), states = ["making", "waiting", "shown"] as State[] } = {},
): Promise<string> {
  const { id } = await db.creatorPost.create({
    data: {
      kind: "clip",
      state: "draft",
      creatorUserId,
      gameId: game,
      createdAt: at,
      clip: {
        create: {
          type: "video/mp4",
          bytes: 1000,
          uploads: 1,
          round: 1,
          cameAt: at,
          says: "Look at this",
          width: 1080,
          height: 1920,
          durationMs: 20_000,
          sizes: [360, 720],
          encodedAt: at,
        },
      },
    },
  });
  await db.fanClipSent.create({ data: { postId: id, round: 1, at } });
  for (const state of states) await to(id, state, at);
  return id;
}
/** Somebody goes live. Their channel is linked the first time. */
const stream = (userId: string, { game = orbit.id as string, at = now() } = {}) =>
  db.$transaction(async tx => {
    const place = "twitch",
      { id: channelId } = await tx.creatorChannel.upsert({
        where: { place_placeUserId: { place, placeUserId: userId } },
        update: {},
        create: { userId, place, placeUserId: userId, name: userId + "_tv", linkedAt: at },
      });
    const { id } = await tx.creatorPost.create({
      data: { kind: "stream", state: "live", creatorUserId: userId, gameId: game, createdAt: at, shownAt: at },
    });
    await tx.liveStream.create({
      data: {
        postId: id,
        channelId,
        place,
        startedAt: before(60_000),
        seenAt: at,
        title: "A long evening",
        watching: 12,
      },
    });
    return id;
  });
const end = (id: string) =>
  db.$transaction(async tx => {
    await tx.creatorPost.update({ where: { id }, data: { state: "ended" } });
    await tx.liveStream.update({ where: { postId: id }, data: { endedAt: now() } });
  });
const block = (userId: string, otherId: string, kind: "block" | "mute" = "block") =>
  db.personLimit.create({ data: { userId, otherId, kind, madeAt: now() } });
const unblock = (userId: string, otherId: string) => db.personLimit.deleteMany({ where: { userId, otherId } });

const asker = async (userId: string | null, ageBand: Person["ageBand"] = "adult"): Promise<Person | null> =>
  userId === null ? null : { userId, ageBand, apart: await apartOf(userId) };
const open = (userId: string | null, id: string, ageBand?: Person["ageBand"], root = preview) =>
  inside(async () => postForAddress(root, await asker(userId, ageBand), id, clock));
/** Every list of other people's posts that this one could be in, and whether it is. */
const lists = (
  userId: string | null,
  id: string,
  creator: string,
  game: string = orbit.id,
  ageBand?: Person["ageBand"],
) =>
  inside(async () => {
    const who = await asker(userId, ageBand),
      all = [await postsOfGame(preview, who, [game], 50, clock), await postsOfPerson(preview, who, creator, clock)];
    if (who) all.push(await postsOfPeople(preview, who, [creator], clock));
    return all.map(cards => cards.some(card => card.seen.post === id));
  });
const idsOf = (cards: PostCard[]) => cards.map(card => card.seen.post);

it("says of a clip what its card shows, and to each person their own marks", async () => {
  const rosa = await person(grown, { listed: true }),
    fan = await person(),
    other = await person(),
    id = await clip(rosa);
  await db.creatorMark.createMany({
    data: (
      [
        [fan, "like"],
        [fan, "save"],
        [other, "like"],
        [other, "repost"],
      ] as const
    ).map(([userId, kind]) => ({ userId, kind, postId: id, at: now() })),
  });
  await db.makerFollow.create({ data: { followerId: fan, makerId: rosa, followedAt: now() } });
  const counts = { likes: 2, saves: 1, reposts: 1 },
    none = { liked: false, saved: false, reposted: false };
  const mine = (await open(fan, id))!;
  expect(mine).toMatchObject({
    seen: {
      post: id,
      kind: "clip",
      as: "anyone",
      state: "shown",
      files: "signed",
      round: 1,
      muted: false,
      nicknameOnly: false,
    },
    at: now(),
    game: { id: orbit.id, slug: orbit.slug, name: orbit.name },
    creator: { id: rosa, name: "Page " + rosa, handle: rosa, photoKey: `photos/${rosa}.png`, following: true },
    marks: { ...counts, liked: true, saved: true, reposted: false },
    about: { says: "Look at this", durationMs: 20_000, sizes: [360, 720], wide: false },
  });
  expect(await open(null, id)).toEqual({
    ...mine,
    creator: { ...mine.creator, following: false },
    marks: { ...counts, ...none },
  });
  expect((await open(rosa, id))!.seen.as).toBe("creator");
  expect(await lists(fan, id, rosa)).toEqual([true, true, true]);
  expect(await open(fan, "no-such-post")).toBeNull();

  // A page that isn't there for others gives a name and no link, and so does nobody's page.
  await db.makerPage.update({ where: { userId: rosa }, data: { listed: false } });
  expect((await open(fan, id))!.creator).toMatchObject({
    name: "Page " + rosa,
    handle: null,
    photoKey: null,
    following: false,
  });
  expect((await open(fan, await clip(other)))!.creator).toMatchObject({
    name: "Account " + other,
    handle: null,
    photoKey: null,
  });
});

it("shows a nickname and no picture of a creator under 18, and nothing of theirs while that is shut", async () => {
  const young = await person(teen, { listed: true }),
    id = await clip(young),
    card = await open(null, id);
  expect([card!.seen.nicknameOnly, card!.creator]).toEqual([
    true,
    { id: young, name: "Page " + young, handle: young, photoKey: null, following: false },
  ]);
  // On Ruken's own address every door is shut, so there is no such post, for its creator neither.
  const production = { auth: { production: true } };
  for (const who of [null, young]) expect(await open(who, id, "under18", production)).toBeNull();
  expect(await inside(() => postsOfGame(production, null, [orbit.id], 50, clock))).toEqual([]);
});

it("has no post for others that is hidden, whatever the reason, and tells its creator only as much as they may know", async () => {
  const fan = await person(),
    game = (data: Parameters<typeof db.game.update>[0]["data"]) => db.game.update({ where: { id: orbit.id }, data }),
    { releasedAt } = await db.game.findUniqueOrThrow({ where: { id: orbit.id } });
  const report = (postId: string) =>
    db.creatorReport.create({ data: { userId: fan, postId, reason: "child", madeAt: now(), changedAt: now() } });
  type Case = [
    name: string,
    hides: (creator: string, id: string) => Promise<unknown>,
    creatorSees: object | null,
    back?: (creator: string) => Promise<unknown>,
  ];
  const cases: Case[] = [
    [
      "on hold",
      creator =>
        db.accountHold.create({
          data: { userId: creator, kind: "for_good", reason: "scam", fromAt: now(), madeById: "staff" },
        }),
      { state: "shown", hidden: "creator" },
    ],
    [
      "closing",
      creator => db.user.update({ where: { id: creator }, data: { status: "pending_deletion" } }),
      { state: "shown", hidden: "creator" },
    ],
    [
      "maker takes none",
      () => db.fanClipsOff.create({ data: { gameId: orbit.id, at: now() } }),
      { state: "shown", hidden: "game" },
      () => db.fanClipsOff.delete({ where: { gameId: orbit.id } }),
    ],
    ["maker blocked them", creator => block(pixel, creator), { state: "shown", hidden: "game" }],
    ["they blocked the maker", creator => block(creator, pixel), { state: "shown", hidden: "game" }],
    [
      "game off",
      () => game({ state: "taken_down", livePullId: null }),
      { state: "shown", hidden: "game" },
      () => game({ state: "live", livePullId: orbit.pullId }),
    ],
    [
      "game not out",
      () => game({ releasedAt: new Date(clock.epochMs() + 60_000) }),
      { state: "shown", hidden: "game" },
      () => game({ releasedAt }),
    ],
    ["possible harm", (_, id) => report(id), { state: "shown", hidden: "harm" }],
    [
      "no sizes",
      (_, id) => db.fanClip.update({ where: { postId: id }, data: { encodedAt: null } }),
      { state: "shown", hidden: "sizes" },
    ],
    ["taken down", (_, id) => to(id, "taken_down"), { state: "taken_down", hidden: null }],
    ["locked", (_, id) => to(id, "locked"), { state: "checking", hidden: null }],
    ["deleted", (_, id) => to(id, "deleted"), null],
  ];
  for (const [name, hides, creatorSees, back] of cases) {
    const creator = await person(),
      id = await clip(creator);
    expect(await lists(fan, id, creator), name).toEqual([true, true, true]);
    await hides(creator, id);
    for (const who of [null, fan]) {
      expect(await open(who, id), name).toBeNull();
      expect(await lists(who, id, creator), name).not.toContain(true);
    }
    const own = await open(creator, id);
    if (creatorSees) expect(own!.seen, name).toMatchObject({ as: "creator", ...creatorSees });
    else expect(own, name).toBeNull();
    // Their own list for everybody leaves it out too. The Studio has it.
    expect((await lists(creator, id, creator))[0], name).toBe(false);
    if (!back) continue;
    await back(creator);
    expect(await lists(fan, id, creator), name).toEqual([true, true, true]);
  }
});

it("keeps apart who blocked whom, both ways, and an older game from who is too young", async () => {
  const creator = await person(),
    fan = await person(),
    id = await clip(creator),
    late = await clip(creator, { game: night.id });
  for (const [one, two] of [
    [fan, creator],
    [creator, fan],
    [fan, pixel],
    [pixel, fan],
  ] as const) {
    await block(one, two);
    expect(await open(fan, id)).toBeNull();
    expect(await lists(fan, id, creator)).toEqual([false, false, false]);
    // They can sign out and see it, as with everything public.
    expect(await open(null, id)).not.toBeNull();
    await unblock(one, two);
  }
  // Adults can open it from the game or the profile. Followed has no 18+ games.
  expect(await lists(fan, late, creator, night.id)).toEqual([true, true, false]);
  for (const band of ["under18", "under16"] as const) {
    expect(await open(fan, late, band)).toBeNull();
    expect(await lists(fan, late, creator, night.id, band)).toEqual([false, false, false]);
  }
  expect(await open(null, late)).toBeNull();
});

it("leaves a muted person's posts out of every list, and opens one by its address", async () => {
  const creator = await person(),
    fan = await person(),
    id = await clip(creator),
    live = await stream(creator);
  for (const muted of [creator, pixel]) {
    await block(fan, muted, "mute");
    for (const post of [id, live]) {
      expect((await open(fan, post))!.seen.muted).toBe(true);
      expect(await lists(fan, post, creator)).toEqual([false, false, false]);
    }
    await unblock(fan, muted);
  }
  expect(await lists(fan, live, creator)).toEqual([true, true, true]);
});

it("shows a stream while its place says that it is live, and after that when it was last seen", async () => {
  const creator = await person(),
    fan = await person(),
    id = await stream(creator),
    began = now();
  const live = (await open(fan, id))!;
  expect([live.seen.state, live.about]).toEqual([
    "live",
    {
      place: "twitch",
      channel: creator + "_tv",
      startedAt: before(60_000),
      endedAt: null,
      title: "A long evening",
      watching: 12,
    },
  ]);
  clock.advance(LIVE_FOR_MS);
  expect(await lists(fan, id, creator)).toEqual([true, true, true]);
  // Nobody ended it: its row still says that it is live.
  clock.advance(1);
  const faded = (await open(fan, id))!;
  expect([faded.seen.state, faded.about]).toMatchObject([
    "ended",
    { endedAt: began, title: null, watching: null, channel: creator + "_tv" },
  ]);
  expect(await lists(fan, id, creator)).toEqual([false, true, false]);
  clock.advance({ minutes: 1 });
  await end(id);
  expect((await open(fan, id))!.about).toMatchObject({ endedAt: now(), title: null, watching: null });

  // Unlinked, it keeps its place and says no name.
  await db.creatorChannel.updateMany({ where: { userId: creator }, data: { unlinkedAt: now(), answer: null } });
  expect((await open(fan, id))!.about).toMatchObject({
    place: "twitch",
    channel: null,
    startedAt: null,
    endedAt: now(),
  });
});

it("uses the same last answer for cards and files when two reports closed together", async () => {
  const creator = await person(),
    userId = await person(),
    postId = await clip(creator);
  const report = { userId, reason: "child", madeAt: now(), changedAt: now() };
  await db.creatorReport.createMany({
    data: [
      { ...report, postId: await clip(creator), id: "answer-a", closedAt: now(), closedAs: "taken_down" },
      { ...report, postId: await clip(creator), id: "answer-b", closedAt: now(), closedAs: "left_up" },
      { ...report, postId },
    ],
  });
  expect(await open(null, postId)).not.toBeNull();
  expect((await inside(() => seenPosts(preview, null, [postId], clock))).has(postId)).toBe(true);
});

it("hides every stream with one switch, all of somebody's once one was wrong, and all of theirs at a report of harm", async () => {
  const creator = await person(),
    fan = await person(),
    first = await stream(creator),
    film = await clip(creator);
  await end(first);
  const second = await stream(creator),
    hidden = async (id: string) => (await open(creator, id))!.seen.hidden;
  const gone = async (why: string) => {
    for (const id of [first, second]) {
      expect([await open(fan, id), await open(null, id)]).toEqual([null, null]);
      expect(await lists(fan, id, creator)).toEqual([false, false, false]);
      expect(await hidden(id)).toBe(why as never);
    }
    // A clip is looked at before it shows, so none of this is about one.
    expect(await open(fan, film)).not.toBeNull();
  };
  const name = STREAMS_SWITCH;
  await db.staffSwitch.upsert({
    where: { name },
    create: { name, off: true, why: "", byId: "owner", at: now() },
    update: { off: true },
  });
  await gone("switch");
  await db.staffSwitch.delete({ where: { name } });
  expect(await open(fan, second)).not.toBeNull();

  const { id } = await db.creatorReport.create({
    data: { userId: fan, postId: first, reason: "child", madeAt: now(), changedAt: now() },
  });
  await gone("harm");
  await db.creatorReport.update({ where: { id }, data: { closedAt: now(), closedAs: "left_up" } });
  expect(await open(fan, second)).not.toBeNull();
  // The next such report by the same person hides nothing, and waits for somebody.
  const other = await person(),
    third = await clip(other);
  await db.creatorReport.create({
    data: { userId: fan, postId: third, reason: "child", madeAt: now(), changedAt: now() },
  });
  expect(await open(null, third)).not.toBeNull();
  expect(await lists(fan, third, other)).toEqual([true, true, true]);

  await db.$transaction(async tx => {
    await tx.creatorPost.update({
      where: { id: first },
      data: { state: "taken_down", why: "other", downAt: now(), downById: "staff" },
    });
    await tx.streamsStopped.create({ data: { postId: first, userId: creator, at: now() } });
  });
  expect([await open(fan, first), await open(fan, second), await hidden(second)]).toEqual([null, null, "stopped"]);
  await db.streamsStopped.updateMany({ where: { userId: creator }, data: { endedAt: now(), endedById: "owner" } });
  expect(await open(fan, second)).not.toBeNull();
});

it("gives of each game who is live and then the newest clips, and nobody hidden takes another's place", async () => {
  const [ana, ben, fan] = [await person(), await person(), await person()],
    game = moss.id;
  const old = await clip(ana, { game, at: before(3000) }),
    middle = await clip(ana, { game, at: before(2000) }),
    live = await stream(ben, { game, at: before(4000) });
  for (let i = 0; i < 2; i++) await clip(ben, { game });
  await clip(ana);
  const get = (who: string | null, most: number) =>
    inside(async () =>
      idsOf(await postsOfGame(preview, await asker(who), [game, orbit.id, "no-such-game"], most, clock)),
    );
  expect((await get(null, 1))[0]).toBe(live);
  // One stream and one clip of moss, and one clip of the other game.
  expect(await get(null, 1)).toHaveLength(3);
  for (const kind of ["mute", "block"] as const) {
    await block(fan, ben, kind);
    expect(await inside(async () => idsOf(await postsOfGame(preview, await asker(fan), [game], 2, clock)))).toEqual([
      middle,
      old,
    ]);
    await unblock(fan, ben);
  }
});

it("skips blocked and reported clips before picking four and never doubles a repeated game", async () => {
  const fan = await person(),
    visible = await person(),
    blocked = await person(),
    reported = await person();
  const game = moss.id,
    ids: string[] = [];
  for (let i = 1; i <= 4; i++) ids.push(await clip(visible, { game, at: before(i * 1000) }));
  await block(moss.makerUserId, blocked);
  for (let i = 0; i < 4; i++) {
    await clip(blocked, { game });
    const postId = await clip(reported, { game });
    await db.creatorReport.create({ data: { userId: fan, postId, reason: "child", madeAt: now(), changedAt: now() } });
  }
  const who = (await inside(() => asker(fan)))!;
  expect(idsOf(await inside(() => postsOfGame(preview, who, [game, game], 4, clock)))).toEqual(ids);
  expect(idsOf(await inside(() => postsOfPeople(preview, who, [visible, visible, blocked, reported], clock)))).toEqual(
    ids,
  );
});

it("gives Followed what people showed in the last 30 days, twenty at most and the newest first", async () => {
  const [ana, ben, fan] = [await person(), await person(), await person()],
    start = clock.epochMs(),
    at = (minutes: number) => new Date(start - minutes * 60_000);
  const get = () => inside(async () => postsOfPeople(preview, (await asker(fan))!, [ana, ben], clock));
  await clip(ana, { at: new Date(start - FOLLOWED_BACK_MS - 1) });
  const last = await clip(ana, { at: new Date(start - FOLLOWED_BACK_MS) });
  await clip(await person());
  await end(await stream(ben, { at: at(60) }));
  expect(idsOf(await get())).toEqual([last]);
  const ids: string[] = [];
  for (let minute = FOLLOWED_MOST + 3; minute > 0; minute--)
    ids.unshift(await clip(minute % 2 ? ana : ben, { at: at(minute) }));
  const live = await stream(ben, { at: at(0) });
  for (let i = 0; i < FOLLOWED_MOST; i++) await clip(ana, { game: night.id, at: at(0) });
  expect(idsOf(await get())).toEqual([live, ...ids].slice(0, FOLLOWED_MOST));
  // Without one of the two there is room for the other's.
  await block(fan, ben, "mute");
  expect(idsOf(await get())).toEqual([...ids.filter((_, place) => (place + 1) % 2), last]);
});

it("gives a creator all of their own with its state, and others what is up", async () => {
  const creator = await person(),
    at = (seconds: number) => before(seconds * 1000);
  const path = {
    waiting: ["making", "waiting"],
    sent_back: ["making", "waiting", "sent_back"],
    shown: ["making", "waiting", "shown"],
    taken_down: ["making", "waiting", "shown", "taken_down"],
    deleted: ["deleted"],
  } as const;
  const ids: Record<string, string> = { draft: await clip(creator, { at: at(9), states: [] }) };
  for (const [index, [state, states]] of Object.entries(path).entries())
    ids[state] = await clip(creator, { at: at(8 - index), states: [...states] });
  const get = (who: string | null) =>
    inside(async () =>
      (await postsOfPerson(preview, await asker(who), creator, clock)).map(({ seen }) => [seen.state, seen.post]),
    );
  expect(await get(creator)).toEqual(
    (["taken_down", "shown", "sent_back", "waiting", "draft"] as const).map(state => [state, ids[state]!]),
  );
  expect(await get(null)).toEqual([["shown", ids.shown!]]);
});

it("answers the posts for a page on the screen, and the same for every one that isn't for whoever asks", async () => {
  // This address goes by the real time, so its two games have nothing from the other tests.
  const at = new Date(),
    creator = await person(),
    fan = await person(grown, { listed: true });
  const get = async (
    search: string,
    who: string | null = null,
    ageBand: Person["ageBand"] = "adult",
    production = false,
  ) =>
    inside(async () =>
      GET({
        url: new URL("https://ruken.test/api/feed/posts" + search),
        cookies: { get: () => undefined },
        locals: {
          root: {
            auth: { production, baseURL: "https://ruken.test" },
            files: new MemoryFileStore(),
            runInBackground: () => {},
            feedPublic: "",
            privateFeed: () => null,
          } as unknown as AppRoot,
          viewer: who === null ? null : { userId: who, ageBand },
          consent: { day: null, analytics: false, errors: false },
        },
      } as never),
    );
  const page = (first: string) => `?seed=2026-12-20&games=${first},a,b,c,d`,
    posts = async (...asked: Parameters<typeof get>) => {
      const answer = await get(...asked);
      expect([answer.status, answer.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
      return answer.json();
    };
  const none = { posts: [] };
  expect(await posts(page(drift.id))).toEqual(none);
  const live = await stream(creator, { game: drift.id, at }),
    late = await stream(await person(), { game: night.id, at });
  expect(await posts(page(drift.id), fan)).toMatchObject({
    posts: [
      {
        id: "post." + live,
        key: `c.${live}~d`,
        after: "d",
        slug: drift.slug,
        gameId: drift.id,
        maker: { name: "Test Maker Pixel" },
        playtestBadge: false,
        marks: { likes: 0, saves: 0, reposts: 0, liked: false, saved: false, reposted: false },
        post: {
          id: live,
          kind: "stream",
          says: "A long evening",
          creator: { name: "Account " + creator, handle: null, photo: null, following: false, mine: false },
          stream: { place: "twitch", channel: creator + "_tv", live: true, watching: 12, endedAt: null },
        },
      },
    ],
  });
  expect((await posts(page(drift.id), creator)).posts[0].post.creator.mine).toBe(true);

  // A game of theirs that isn't for this person, one that isn't there, one with nothing, and one whose only creator they blocked.
  expect(await open(fan, late)).not.toBeNull();
  for (const [who, band] of [
    [null, "adult"],
    [fan, "adult"],
    [fan, "under16"],
  ] as const)
    for (const game of [night.id, "no-such-game", tide.id]) expect(await posts(page(game), who, band)).toEqual(none);
  await block(creator, fan);
  expect(await posts(page(drift.id), fan)).toEqual(none);
  await unblock(creator, fan);
  // It is never beside its own game, and a shorter page has no place for one.
  expect(await posts(`?seed=2026-12-20&games=a,b,c,d,${drift.id}`)).toEqual(none);
  expect(await posts(`?seed=2026-12-20&games=${drift.id},a,b,c`)).toEqual(none);

  for (const search of ["", "?seed=2026-12-20", `?seed=now&games=${drift.id}`, page("x".repeat(65)), page("")])
    await expect(get(search)).rejects.toMatchObject({
      status: 400,
      body: { message: "That is not a page of the feed." },
    });
  const shut = await get(page(drift.id), fan, "adult", true);
  expect([shut.status, await shut.text()]).toEqual([404, ""]);
});

it("reads a page's posts with two questions, and of 10,000 posts only those near the top", async () => {
  await db.$transaction(
    async tx => {
      await tx.$executeRaw`INSERT INTO "User" ("id", "name", "email", "adultOn", "updatedAt")
      SELECT 'crowd-' || n, 'Somebody', 'crowd-' || n || '@example.test', '2000-01-01', now() FROM generate_series(1, 200) n`;
      await tx.$executeRaw`INSERT INTO "CreatorPost" ("id", "kind", "creatorUserId", "gameId", "state", "createdAt")
      SELECT 'crowd-' || n, 'clip', 'crowd-' || 1 + n % 200, (ARRAY[${orbit.id}, ${moss.id}, ${tide.id}, ${drift.id}, 'seed-game-bloom'])[1 + n % 5], 'draft', ${now()}::timestamptz - n * interval '1 minute'
      FROM generate_series(1, 10000) n`;
      await tx.$executeRaw`INSERT INTO "FanClip" ("postId", "uploads", "round", "cameAt", "type", "bytes", "width", "height", "durationMs", "sizes", "encodedAt")
      SELECT "id", 1, 1, "createdAt", 'video/mp4', 1000, 1080, 1920, 20000, '{360}', "createdAt" FROM "CreatorPost" WHERE "id" LIKE 'crowd-%'`;
      await tx.$executeRaw`INSERT INTO "FanClipSent" ("postId", "round", "at") SELECT "id", 1, "createdAt" FROM "CreatorPost" WHERE "id" LIKE 'crowd-%'`;
      await tx.$executeRaw`ANALYZE "CreatorPost", "FanClip", "FanClipSent"`;
      await tx.$executeRaw`UPDATE "CreatorPost" SET "state" = 'making', "sentAt" = "createdAt" WHERE "id" LIKE 'crowd-%'`;
      await tx.$executeRaw`UPDATE "CreatorPost" SET "state" = 'waiting' WHERE "id" LIKE 'crowd-%'`;
      await tx.$executeRaw`UPDATE "CreatorPost" SET "state" = 'shown', "shownAt" = "createdAt" WHERE "id" LIKE 'crowd-%'`;
    },
    { timeout: 50_000 },
  );
  await db.$executeRaw`ANALYZE`;
  // The newest of the first game is by somebody they blocked.
  const fan = await person(),
    blocked = "crowd-6";
  await block(fan, blocked);
  const logged = new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.url }),
    log: [{ emit: "event", level: "query" }],
  });
  const seen: { query: string; params: string }[] = [],
    took: number[] = [],
    games = [orbit.id, moss.id, tide.id, drift.id, "seed-game-bloom"];
  logged.$on("query", event => {
    seen.push(event);
  });
  // The addresses of the files are another unit's, so what is asked here is the reading.
  const read = () =>
    inside(async () => postsOfGame(preview, await asker(fan), games, 4, clock), logged as unknown as typeof db);
  try {
    for (let time = 0; time < 10; time++) {
      const began = performance.now(),
        cards = await read();
      took.push(performance.now() - began);
      for (const game of games)
        expect(cards.filter(card => card.game.id === game && card.seen.kind === "clip")).toHaveLength(4);
      expect(cards.some(card => card.creator.id === blocked)).toBe(false);
    }
    // The feed asks nothing beside these: with no game to ask about it asks nothing at all.
    expect(seen).toHaveLength(20);
    const posts = feedPosts(preview as never, undefined, clock)!;
    expect(
      await inside(
        () => posts.forPage({ userId: fan, ageBand: "adult" }, "2027-01-02", [{ key: "a", gameId: null }]),
        logged as unknown as typeof db,
      ),
    ).toEqual([]);
    expect(seen).toHaveLength(20);
    const who = (await inside(() => asker(fan)))!;
    const following = await inside(
      () => postsOfPeople(preview, who, ["crowd-1", "crowd-2"], clock),
      logged as unknown as typeof db,
    );
    expect(following).toHaveLength(FOLLOWED_MOST);
    expect(seen).toHaveLength(21);
  } finally {
    await logged.$disconnect();
  }

  interface Plan {
    "Relation Name"?: string;
    "Actual Rows": number;
    "Actual Loops": number;
    "Rows Removed by Filter"?: number;
    Plans?: Plan[];
  }
  const parts = (plan: Plan): Plan[] => [plan, ...(plan.Plans ?? []).flatMap(parts)];
  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  try {
    const { query, params } = seen[1]!,
      { rows } = await client.query("EXPLAIN (ANALYZE, FORMAT JSON) " + query, JSON.parse(params));
    const posts = parts(rows[0]["QUERY PLAN"][0].Plan).filter(part => part["Relation Name"] === "CreatorPost");
    const count = posts.reduce(
      (all, part) => all + (part["Actual Rows"] + (part["Rows Removed by Filter"] ?? 0)) * part["Actual Loops"],
      0,
    );
    // The time is only printed: it says as much about this machine as about the query. The rows are what is held to a limit.
    console.info(`A page's posts, of 10,000: ${String(count)} rows of posts in ${Math.min(...took).toFixed(1)} ms`);
    expect(count).toBeLessThan(500);

    const followed = seen[20]!;
    const result = await client.query("EXPLAIN (ANALYZE, FORMAT JSON) " + followed.query, JSON.parse(followed.params));
    const readByPeople = parts(result.rows[0]["QUERY PLAN"][0].Plan)
      .filter(part => part["Relation Name"] === "CreatorPost")
      .reduce(
        (sum, part) => sum + (part["Actual Rows"] + (part["Rows Removed by Filter"] ?? 0)) * part["Actual Loops"],
        0,
      );
    console.info(`Followed, two people of 200: ${String(readByPeople)} rows of posts`);
    expect(readByPeople).toBeLessThan(500);
  } finally {
    await client.end();
  }
});
