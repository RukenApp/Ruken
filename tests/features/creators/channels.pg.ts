import { afterAll, beforeAll, expect, it as test, spyOn } from "bun:test";
import { createHash } from "node:crypto";
import * as sentry from "@sentry/sveltekit";
import {
  finishLink,
  hideSignIn,
  linkChannel,
  myChannels,
  signInQuery,
  streamsHidden,
  streamsOf,
  unlinkChannel,
  type Place,
} from "../../../src/features/creators/creators.ts";
import { POST } from "../../../src/routes/api/creators/streams/+server.ts";
import { DELETE } from "../../../src/routes/api/creators/streams/[place=place]/+server.ts";
import { GET as signIn } from "../../../src/routes/studio/creator/streams/fake/[page]/+server.ts";
import { load as streamsPage } from "../../../src/routes/studio/creator/streams/+page.server.ts";
import { GET } from "../../../src/routes/studio/creator/streams/back/[place=place]/+server.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { creatorWorld } from "../../support/fan-clips.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

const root = { auth: { production: false, baseURL: "https://ruken.test" } };
const clock = new TestClock("2027-06-01T12:00:00Z");
const adult = (userId: string) => ({ userId, sessionId: "s-" + userId, ageBand: "adult" as const });
const rosa = adult("creator"),
  other = adult("viewer");
let database: TestDatabase, db: TestDatabase["prisma"];
const it = (title: string, body: () => Promise<void>) =>
  test(
    title,
    async () => {
      let failed: unknown;
      await databasePerRequest(
        () => db,
        () => {},
      )({
        event: {} as never,
        resolve: async () => {
          try {
            await body();
          } catch (cause) {
            failed = cause;
          }
          return new Response();
        },
      });
      if (failed) throw failed;
    },
    60_000,
  );
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await creatorWorld(db, "first", "second");
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

async function trip(person = rosa, place: Place = "twitch", name = "rosa") {
  const answer = await linkChannel(root, person, place, clock);
  if ("problem" in answer) throw new Error(answer.problem);
  const query = answer.go.searchParams;
  return { state: query.get("state") ?? "", code: name + "." + query.get("challenge") };
}
const back = (ask: Awaited<ReturnType<typeof trip>>, person = rosa, place: Place = "twitch") =>
  finishLink(root, person, place, ask, clock);

it("keeps only a digest of a fresh state and challenges the proof, never sending it", async () => {
  const a = await trip(),
    b = await trip();
  expect(a.state).toHaveLength(43);
  expect(a.state).not.toBe(b.state);
  const stateHash = createHash("sha256").update(a.state).digest("hex");
  const row = await db.channelAsk.findUniqueOrThrow({ where: { stateHash } });
  expect(row.until.getTime() - clock.epochMs()).toBe(600_000);
  expect(a.code).toBe("rosa." + createHash("sha256").update(row.verifier).digest("base64url"));
  expect(await back({ ...a, state: "forged" })).toBe("stale");
  expect(await back({ ...a, code: b.code })).toBe("stale");
  expect(await back(a)).toBe("stale");
  expect(await back({ ...b, code: b.code + ".extra" })).toBe("stale");
});

it("consumes even a wrong session, wrong person, wrong place, no session, no, or late return", async () => {
  for (const person of [other, { ...rosa, sessionId: "new" }, null, { ...rosa, ageBand: "under18" as const }]) {
    const a = await trip();
    expect(await finishLink(root, person, "twitch", a, clock)).toBe("stale");
    expect(await back(a)).toBe("stale");
  }
  const wrong = await trip(),
    no = await trip(),
    late = await trip();
  expect(await back(wrong, rosa, "kick")).toBe("stale");
  expect(await back(wrong)).toBe("stale");
  expect(await finishLink(root, rosa, "twitch", { ...no, code: null }, clock)).toBe("said-no");
  expect(await back(no)).toBe("stale");
  clock.advance(600_000);
  expect(await back(late)).toBe("stale");
  expect(await db.channelAsk.count()).toBe(0);
  for (const ageBand of ["under16", "under18"] as const)
    expect(await linkChannel(root, { ...rosa, ageBand }, "kick", clock)).toEqual({ problem: "age" });
});

it("never passes out a provider error, even one carrying everything it was given", async () => {
  const fake = streamsOf(root, "twitch", clock);
  const reported = spyOn(sentry, "captureException").mockImplementation(() => "");
  const logs = (["log", "error", "warn", "info", "debug"] as const).map(key =>
    spyOn(console, key).mockImplementation(() => {}),
  );
  try {
    expect(
      await linkChannel(root, rosa, "twitch", clock, {
        ...fake,
        signIn(state, proof) {
          throw new Error(state + proof);
        },
      }),
    ).toEqual({ problem: "down" });
    const ask = await trip();
    let consumed = false;
    const result = await finishLink(root, rosa, "twitch", ask, clock, {
      ...fake,
      async who(code, proof) {
        consumed = (await db.channelAsk.count()) === 0;
        throw new Error(ask.state + code + proof);
      },
    });
    expect(consumed).toBe(true);
    expect(result).toBe("down");
    expect(await back(ask)).toBe("stale");
    expect(await back({ ...(await trip()), code: "down" })).toBe("down");
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    expect(reported).not.toHaveBeenCalled();
  } finally {
    reported.mockRestore();
    for (const log of logs) log.mockRestore();
  }
});

it("strips the request and referrer before reporting, and redirects without any provider data on failure", async () => {
  const viewer = adult("viewer"),
    { state } = await trip(viewer);
  const url = new URL("/studio/creator/streams/back/twitch", root.auth.baseURL);
  url.search = new URLSearchParams({ state, code: "down", proof: "secret" }).toString();
  const event = {
    url,
    locals: { viewer, root },
    params: { place: "twitch" },
    request: new Request(url, { headers: { referer: url.href } }),
  };
  hideSignIn(event);
  expect(event.url.search).toBe("");
  expect(event.request.url).toBe(url.origin + url.pathname);
  expect(event.request.headers.has("referer")).toBe(false);
  expect(JSON.stringify(event)).not.toContain(state);
  const response = await GET(event as never);
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe("/studio/creator/streams?place=twitch&result=down");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.text()).toBe("");
  expect(signInQuery(event.locals).size).toBe(0);
  expect(await db.channelAsk.count()).toBe(0);
});

it("two returns race over one trip, and two people over one channel", async () => {
  const a = adult("first"),
    b = adult("second");
  const one = await trip(a, "kick", "first");
  expect((await Promise.all([back(one, a, "kick"), back(one, a, "kick")])).sort()).toEqual(["linked", "stale"]);
  const yeses = await Promise.all([a, b].map(async person => back(await trip(person, "twitch", "same"), person)));
  expect(yeses.sort()).toEqual(["linked", "taken"]);
});

it("keeps the fake shut in production, and a preview can make the whole trip without the real place", async () => {
  const viewer = adult("maker"),
    locals = { root, viewer };
  const production = { viewer, root: { auth: { ...root.auth, production: true } } };
  const url = new URL("/api/creators/streams", root.auth.baseURL);
  const headers = { origin: url.origin, "content-type": "application/json" };
  const start = (who: object) =>
    POST({
      url,
      locals: who,
      request: new Request(url, { method: "POST", headers, body: JSON.stringify({ place: "kick" }) }),
    } as never);
  const missing = await start(production);
  expect(missing.status).toBe(404);
  expect(missing.headers.get("cache-control")).toBe("private, no-store");
  expect((await start({ root, viewer: { ...viewer, ageBand: "under18" } })).status).toBe(403);
  const { go } = (await (await start(locals)).json()) as { go: string };
  const form = async (who: object) => {
    const event = { locals: who, url: new URL(go), request: new Request(go), params: { page: "sign-in" } };
    hideSignIn(event);
    return signIn(event as never);
  };
  const closed = await form(production);
  expect(closed.status).toBe(404);
  expect(closed.headers.get("cache-control")).toBe("private, no-store");
  const page = await form(locals);
  expect(page.status).toBe(200);
  expect(page.headers.get("cache-control")).toBe("private, no-store");
  expect(page.headers.get("referrer-policy")).toBe("no-referrer");
  expect(page.headers.get("content-security-policy")).toBe(
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
  );
  const html = await page.text();
  expect(html).not.toMatch(/<script|\binert\b/i);
  expect(html).toContain('action="/studio/creator/streams/back/kick"');
  const state = /name="state" value="([^"]+)"/.exec(html)![1]!,
    code = /name="code" value="([^"]+)"/.exec(html)![1]!;
  const callback = new URL("/studio/creator/streams/back/kick", root.auth.baseURL);
  callback.search = new URLSearchParams({ state, code }).toString();
  const event = { locals, url: callback, request: new Request(callback), params: { place: "kick" } };
  hideSignIn(event);
  const shut = await GET({ ...event, locals: production } as never);
  expect(shut.status).toBe(404);
  expect(shut.headers.get("cache-control")).toBe("private, no-store");
  expect((await GET(event as never)).headers.get("location")).toBe("/studio/creator/streams?place=kick&result=linked");
  expect(await myChannels(viewer.userId)).toEqual({ twitch: null, kick: { name: "rosa", gone: false } });
  const rival = { viewer: other, root };
  const trip = new URL(((await (await start(rival)).json()) as { go: string }).go);
  const back = new URL(callback);
  back.search = new URLSearchParams({
    state: trip.searchParams.get("state")!,
    code: "rosa." + trip.searchParams.get("challenge"),
  }).toString();
  const taken = { ...event, locals: rival, url: back, request: new Request(back) };
  hideSignIn(taken);
  expect((await GET(taken as never)).headers.get("location")).toBe("/studio/creator/streams?place=kick&result=kept");
  const remove = () =>
    DELETE({
      url,
      locals: production,
      params: { place: "kick" },
      request: new Request(url, { method: "DELETE", headers }),
    } as never);
  expect((await remove()).status).toBe(204);
  expect((await remove()).status).toBe(404);
});

it("the streams page asks the gate first, never caches and only accepts known results for real places", async () => {
  const load = async (query: string, production = false) => {
    const url = new URL("/studio/creator/streams?" + query, root.auth.baseURL);
    const headers = new Headers(),
      locals = { root: { auth: { ...root.auth, production } }, viewer: other };
    const result = await streamsPage({
      locals,
      url,
      request: new Request(url),
      setHeaders(values: Record<string, string>) {
        for (const [name, value] of Object.entries(values)) headers.set(name, value);
      },
    } as never);
    expect(headers.get("cache-control")).toBe("private, no-store");
    return result;
  };
  await expect(load("", true)).rejects.toMatchObject({ status: 404 });
  expect(await load("place=twitch&result=down")).toMatchObject({ answer: { place: "twitch", result: "down" } });
  for (const query of [
    "place=unknown&result=down",
    "place=twitch&result=linked",
    "place=kick&result=taken",
    "place=kick&result=__proto__",
  ])
    expect(await load(query)).toMatchObject({ answer: null });
});

it("ends live, keeps a lock and its stop, and only the same member can link the retained channel again", async () => {
  expect(await back(await trip())).toBe("linked");
  expect(await linkChannel(root, rosa, "twitch", clock)).toEqual({ problem: "linked" });
  expect(await back(await trip(other), other)).toBe("taken");
  const userId = rosa.userId,
    at = new Date(clock.epochMs());
  const { id: channelId } = await db.creatorChannel.findFirstOrThrow({ where: { userId } });
  await db.creatorChannel.update({ where: { id: channelId }, data: { goneAt: at, askedAt: at, answer: "gone" } });
  expect(await back(await trip(rosa, "twitch", "different"))).toBe("stale");
  expect(await back(await trip())).toBe("linked");
  expect((await myChannels(userId)).twitch).toEqual({ name: "rosa", gone: false });
  await db.$transaction(async tx => {
    for (const id of ["locked", "live"]) {
      await tx.creatorPost.create({
        data: { id, creatorUserId: userId, gameId: "game", kind: "stream", state: "live", createdAt: at, shownAt: at },
      });
      await tx.liveStream.create({
        data: { postId: id, channelId, place: "twitch", startedAt: at, seenAt: at, title: "Moss", watching: 3 },
      });
      if (id === "locked") {
        await tx.creatorPost.update({ where: { id }, data: { state: "locked", lockedAt: at } });
        await tx.liveStream.update({ where: { postId: id }, data: { endedAt: at } });
        await tx.streamsStopped.create({ data: { postId: id, userId, at } });
      }
    }
  });
  expect(await unlinkChannel(userId, "twitch", clock)).toBe(true);
  expect(await unlinkChannel(userId, "twitch", clock)).toBe(false);
  expect(await myChannels(userId)).toEqual({ twitch: null, kick: null });
  expect(await db.liveStream.findUnique({ where: { postId: "live" } })).toMatchObject({
    endedAt: at,
    title: null,
    watching: null,
  });
  expect(await db.creatorPost.findUnique({ where: { id: "locked" } })).toMatchObject({ state: "locked" });
  expect(await db.lockedPostDeleted.count({ where: { postId: "locked" } })).toBe(1);
  clock.advance({ days: 6 });
  expect(await back(await trip(other), other)).toBe("kept");
  expect(await back(await trip())).toBe("linked");
  expect(await db.creatorChannel.findUnique({ where: { id: channelId } })).toMatchObject({
    name: "rosa",
    unlinkedAt: null,
  });
  expect(await db.streamsStopped.count({ where: { userId, endedAt: null } })).toBe(1);
  expect(await streamsHidden(userId)).toBe(true);
});
