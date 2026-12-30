import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import { gate } from "../../../src/features/creators/gates.ts";
import { seenPosts } from "../../../src/features/creators/store/posts.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { load as joinLoad } from "../../../src/routes/join/+layout.server.ts";
import { load as playLoad } from "../../../src/routes/play/[slug]/+page.server.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { grownUp, liveStream, shownClip } from "../../support/posts.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Who a post brought to a game: section 7.2 of the Slice 10a spec. Each play goes through the play page itself. The database keeps every play,
// so nobody here is new to a game twice, and each case has somebody of its own. None of them ever paid.
setDefaultTimeout(60_000);
const [game, other] = GAMES,
  gameId = game.id;
let database: TestDatabase,
  db: PrismaClient,
  creator: string,
  clip: string,
  plays = 0;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma as unknown as PrismaClient;
  await seed(db);
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  creator = await grownUp(db);
  clip = await shownClip(db, creator, gameId);
});

const inside = async (work: () => Promise<unknown>, on = db) => {
  await databasePerRequest(
    () => on as unknown as TestDatabase["prisma"],
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
const as = (userId: string, change: Partial<Viewer> = {}): Viewer => ({
  userId,
  sessionId: "s",
  name: "Somebody",
  handle: null,
  ageBand: "adult",
  ageVerified: true,
  isMember: true,
  isStaff: false,
  ...change,
});
const someone = async (change: Partial<Viewer> = {}) => as(await grownUp(db), change);

type Later = (() => Promise<void>)[];
/** What the play page does for them. What it leaves for afterwards goes into `later`, and hasn't begun. */
async function page(
  who: Viewer | null,
  query: string,
  later: Later,
  { slug = game.slug, production = false }: { slug?: string; production?: boolean } = {},
) {
  const play = {
    passSecret: "example",
    siteOrigin: "https://example.test",
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
  };
  return (await playLoad({
    url: new URL(`https://example.test/play/${slug}${query}`),
    params: { slug },
    parent: async () => ({ languages: ["en"] }),
    setHeaders() {},
    getClientAddress: () => `test-${++plays}`,
    request: new Request("https://example.test/"),
    cookies: { get: () => undefined },
    locals: {
      viewer: who,
      consent: { analytics: false, answered: false },
      root: {
        auth: { production },
        play,
        runInBackground: (task: Later[number]) => {
          later.push(task);
        },
      },
    },
  } as never)) as { play?: { session: { id: string } }; gate?: { next: string } };
}
/** The game that the page to join, or the one after it, sends them on to. */
const goesOn = async (who: Viewer, next: string, production = false) =>
  (
    (await joinLoad({
      url: new URL("https://example.test/join/done?next=" + encodeURIComponent(next)),
      route: { id: "/join/done" },
      setHeaders() {},
      locals: { viewer: who, root: { auth: { production }, privateFeed: () => null, runInBackground() {} } },
    } as never)) as { game: object | null }
  ).game;
/** Opens the game from this address, to the end of what comes after. */
async function opens(who: Viewer, query: string, options: Parameters<typeof page>[3] = {}, on = db) {
  await inside(async () => {
    const later: Later = [];
    expect(await page(who, query, later, options)).toMatchObject({ play: { session: {} } });
    for (const task of later) await task();
  }, on);
}
const from = (post: string) => "?from=" + post;
const brought = async (who: Viewer) =>
  (await db.playerBrought.findMany({ where: { playerUserId: who.userId }, orderBy: { gameId: "asc" } })).map(
    ({ gameId, postId }) => [gameId, postId],
  );
/** Changes the game for one test and puts it back. */
async function having(data: Parameters<PrismaClient["game"]["update"]>[0]["data"], work: () => Promise<void>) {
  const { makerUserId, releasedAt, freeToPlay } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  await db.game.update({ where: { id: gameId }, data });
  try {
    await work();
  } finally {
    await db.game.update({ where: { id: gameId }, data: { makerUserId, releasedAt, freeToPlay } });
  }
}

it("keeps the post that brought somebody new, from when they opened the game, and no other after it", async () => {
  const who = await someone(),
    second = await shownClip(db, creator, gameId),
    elsewhere = await shownClip(db, creator, other.id);
  await opens(who, from(clip));
  expect(await brought(who)).toEqual([[gameId, clip]]);
  const [play] = await db.playSession.findMany({ where: { userId: who.userId } });
  expect((await db.playerBrought.findFirstOrThrow({ where: { playerUserId: who.userId } })).at).toEqual(
    play!.startedAt,
  );
  await opens(who, from(second));
  expect(await brought(who)).toEqual([[gameId, clip]]);
  // Another game is new to them.
  await opens(who, from(elsewhere), { slug: other.slug });
  expect((await brought(who)).sort()).toEqual(
    [
      [gameId, clip],
      [other.id, elsewhere],
    ].sort(),
  );
});

it("counts a stream as it counts a clip", async () => {
  const who = await someone(),
    stream = await liveStream(db, creator, gameId);
  await opens(who, from(stream));
  expect(await brought(who)).toEqual([[gameId, stream]]);
});

it("keeps nobody who opened the game before, from wherever", async () => {
  const who = await someone();
  await opens(who, "");
  await opens(who, from(clip));
  expect(await brought(who)).toEqual([]);
});

it("keeps the first of two posts that they open at once, whichever is written first", async () => {
  const second = await shownClip(db, creator, gameId);
  for (const turned of [false, true]) {
    const who = await someone();
    await inside(async () => {
      const later: Later = [],
        first = await page(who, from(clip), later),
        next = await page(who, from(second), later);
      const [a, b] = await Promise.all(
        [first, next].map(({ play }) => db.playSession.findUniqueOrThrow({ where: { id: play!.session.id } })),
      );
      // Two in one millisecond go by their ids.
      const one =
        a!.startedAt < b!.startedAt || (a!.startedAt.getTime() === b!.startedAt.getTime() && a!.id < b!.id)
          ? clip
          : second;
      await Promise.all((turned ? later.reverse() : later).map(task => task()));
      expect(await brought(who)).toEqual([[gameId, one]]);
    });
  }
});

it("keeps nobody of the studio, of Ruken, or the creator, and never for one of Ruken's own games", async () => {
  const maker = await someone(),
    staff = await someone({ isStaff: true }),
    player = await someone();
  await having({ makerUserId: maker.userId }, () => opens(maker, from(clip)));
  await opens(staff, from(clip));
  await opens(as(creator), from(clip));
  await having({ makerUserId: "ruken-custodian" }, () => opens(player, from(clip)));
  for (const who of [maker, staff, as(creator), player]) expect(await brought(who)).toEqual([]);
});

it("keeps nobody whose play isn't a member's: a playtester, and whoever plays a free game", async () => {
  const tester = await someone({ isMember: false }),
    member = await someone(),
    free = [await someone({ isMember: false }), await someone()];
  for (const { userId } of [tester, member])
    await db.playtester.create({ data: { gameId, userId, state: "in", via: "link", decidedAt: new Date() } });
  await having({ releasedAt: new Date(Date.now() + 60_000) }, async () => {
    await opens(tester, from(clip));
    await opens(member, from(clip));
  });
  await having({ freeToPlay: true }, async () => {
    for (const who of free) await opens(who, from(clip));
  });
  const basis = async (who: Viewer) => (await db.playSession.findFirstOrThrow({ where: { userId: who.userId } })).basis;
  expect(await Promise.all([tester, member, ...free].map(basis))).toEqual([
    "playtest",
    "playtest",
    "free_game",
    "free_game",
  ]);
  for (const who of [tester, member, ...free]) expect(await brought(who)).toEqual([]);
});

it("takes no post that is locked, taken down or reported as harm to a child, and takes one with any other report", async () => {
  const at = new Date(),
    [locked, down, harm, other] = [
      await shownClip(db, creator, gameId),
      await shownClip(db, creator, gameId),
      await shownClip(db, creator, gameId),
      await shownClip(db, creator, gameId),
    ];
  await db.creatorPost.update({ where: { id: locked }, data: { state: "locked", lockedAt: at } });
  await db.creatorPost.update({
    where: { id: down },
    data: { state: "taken_down", why: "other", downAt: at, downById: "staff" },
  });
  for (const [postId, reason] of [
    [harm, "child"],
    [other, "scam"],
  ] as const)
    await db.creatorReport.create({ data: { userId: await grownUp(db), postId, reason, madeAt: at, changedAt: at } });
  for (const [post, kept] of [
    [locked, false],
    [down, false],
    [harm, false],
    [other, true],
  ] as const) {
    const who = await someone();
    await opens(who, from(post));
    expect(await brought(who)).toEqual(kept ? [[gameId, post]] : []);
  }
});

it("takes no post that they can't see, that is of another game, or that there isn't, and opens the game", async () => {
  const elsewhere = await shownClip(db, creator, other.id),
    gone = await shownClip(db, creator, gameId),
    blocked = await someone();
  await db.creatorPost.update({ where: { id: gone }, data: { state: "deleted" } });
  await db.personLimit.create({
    data: { userId: creator, otherId: blocked.userId, kind: "block", madeAt: new Date() },
  });
  await opens(blocked, from(clip));
  expect(await brought(blocked)).toEqual([]);
  for (const query of [
    from(elsewhere),
    from(gone),
    from("c".repeat(24)),
    from("' OR 1=1 --"),
    from("%00"),
    from("/feed"),
    "?from=",
  ]) {
    const who = await someone();
    await opens(who, query);
    expect(await brought(who), query).toEqual([]);
  }
  // Its maker takes no posts just now, so nobody sees one.
  const who = await someone();
  await db.fanClipsOff.create({ data: { gameId, at: new Date() } });
  try {
    await opens(who, from(clip));
  } finally {
    await db.fanClipsOff.delete({ where: { gameId } });
  }
  expect(await brought(who)).toEqual([]);
});

it("sends whoever can't play yet on their way with the post, and keeps nothing until the game opens", async () => {
  const who = await someone({ isMember: false }),
    whole = encodeURIComponent(`/play/${game.slug}?from=${clip}`),
    later: Later = [];
  await inside(async () => {
    await expect(page(null, from(clip), later)).rejects.toMatchObject({
      status: 303,
      location: "/sign-in?next=" + whole,
    });
    await expect(page(who, from(clip), later)).rejects.toMatchObject({ status: 303, location: "/join?next=" + whole });
  });
  expect(later).toEqual([]);
  // They joined, and that is their first play.
  await opens({ ...who, isMember: true }, from(clip));
  expect(await brought(who)).toEqual([[gameId, clip]]);
});

/** What an age checker adds to the address it sends somebody back to, and what else can stand in one. */
const more = "&checked=1&verificationSessionId=abc&status=Approved&a=b\\c";

it("passes on the post and nothing else of an address, on every way to the game", async () => {
  const adult = await someone({ isMember: false, ageVerified: false }),
    member = await someone(),
    night = "/play/test-night?from=" + clip,
    orbit = `/play/${game.slug}?from=${clip}`;
  await inside(async () => {
    await expect(page(null, from(clip) + more, [])).rejects.toMatchObject({
      location: "/sign-in?next=" + encodeURIComponent(orbit),
    });
    await expect(page(adult, from(clip) + more, [])).rejects.toMatchObject({
      location: "/join?next=" + encodeURIComponent(orbit),
    });
    await expect(page(null, "?from=/feed" + more, [])).rejects.toMatchObject({
      location: "/sign-in?next=" + encodeURIComponent("/play/" + game.slug),
    });
    expect((await page(adult, from(clip) + more, [], { slug: "test-night" })).gate?.next).toBe(night + "&checked=1");
    expect(await goesOn(member, orbit + "&checked=1&status=Approved")).toEqual({
      name: game.name,
      slug: game.slug,
      href: orbit,
    });
    // No feed has a game for over 18.
    expect(await goesOn(member, night)).toEqual({ name: "Test Night", slug: "test-night", href: night });
  });
});

it("passes on no post while its gate is shut", async () => {
  const root = { auth: { production: true } };
  if (gate(root, "brings")) return;
  const adult = await someone({ isMember: false, ageVerified: false }),
    member = await someone(),
    production = true,
    plain = encodeURIComponent("/play/" + game.slug),
    later: Later = [];
  await inside(async () => {
    await expect(page(null, from(clip) + more, later, { production })).rejects.toMatchObject({
      location: "/sign-in?next=" + plain,
    });
    await expect(page(adult, from(clip) + more, later, { production })).rejects.toMatchObject({
      location: "/join?next=" + plain,
    });
    expect((await page(adult, from(clip) + more, later, { slug: "test-night", production })).gate?.next).toBe(
      "/play/test-night?checked=1",
    );
    expect(await goesOn(member, `/play/${game.slug}?from=${clip}`, production)).toEqual({
      name: game.name,
      slug: game.slug,
      href: "/play/" + game.slug,
    });
    expect(await goesOn(member, `/play/${game.slug}?from=${clip}&by=feed`, production)).toMatchObject({
      href: `/play/${game.slug}?by=feed`,
    });
    expect(await goesOn(member, "/play/test-night?from=" + clip, production)).toMatchObject({
      href: "/play/test-night",
    });
    // Nothing is even asked about who came.
    expect(await page(member, from(clip), later, { production })).toMatchObject({ play: { session: {} } });
  });
  // What is kept beside the play is only where they were, for the maker's Numbers.
  expect(later).toHaveLength(1);
  await inside(async () => {
    for (const keep of later) await keep();
  });
  expect(await brought(member)).toEqual([]);
});

it("opens the game before it keeps who came, and also when that can't be kept", async () => {
  const who = await someone(),
    later: Later = [];
  await inside(async () => {
    expect(await page(who, from(clip), later)).toMatchObject({ play: { session: {} } });
    expect(await brought(who)).toEqual([]);
    // Who came, and where they were.
    expect(later).toHaveLength(2);
  });
  const unlucky = await someone();
  let tried = 0;
  const failing = new Proxy(db, {
    get(_, name) {
      const value: unknown = Reflect.get(db, name);
      if (name === "$executeRaw")
        return (query: unknown, ...rest: unknown[]) => {
          if (!Array.isArray(query) || !query.join("").includes('"PlayerBrought"'))
            return (value as (...all: unknown[]) => unknown).call(db, query, ...rest);
          tried++;
          return Promise.reject(new Error("no answer"));
        };
      return typeof value === "function" ? value.bind(db) : value;
    },
  });
  await opens(unlucky, from(clip), {}, failing);
  expect([tried, await brought(unlucky)]).toEqual([1, []]);
});

it("keeps nobody in production before the days of its gates", async () => {
  const who = await someone(),
    root = { auth: { production: true } };
  await opens(who, from(clip), { production: true });
  expect(await brought(who)).toEqual(gate(root, "brings") && gate(root, "uploads") ? [[gameId, clip]] : []);
});

it("shows no stream while they are all off, while one of its creator's could harm a child or was wrong, or before its game is out", async () => {
  const twitch = await liveStream(db, creator, gameId),
    kick = await liveStream(db, creator, gameId, "kick"),
    all = [clip, twitch, kick].sort(),
    at = new Date();
  const seen = async () => {
    let ids: string[] = [];
    await inside(async () => {
      ids = [...(await seenPosts({ auth: { production: false } }, null, all)).keys()].sort();
    });
    return ids;
  };
  expect(await seen()).toEqual(all);

  const where = { name: "live_streams" },
    turn = (off: boolean) =>
      db.staffSwitch.upsert({ where, create: { ...where, off, why: "", byId: "owner", at }, update: { off } });
  await turn(true);
  try {
    expect(await seen()).toEqual([clip]);
  } finally {
    await turn(false);
  }
  expect(await seen()).toEqual(all);

  const report = await db.creatorReport.create({
    data: { userId: await grownUp(db), postId: kick, reason: "child", madeAt: at, changedAt: at },
  });
  expect(await seen()).toEqual([clip]);
  await db.creatorReport.update({ where: { id: report.id }, data: { closedAt: new Date(), closedAs: "left_up" } });
  expect(await seen()).toEqual(all);

  await having({ releasedAt: new Date(Date.now() + 86_400_000) }, async () => {
    expect(await seen()).toEqual([]);
  });

  await db.$transaction(async tx => {
    await tx.creatorPost.update({
      where: { id: kick },
      data: { state: "taken_down", why: "other", downAt: at, downById: "staff" },
    });
    await tx.liveStream.update({ where: { postId: kick }, data: { endedAt: at } });
    await tx.streamsStopped.create({ data: { postId: kick, at, userId: creator } });
  });
  expect(await seen()).toEqual([clip]);
});
