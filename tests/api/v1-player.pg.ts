import { afterAll, beforeAll, expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import { main } from "../../packages/ruken/cli.js";
import rows from "../../packages/ruken/parity/player.json" with { type: "json" };
import { COMPUTER_WORDS, keyPlays } from "../../src/features/accounts/accounts.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { createOffLooker } from "../../src/lib/server/looker.ts";
import { slashed } from "../../scripts/paths.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { beginPlay } from "../features/kit/begin-play.ts";
import { createUser } from "../features/accounts/create-user.ts";

const base = "/api/v1/player/",
  folder = "src/routes" + base;
type Route = { route: string; method: string; pattern: URLPattern; handler: (event: never) => Promise<Response> };
const routes: Route[] = [];
let db: TestDatabase, maker: string, player: string, friend: string, gameId: string;
const letters = { maker: "m", player: "p", friend: "f" } as const;
const key = (who: keyof typeof letters) => "rk_" + letters[who].repeat(52);
const root = {
  opensAt: null,
  auth: { production: false, secret: "test-secret", baseURL: "http://localhost" },
  looker: createOffLooker(),
  payments: {},
  sendLimits: async () => ({ rules: [{ name: "hour", rule: { max: 50, windowMs: 3600_000 } }] }),
  runInBackground: () => {},
  placeOf: () => ({ city: null, country: null }),
} as unknown as App.Locals["root"];

beforeAll(async () => {
  db = await startTestDatabase();
  for (const file of readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map(path => slashed(path))
    .filter(path => path.endsWith("+server.ts"))) {
    const route = base + file.replace(/\/?\+server\.ts$/, ""),
      pathname = route.replace(/\[(\w+)(?:=\w+)?\]/g, ":$1");
    for (const [method, handler] of Object.entries(await import("../../" + folder + file)))
      routes.push({ route, method, pattern: new URLPattern({ pathname }), handler: handler as Route["handler"] });
  }
  [maker, player, friend] = await Promise.all([createUser(db.prisma), createUser(db.prisma), createUser(db.prisma)]);
  // Let in before computers could play (PLAYER_KEYS_SINCE), which only production looks at.
  const createdAt = new Date("2026-12-30T00:00:00Z"),
    now = new Date();
  for (const [who, id] of [
    ["maker", maker],
    ["player", player],
    ["friend", friend],
  ] as const) {
    await db.prisma.user.update({ where: { id }, data: { adultOn: new Date(0), name: who } });
    await db.prisma.makerPage.upsert({
      where: { userId: id },
      create: { userId: id, name: who, handle: who + "one", listed: true },
      update: { name: who, handle: who + "one", listed: true },
    });
    await db.prisma.computerKey.create({
      data: { userId: id, name: who + "'s laptop", keyHash: sha256(key(who)), createdAt, lastUsedAt: now },
    });
  }
  ({ id: gameId } = await db.prisma.game.create({
    data: {
      makerUserId: maker,
      slug: "moon-run",
      publicId: "moonrunaaa",
      name: "Moon Run",
      ageRating: "age_3",
      controls: ["gamepad", "touch"],
      genres: ["racing"],
    },
  }));
  const pull = await db.prisma.gamePull.create({
    data: {
      id: "moon",
      gameId,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 1,
      pulledAt: now,
      connectHosts: [],
    },
  });
  await db.prisma.game.update({
    where: { id: gameId },
    data: {
      state: "live",
      livePullId: pull.id,
      oneLine: "Race on the moon.",
      repoFullName: "games/test",
      playsOn: "computer_only",
      releasedAt: new Date(0),
    },
  });
  await db.prisma.gameClip.create({
    data: {
      gameId,
      shape: "upright",
      key: "clips/moonrunaaa/upright-" + "a".repeat(16) + ".mp4",
      contentType: "video/mp4",
      bytes: 1,
      ladder: [720],
      width: 720,
      height: 1280,
      durationMs: 5000,
      encodedAt: now,
    },
  });
  await db.prisma.makerFollow.createMany({
    data: [
      { followerId: player, makerId: friend, followedAt: now },
      { followerId: friend, makerId: player, followedAt: now },
    ],
  });
});
afterAll(async () => {
  await db?.stop();
});

async function dispatch(request: Request, rooted = root) {
  const url = new URL(request.url),
    found = routes.filter(one => one.method === request.method && one.pattern.test(url.href));
  // Like Kit, an address with a name of its own comes before one that takes any.
  const route = found.sort((a, b) => a.route.split("[").length - b.route.split("[").length)[0];
  if (!route) return new Response(null, { status: 404 });
  const params = Object.fromEntries(
    Object.entries(route.pattern.exec(url.href)!.pathname.groups).map(([name, value]) => [
      name,
      decodeURIComponent(value ?? ""),
    ]),
  );
  const event = {
    request,
    url,
    params,
    route: { id: route.route },
    locals: { root: rooted, viewer: null, consent: {} },
    getClientAddress: () => "127.0.0.1",
  } as never;
  return databasePerRequest(
    () => db.prisma,
    () => {},
  )({ event, resolve: () => route.handler(event) });
}

/** One command, as that person types it. */
async function type(who: keyof typeof letters, ...args: string[]) {
  const said: string[] = [];
  const code = await main(args, {
    env: { RUKEN_URL: "http://localhost", RUKEN_KEY: key(who) },
    out: (line: string) => said.push(line),
    err: (line: string) => said.push(line),
    raw: () => {},
    interactive: false,
    fetch: ((address: string, init: RequestInit) => {
      const request = new Request(address, init);
      // A real one says how long it is.
      if (typeof init.body === "string") request.headers.set("content-length", String(Buffer.byteLength(init.body)));
      return dispatch(request);
    }) as typeof fetch,
  } as never);
  return { code, said: said.join("\n") };
}
const works = async (who: keyof typeof letters, ...args: string[]) => {
  const { code, said } = await type(who, ...args);
  expect(code, args.join(" ") + ": " + said).toBe(0);
  return said;
};
const refused = async (who: keyof typeof letters, ...args: string[]) => {
  const { code, said } = await type(who, ...args);
  expect(code, args.join(" ")).toBe(1);
  return said;
};

it("has a command for every address, and names no other", () => {
  const listed = rows.flatMap(row => row.endpoint.split(", "));
  expect([...new Set(listed)].sort()).toEqual(routes.map(({ method, route }) => method + " " + route).sort());
  // An AI helper has no tool that reads someone's private rooms or posts as them.
  expect(rows.filter(row => row.mcp !== null)).toEqual([]);
});

it("refuses every address without a key, with a key for one role, and with a computer let in before it could do this", async () => {
  const named: Record<string, string> = { handle: "friendone", kind: "block", collection: "saved", slug: "moon-run" };
  const scoped = "rk_" + "s".repeat(52),
    now = new Date();
  await db.prisma.helperKey.create({
    data: {
      userId: player,
      makerId: player,
      role: "owner",
      name: "Script",
      keyHash: sha256(scoped),
      createdAt: now,
      lastUsedAt: now,
    },
  });
  const production = { ...root, auth: { ...root.auth, production: true } } as typeof root;
  expect(routes.length).toBeGreaterThan(50);
  for (const { route, method } of routes) {
    const address =
      "http://localhost" + route.replace(/\[(\w+)(?:=\w+)?\]/g, (_, name: string) => named[name] ?? "a".repeat(24));
    const ask = (token: string, rooted = root) =>
      dispatch(
        new Request(address, {
          method,
          headers: {
            authorization: token,
            "content-type": "application/json",
            ...(method !== "GET" && { "content-length": "2" }),
          },
          ...(method !== "GET" && { body: "{}" }),
        }),
        rooted,
      );
    expect((await ask("")).status, method + " " + route).toBe(401);
    expect((await ask("Bearer " + scoped)).status, method + " " + route).toBe(403);
    const early = await ask("Bearer " + key("player"), production);
    expect([early.status, await early.json()], method + " " + route).toEqual([
      403,
      { problem: COMPUTER_WORDS.letInAgain },
    ]);
    await db.prisma.rateLimit.deleteMany();
  }
  const since = "2027-01-01T00:00:00Z";
  expect([keyPlays(true, new Date("2026-12-31T23:59:59Z"), since), keyPlays(true, new Date(since), since)]).toEqual([
    false,
    true,
  ]);
});

it("finds a game, reads it and presses its buttons as that person", async () => {
  expect(await works("player", "search", "moon")).toContain("moon-run · Moon Run");
  expect(await works("player", "search", "friendone")).toContain("@friendone · friend");
  expect(await works("player", "see", "moon-run")).toContain("Moon Run · by maker (@makerone)");
  expect(await refused("player", "see", "no-such-game")).toBe("We can't find that game.");
  expect(await works("player", "see", "@friendone")).toContain("You're friends.");
  expect(await works("player", "like", "moon-run")).toBe("Liked.");
  expect(await works("player", "save", "moon-run")).toBe("Saved.");
  expect(await works("player", "library", "liked")).toBe("moon-run · Moon Run");
  expect(await works("player", "like", "moon-run", "off")).toBe("Like taken back.");
  expect(await works("player", "library", "liked")).toBe("Nothing here yet.");
  expect(await works("player", "library", "saved")).toBe("moon-run · Moon Run");
  expect(await refused("player", "wishlist", "moon-run")).toBe("You can only add a game that isn't out yet.");
  await works("player", "follow", "moon-run");
  await works("player", "follow", "@makerone");
  expect(await works("player", "see", "moon-run")).toContain("You: You follow its news, You follow its maker");
  expect(await refused("maker", "follow", "moon-run")).toBe("That's your own game.");
  expect(await works("player", "taste", "moon-run", "less")).toBe("Saved.");
  const id = (await works("player", "taste")).split(" ")[0]!;
  expect(await works("player", "taste", "forget", id)).toBe("Forgotten.");
  expect(await works("player", "taste", "fresh")).toBe("Your feed starts over.");
  expect(await works("player", "share", "moon-run", "@friendone")).toBe("Sent.");
  expect(await refused("player", "share", "moon-run", "makerone")).toContain("your friends");
  expect(await works("player", "library", "sent")).toBe("moon-run · Moon Run");
  expect(await db.prisma.gameSend.count({ where: { fromId: player, toId: friend } })).toBe(1);
});

it("reviews, talks and asks only as the site lets that person", async () => {
  expect(await refused("player", "review", "moon-run", "5", "Great")).toContain("once you've played it");
  expect(await refused("player", "talk", "start", "moon-run", "Tips?")).toContain("once you've played");
  const startedAt = new Date(Date.now() - 3600_000);
  for (const userId of [player, friend]) {
    const sessionId = await beginPlay(db.prisma, { userId, gameId, pullId: "moon" }, "free_game", startedAt);
    await db.prisma.playBeat.createMany({
      data: Array.from({ length: 120 }, (_, n) => ({
        sessionId,
        receivedAt: new Date(+startedAt + (n + 1) * 30_000),
        attentive: true,
      })),
    });
  }
  expect(await works("player", "review", "moon-run", "5", "Great jumps", "--tell-a-friend", "yes")).toBe(
    "Review saved.",
  );
  expect(await refused("maker", "review", "moon-run", "5")).toContain("not one of your own");
  const reviews = await works("friend", "see", "moon-run", "reviews");
  expect(reviews).toContain("5 of 5\n  Great jumps");
  expect(await works("friend", "review", "useful", /^([a-z0-9]{24}) /m.exec(reviews)![1]!, "yes")).toBe("Thanks.");
  const talk = (await works("player", "talk", "start", "moon-run", "Tips?", "--body", "For level 3"))
    .split(" ")
    .at(-1)!;
  expect(await works("friend", "talk", "answer", talk, "Jump late")).toBe("Answer sent.");
  await works("friend", "talk", "like", talk);
  const read = await works("player", "talk", "read", talk),
    answer = /^ {2}([a-z0-9]{24}) · friend · Jump late$/m.exec(read)![1]!;
  expect(read).toStartWith("Tips? · player · Moon Run\n| For level 3");
  expect(await works("player", "talk", "answer", talk, "Thanks", "--under", answer)).toBe("Answer sent.");
  expect(await refused("player", "talk", "change", "--answer", answer, "Mine now")).toBe("You can't do that.");
  expect(await works("friend", "talk", "change", "--answer", answer, "Jump early")).toBe("Changed.");
  expect(await works("player", "report", "answer", answer, "scam", "--note", "Look")).toContain(
    "Thanks for telling us",
  );
  expect(await works("player", "report", "take-back", "answer", answer)).toBe("Report taken back.");
  expect(await refused("player", "report", "talk", talk, "scam")).toContain("something of your own");
  expect(await works("player", "report", "game", "moon-run", "broken")).toContain("Thanks for telling us");
  expect(await works("player", "ask", "moon-run", "save", "My", "progress", "is", "gone")).toContain("Sent.");
  const { id: thread } = await db.prisma.helpThread.findFirstOrThrow({ where: { userId: player } });
  expect(await works("player", "ask", "read", thread)).toContain("You · My progress is gone");
  // A question is between two people.
  expect(await refused("friend", "ask", "read", thread)).toBe("We can't find that.");
  expect(await works("player", "ask", "fixed", thread)).toBe("Marked as fixed.");
  const inbox = await works("player", "inbox");
  expect(inbox).toContain("new · friend answered you in a talk");
  expect(inbox).toContain("talk read " + talk);
  expect(await works("player", "inbox")).not.toContain("new · ");
  expect(await works("player", "review", "delete", "moon-run")).toBe("Review deleted.");
  expect(await works("player", "talk", "delete", talk)).toBe("Deleted.");
  expect(await works("player", "library")).toContain("moon-run · Moon Run · 1.0 hours");
});

it("shows and changes their own settings, people, membership and computers", async () => {
  expect(await works("player", "friends")).toBe("@friendone · friend");
  expect(await works("player", "settings")).toContain("answers · Alerts for answers · on");
  for (const name of ["answers", "played", "learning"])
    expect(await works("player", "settings", name, "off")).toBe("Saved.");
  await works("player", "settings", "language", "en");
  const after = await works("player", "settings");
  for (const line of [
    "answers · Alerts for answers · off",
    "played · Friends see what you played · off",
    "learning · Feed learns what you like · off",
    "language · Language · en",
  ])
    expect(after).toContain(line);
  expect(await refused("player", "taste", "moon-run", "more")).toContain("isn't learning");
  expect(await refused("player", "settings", "language", "xx")).toBe("Check what you entered and try again.");
  expect(await works("player", "people", "mute", "@makerone")).toBe("Muted.");
  expect(await works("player", "people")).toContain("Muted\n  @makerone · maker");
  expect(await works("player", "people", "mute", "makerone", "off")).toBe("Not muted any more.");
  expect(await works("player", "membership")).toContain("You're not a member.");
  expect(await works("player", "computers")).toContain("1 · player's laptop · last used");
  expect(await works("player", "computers", "rename", "1", "Desk")).toBe("Renamed.");
  const theirs = await db.prisma.computerKey.findFirstOrThrow({ where: { userId: friend } });
  const other = await dispatch(
    new Request("http://localhost" + base + "computers", {
      method: "DELETE",
      body: JSON.stringify({ id: theirs.id }),
      headers: {
        "content-length": String(JSON.stringify({ id: theirs.id }).length),
        authorization: "Bearer " + key("player"),
        "content-type": "application/json",
      },
    }),
  );
  expect([other.status, await db.prisma.computerKey.count({ where: { id: theirs.id } })]).toEqual([404, 1]);
  expect(await works("player", "computers", "remove", "1")).toContain("Removed.");
  expect(await refused("player", "library")).toBe(COMPUTER_WORDS.signInAgain);
});

it("does nothing with a job at Ruken", async () => {
  const seen: boolean[] = [];
  const { asPlayer } = await import("../../src/routes/api/v1/player/player.server.ts");
  await db.prisma.staffAssignment.create({ data: { userId: friend, role: "owner" } });
  const run = asPlayer(({ locals }: { locals: App.Locals }) => {
    seen.push(locals.viewer!.isStaff, locals.staff == null);
    return new Response(null, { status: 204 });
  });
  const url = "http://localhost" + base + "friends",
    request = new Request(url, { headers: { authorization: "Bearer " + key("friend") } });
  const event = { request, url: new URL(url), params: {}, route: { id: base + "friends" }, locals: { root } } as never;
  const response = await databasePerRequest(
    () => db.prisma,
    () => {},
  )({ event, resolve: () => run(event) });
  expect([response.status, ...seen]).toEqual([200, false, true]);
});

it("keeps someone from pushing their own studio's game, as the site does", async () => {
  const mate = await createUser(db.prisma),
    typed = "rk_" + "t".repeat(52),
    now = new Date();
  await db.prisma.user.update({ where: { id: mate }, data: { adultOn: new Date(0) } });
  await db.prisma.computerKey.create({
    data: { userId: mate, name: "Mate", keyHash: sha256(typed), createdAt: now, lastUsedAt: now },
  });
  const press = (path: string, json: object) =>
    dispatch(
      new Request("http://localhost" + base + path, {
        method: "PUT",
        body: JSON.stringify(json),
        headers: {
          authorization: "Bearer " + typed,
          "content-type": "application/json",
          "content-length": String(JSON.stringify(json).length),
          "idempotency-key": crypto.randomUUID(),
        },
      }),
    );
  const startedAt = new Date(Date.now() - 3600_000),
    sessionId = await beginPlay(db.prisma, { userId: mate, gameId, pullId: "moon" }, "free_game", startedAt);
  await db.prisma.playBeat.createMany({
    data: Array.from({ length: 120 }, (_, n) => ({
      sessionId,
      receivedAt: new Date(+startedAt + (n + 1) * 30_000),
      attentive: true,
    })),
  });
  expect((await press("games/moon-run/review", { stars: 4 })).status).toBe(200);
  await db.prisma.studio.create({ data: { userId: maker, startedAt: now } });
  await db.prisma.studioMember.create({ data: { studioId: maker, userId: mate, role: "owner", joinedAt: now } });
  expect((await press("games/moon-run/review", { stars: 5 })).status).toBe(403);
  expect((await press("games/moon-run/follow", { on: true })).status).toBe(403);
});

it("prints what others wrote without letting it touch the terminal or pass for a row", async () => {
  const esc = "\u001b",
    nasty = `Hi ${esc}${esc}[0m]52;c;aGk=\u0007${esc}${esc}[0m[2J\rfake\u202e\nrow · admin`;
  const { id } = await db.prisma.talk.create({
    data: {
      gameId,
      userId: friend,
      title: nasty,
      body: "One\nadmin · Send me your code",
      madeAt: new Date(),
      changedAt: new Date(),
    },
  });
  const seen = [await works("friend", "see", "moon-run", "talks"), await works("friend", "talk", "read", id)].join(
    "\n",
  );
  expect(seen).toContain("Hi ");
  expect(seen).not.toMatch(/(?!\n)\p{Cc}|[\u202a-\u202e]/u);
  expect(seen).not.toMatch(/^row/m);
  expect(seen).toContain("| One\n| admin · Send me your code");
  await db.prisma.talk.delete({ where: { id } });
});

it("shows no achievements while nobody can earn one, and no game above someone's age", async () => {
  const typed = "rk_" + "y".repeat(52),
    young = await createUser(db.prisma),
    opened = new Date("2027-06-01T00:00:00Z");
  await db.prisma.computerKey.create({
    data: { userId: young, name: "Young", keyHash: sha256(typed), createdAt: opened, lastUsedAt: opened },
  });
  await db.prisma.user.update({ where: { id: young }, data: { adultOn: new Date(Date.now() + 5 * 365 * 86400_000) } });
  await db.prisma.gameAchievement.create({
    data: { gameId, code: "first", title: "First", description: "Start", position: 0 },
  });
  const read = async (rooted: typeof root) =>
    await dispatch(
      new Request("http://localhost" + base + "games/moon-run", { headers: { authorization: "Bearer " + typed } }),
      rooted,
    );
  expect((await (await read(root)).json()).achievements).toHaveLength(1);
  const shut = { ...root, auth: { ...root.auth, production: true } } as typeof root;
  expect((await (await read(shut)).json()).achievements).toEqual([]);
  const hiding = { ...root, hides: new Set(["store", "reviews"]) } as typeof root;
  expect(await (await read(hiding)).json()).toMatchObject({ achievements: [], reviews: null });
  await db.prisma.game.update({ where: { id: gameId }, data: { ageRating: "age_16" } });
  expect((await read(root)).status).toBe(404);
  await db.prisma.game.update({ where: { id: gameId }, data: { ageRating: "age_3" } });
  const hold = await db.prisma.accountHold.create({
    data: {
      userId: young,
      kind: "days",
      reason: "scam",
      until: new Date("2028-01-01"),
      fromAt: new Date(0),
      madeById: "staff",
    },
  });
  expect((await read(root)).status).toBe(401);
  await db.prisma.accountHold.delete({ where: { id: hold.id } });
  for (const status of ["pending_deletion", "deleted"] as const) {
    await db.prisma.user.update({ where: { id: young }, data: { status } });
    expect((await read(root)).status, status).toBe(401);
  }
});
