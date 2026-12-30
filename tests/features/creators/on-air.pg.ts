import { afterAll, beforeAll, expect, it as test } from "bun:test";
import { createHash, randomBytes } from "node:crypto";
import {
  LIVE_FOR_MS,
  onAir,
  onAirAtBeat,
  seenPosts,
  unlinkChannel,
  type Live,
  type Place,
} from "../../../src/features/creators/creators.ts";
import { createBeatReporter } from "../../../src/features/play/attention.ts";
import { takeBeat } from "../../../src/features/play/play.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST } from "../../../src/routes/api/creators/on-air/+server.ts";
import { POST as beatPage } from "../../../src/routes/api/play/beat/+server.ts";
import { creatorWorld } from "../../support/fan-clips.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const root = { auth: { production: false, baseURL: "https://ruken.test" } };
let database: TestDatabase, db: TestDatabase["prisma"];
const it = (name: string, body: () => Promise<void>) =>
  test(
    name,
    async () => {
      await databasePerRequest(
        () => db,
        () => {},
      )({
        event: {} as never,
        resolve: async () => {
          await body();
          return new Response();
        },
      });
    },
    60_000,
  );
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db);
  await db.game.create({ data: { id: "two", makerUserId: "maker", publicId: "othergame2", name: "Two", slug: "two" } });
  await db.gamePull.create({
    data: {
      id: "other",
      gameId: "two",
      commitSha: "b".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(),
    },
  });
  await db.game.update({
    where: { id: "two" },
    data: {
      livePullId: "other",
      state: "live",
      ageRating: "age_3",
      oneLine: "Two.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/two",
    },
  });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

type Reply = Live | "down" | "not-live" | "gone";
async function player(started = "2027-06-01T12:00:00Z") {
  const clock = new TestClock(started),
    now = () => new Date(clock.epochMs());
  const userId: string = crypto.randomUUID();
  await db.user.create({
    data: { id: userId, name: "Test", email: userId + "@example.test", adultOn: new Date("2000-01-01") },
  });
  const link = (place: Place) =>
    db.creatorChannel.create({ data: { userId, place, placeUserId: userId, linkedAt: now(), name: "test" } });
  const channel = await link("twitch");
  async function start(gameId = "game") {
    const passId = randomBytes(16).toString("base64url"),
      session = crypto.randomUUID(),
      token: string = crypto.randomUUID();
    const shared = { userId, gameId, pullId: gameId === "game" ? "pull" : "other" };
    await db.playPass.create({
      data: { id: passId, ...shared, madeAt: now(), expiresAt: new Date(+now() + 3600_000) },
    });
    await db.playSession.create({
      data: {
        id: session,
        ...shared,
        startedAt: now(),
        passId,
        basis: "member",
        tokenHash: createHash("sha256").update(token).digest("hex"),
      },
    });
    return { session, token };
  }
  const play = await start(),
    calls: Place[] = [];
  const live: Live = { startedAt: now(), name: "renamed", title: "Two", watching: 8, grownUps: "no" };
  const beat = (ms = 30_000, attentive = true, who = play) => {
    clock.advance(ms);
    return db.playBeat.create({ data: { sessionId: who.session, receivedAt: now(), attentive } });
  };
  const ask = (answer: Reply = live, who = play) =>
    onAir(root, userId, who, clock, place => ({
      async live(ids) {
        calls.push(place);
        return new Map(ids.map(id => [id, answer]));
      },
    }));
  const current = () =>
    db.liveStream.findFirst({ where: { channelId: channel.id, endedAt: null }, include: { post: true } });
  const row = () => db.creatorChannel.findUniqueOrThrow({ where: { id: channel.id } });
  const state = async (id: string) => (await seenPosts(root, null, [id], clock)).get(id)?.state;
  return { userId, clock, now, play, beat, start, link, live, calls, ask, current, row, state };
}

it("the play page follows only the first answered beat and then every two minutes", async () => {
  const p = await player(),
    sent: number[] = [],
    start = p.clock.epochMs();
  const report = createBeatReporter(0, async attentive => {
    const result = await takeBeat(
      { sessionId: p.play.session, token: p.play.token, attentive },
      onAirAtBeat(p.userId),
      p.clock,
    );
    if (result === "follow") {
      expect(await db.playBeat.count({ where: { sessionId: p.play.session } })).toBeGreaterThan(0);
      sent.push(p.clock.epochMs() - start);
      expect(await p.ask()).toBe("live");
    }
    return result === "recorded" || result === "follow";
  });
  for (let at = 1000; at <= 300_000; at += 1000) {
    p.clock.advance(1000);
    await report(at, { tabShowing: true, frameFocused: true, frameOnScreen: true });
  }
  expect(sent).toEqual([30_000, 150_000, 270_000]);
  expect(p.calls).toHaveLength(3);
});

it("only the linked player gets a same-origin POST after the beat commits, nothing extra without a link or with the gate shut", async () => {
  const p = await player(new Date(Date.now() - 30_000).toISOString());
  const send = async (play: typeof p.play, production = false, userId = p.userId) => {
    const url = new URL("/api/play/beat", root.auth.baseURL);
    const locals = { viewer: { userId }, root: { auth: { ...root.auth, production } } };
    const init = {
      method: "POST",
      headers: { origin: url.origin, "content-type": "application/json" },
      body: JSON.stringify({ ...play, attentive: true }),
    };
    const response = await beatPage({ url, locals, request: new Request(url, init) } as never);
    expect(await response.text()).toBe("");
    return { response, locals, init, url };
  };
  const { response, locals, init, url } = await send(p.play);
  expect(response.status).toBe(307);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("location")).toBe("/api/creators/on-air");
  expect(await db.playBeat.count({ where: { sessionId: p.play.session } })).toBe(1);
  const next = new URL(response.headers.get("location")!, url);
  const followed = await POST({ url: next, locals, request: new Request(next, init) } as never);
  expect(followed.status).toBe(204);
  expect(followed.headers.get("cache-control")).toBe("private, no-store");
  const other = await p.start();
  const foreign = await beatPage({
    url,
    request: new Request(url, {
      ...init,
      headers: { origin: "https://else.test" },
      body: JSON.stringify({ ...other, attentive: true }),
    }),
    get locals() {
      throw new Error("A cross-origin beat read the viewer.");
    },
  } as never);
  expect(foreign.status).toBe(204);
  expect(await db.playBeat.count({ where: { sessionId: other.session } })).toBe(1);
  expect((await send(p.play)).response.status).toBe(429);
  expect((await send(await p.start(), true)).response.status).toBe(204);
  expect((await send(await p.start(), false, "viewer")).response.status).toBe(204);
  await unlinkChannel(p.userId, "twitch", p.clock);
  const plain = (await send(await p.start())).response;
  expect(plain.status).toBe(204);
  expect([...plain.headers]).toEqual([]);
});

it("needs their token, their session and a recent attentive beat, including when replayed", async () => {
  const p = await player();
  expect(await p.ask()).toBe("not-live");
  await p.beat(30_000, false);
  expect(await p.ask()).toBe("not-live");
  await p.beat();
  expect(await p.ask(p.live, { ...p.play, token: "forged" })).toBe("no");
  expect(await onAir(root, "viewer", p.play, p.clock)).toBe("no");
  p.clock.advance(46_000);
  expect(await p.ask()).toBe("not-live");
  expect(p.calls).toEqual([]);
  await p.beat();
  expect(await p.ask()).toBe("live");
  const open = (await p.current())!;
  await p.beat(120_000, false);
  expect(await p.ask()).toBe("not-live");
  expect((await p.current())?.seenAt).toEqual(open.seenAt);
  expect(p.calls).toEqual(["twitch"]);
});

it("guards the command before asking the place", async () => {
  const p = await player(),
    url = new URL("/api/creators/on-air", root.auth.baseURL);
  const send = (origin: string, production = false) =>
    POST({
      url,
      locals: { root: { auth: { ...root.auth, production } }, viewer: { userId: "viewer" } },
      request: new Request(url, { method: "POST", headers: { origin }, body: JSON.stringify(p.play) }),
    } as never);
  expect((await send("https://else.test")).status).toBe(403);
  expect((await send(url.origin, true)).status).toBe(404);
  expect((await send(url.origin)).status).toBe(403);
});

it("two tabs ask once, reuse that answer for a second game, refresh after a minute and split on a new broadcast", async () => {
  const p = await player(),
    two = await p.start("two");
  await p.beat();
  await Promise.all([p.ask(), p.ask()]);
  const first = (await p.current())!;
  expect(first.post.gameId).toBe("game");
  expect((await p.row()).name).toBe("renamed");
  await p.beat(59_999, true, two);
  expect(await p.ask("gone", two)).toBe("live");
  const next = (await p.current())!;
  expect(next).toMatchObject({ seenAt: first.seenAt, watching: 8, title: "Two", post: { gameId: "two" } });
  expect(await db.liveStream.findUnique({ where: { postId: first.postId } })).toMatchObject({
    title: null,
    watching: null,
    endedAt: p.now(),
  });
  expect(p.calls).toHaveLength(1);
  p.clock.advance(1);
  await p.ask({ ...p.live, watching: 42 }, two);
  expect(await p.current()).toMatchObject({ postId: next.postId, watching: 42, seenAt: p.now() });
  expect(p.calls).toHaveLength(2);
  await p.beat(60_000, true, two);
  await p.ask({ ...p.live, startedAt: p.now() }, two);
  expect((await p.current())!.postId).not.toBe(next.postId);
});

it("ends on no, yes to grown-ups, an unknown audience or gone, and clears gone when found", async () => {
  const p = await player();
  for (const [answer, expected] of [
    ["not-live", "not_live"],
    [{ ...p.live, grownUps: "yes" }, "grown_ups"],
    [{ ...p.live, grownUps: "unknown" }, "unsure"],
    ["gone", "gone"],
  ] as const) {
    await p.beat(60_000);
    expect(await p.ask()).toBe("live");
    await p.beat(60_000);
    expect(await p.ask(answer)).toBe("not-live");
    expect(await p.current()).toBeNull();
    expect((await p.row()).answer).toBe(expected);
  }
  const gone = p.now();
  for (const reply of ["gone", "down"] as const) {
    await p.beat(60_000);
    await p.ask(reply);
    expect((await p.row()).goneAt).toEqual(gone);
  }
  await p.beat(60_000);
  await p.ask("not-live");
  expect((await p.row()).goneAt).toBeNull();
});

it("down leaves the last sighting alone, and it fades in five minutes", async () => {
  const p = await player();
  await p.beat();
  await p.ask();
  const first = (await p.current())!;
  await p.beat(120_000);
  await p.ask("down");
  expect(await p.current()).toEqual(first);
  expect((await p.row()).answer).toBe("down");
  expect(await p.state(first.postId)).toBe("live");
  p.clock.advance(LIVE_FOR_MS - 120_000 + 1);
  expect(await p.state(first.postId)).toBe("ended");
});

it("a report on one place holds both, and an open stop does too", async () => {
  const p = await player();
  await p.beat();
  await p.ask();
  const { postId } = (await p.current())!;
  await p.link("kick");
  const report = await db.creatorReport.create({
    data: { postId, userId: "viewer", reason: "child", madeAt: p.now(), changedAt: p.now() },
  });
  await p.beat(120_000);
  expect(await p.ask()).toBe("not-live");
  expect(await p.state(postId)).toBeUndefined();
  expect(p.calls).toEqual(["twitch"]);
  await db.creatorReport.update({ where: { id: report.id }, data: { closedAt: p.now(), closedAs: "left_up" } });
  expect(await p.ask()).toBe("live");
  expect(p.calls).toHaveLength(3);
  const at = p.now();
  await db.$transaction(async tx => {
    await tx.creatorPost.update({ where: { id: postId }, data: { state: "locked", lockedAt: at } });
    await tx.liveStream.update({ where: { postId }, data: { endedAt: at } });
    await tx.streamsStopped.create({ data: { postId, userId: p.userId, at } });
  });
  await p.beat(120_000);
  expect(await p.ask()).toBe("not-live");
  expect(p.calls).toHaveLength(3);
});

it("the maker and staff can each stop streams", async () => {
  const p = await player();
  await p.beat();
  await db.fanClipsOff.create({ data: { gameId: "game", at: p.now() } });
  try {
    expect(await p.ask()).toBe("not-live");
  } finally {
    await db.fanClipsOff.delete({ where: { gameId: "game" } });
  }
  await p.ask();
  const { postId } = (await p.current())!;
  await db.staffSwitch.create({
    data: { name: "live_streams", off: true, at: p.now(), byId: "maker", why: "Testing" },
  });
  try {
    await p.beat(120_000);
    expect(await p.ask()).toBe("not-live");
    expect(await p.state(postId)).toBeUndefined();
    expect(p.calls).toHaveLength(1);
  } finally {
    await db.staffSwitch.delete({ where: { name: "live_streams" } });
  }
});

it("counts new posts by person and place across games, ending the old one even at the limit", async () => {
  const p = await player(),
    other = await p.start("two");
  for (let n = 0; n <= 20; n++) {
    const play = n % 2 ? other : p.play;
    await p.beat(30_000, true, play);
    expect(await p.ask(p.live, play)).toBe(n < 20 ? "live" : "not-live");
  }
  expect(await p.current()).toBeNull();
  expect(await db.creatorPost.count({ where: { creatorUserId: p.userId } })).toBe(20);
  await p.link("kick");
  expect(await p.ask()).toBe("live");
});

it("an unlink while the place answers wins, and a late answer cannot restore the channel", async () => {
  const p = await player();
  await p.beat();
  await p.ask();
  await p.beat(120_000);
  const result = await onAir(root, p.userId, p.play, p.clock, () => ({
    async live(ids) {
      expect(await unlinkChannel(p.userId, "twitch", p.clock)).toBe(true);
      return new Map(ids.map(id => [id, p.live]));
    },
  }));
  expect(result).toBe("not-live");
  expect(await p.current()).toBeNull();
  expect((await p.row()).unlinkedAt).toEqual(p.now());
});
