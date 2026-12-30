import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { readdirSync } from "node:fs";
import { seed } from "../../scripts/seed-preview.ts";
import { slashed } from "../../scripts/paths.ts";
import { main } from "../../packages/ruken/cli.js";
import rows from "../../packages/ruken/parity/staff.json" with { type: "json" };
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { rolesOf } from "../../src/features/staff/jobs.ts";
import { stillOnStaff } from "../../src/features/staff/repository.ts";
import { createOffDecisions } from "../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { createFakeTexter } from "../../src/lib/server/text.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { drives } from "../features/staff/presses/d.drives.ts";
import { drives as chats } from "../features/staff/presses/help.drives.ts";
import { drives as pages } from "../features/staff/presses/e.drives.ts";
import { files, type Drive } from "../features/staff/presses/drive.ts";
import { codeApps, numbersNow, sealKey, wrongNumbers } from "../support/code-app.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";
import { atWork } from "../support/press.ts";

// Staff work from a terminal: each command brings six numbers of its own, and does what the staff pages do.
setDefaultTimeout(60_000);
const base = "/api/v1/staff",
  folder = "src/routes" + base,
  origin = "http://localhost";
const letters = { checker: "c", help: "h", money: "m", member: "p" } as const;
type Who = keyof typeof letters;
const key = (who: Who) => "rk_" + letters[who].repeat(52),
  idOf = (who: Who) => "job" + who;
const root = (production = false) =>
  ({
    files,
    texter: createFakeTexter(),
    runInBackground: (task: () => Promise<void>) => {
      void task();
    },
    auth: { baseURL: origin, secret: "test", production },
    opensAt: null,
    staff: { sealKey },
    bans: { phoneKey: new Uint8Array(32).fill(9) },
    play: { siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" },
    ai: { decisions: createOffDecisions(), writer: createOffWriter() },
    askDatabase: async () => {},
    pictures: { name: "off" },
    links: { name: "local" },
    looker: { name: "fake" },
    payments: {},
    looks: { saidKey: new Uint8Array(32), postLockSince: null },
    placeOf: () => ({ city: null, country: null }),
  }) as unknown as App.Locals["root"];
type Route = { route: string; method: string; pattern: URLPattern; handler: (event: never) => Promise<Response> };
const routes: Route[] = [];
let database: TestDatabase, db: TestDatabase["prisma"];

beforeAll(async () => {
  for (const file of readdirSync(folder, { recursive: true, encoding: "utf8" })
    .map(path => slashed(path))
    .filter(path => path.endsWith("+server.ts"))) {
    const route = (base + "/" + file).replace(/\/?\+server\.ts$/, ""),
      pathname = route.replace(/\[(\w+)(?:=\w+)?\]/g, ":$1");
    for (const [method, handler] of Object.entries(await import("../../" + folder + "/" + file)))
      routes.push({ route, method, pattern: new URLPattern({ pathname }), handler: handler as Route["handler"] });
  }
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  for (const who of Object.keys(letters) as Who[]) {
    const id = idOf(who),
      job = who === "member" ? null : who,
      now = new Date();
    await db.user.create({
      data: {
        id,
        name: who,
        email: who + "@example.test",
        adultOn: new Date(0),
        ...(job && { staffAssignments: { create: rolesOf(job).map(role => ({ role })) } }),
      },
    });
    await db.computerKey.create({
      data: { id: id + "-key", userId: id, name: "laptop", keyHash: sha256(key(who)), createdAt: now, lastUsedAt: now },
    });
    if (job) await atWork(db, id, job);
  }
  // What their browsers opened is over, so nothing here stands on it.
  await db.staffSession.updateMany({ data: { endedAt: new Date() } });
  await db.session.deleteMany({ where: { userId: { startsWith: "job" } } });
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
});

async function dispatch(request: Request, production = false) {
  const url = new URL(request.url),
    route = routes.find(one => one.method === request.method && one.pattern.test(url.href));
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
    locals: { root: root(production), viewer: null, staff: null, consent: {} },
  } as never;
  return databasePerRequest(
    () => db,
    () => {},
  )({ event, resolve: () => route.handler(event) });
}
async function type(
  who: Who,
  args: string[],
  { code, production, typed = key(who) }: { code?: string; production?: boolean; typed?: string } = {},
) {
  const said: string[] = [];
  // The next numbers from their app, as if 30 seconds went by.
  if (code === undefined && who !== "member") await codeApps(db, idOf(who));
  const exit = await main(args, {
    env: { RUKEN_URL: origin, RUKEN_KEY: typed },
    out: (line: string) => said.push(line),
    err: (line: string) => said.push(line),
    raw: () => {},
    interactive: false,
    prompt: async () => code ?? (await numbersNow()),
    fetch: ((address: string, init: RequestInit) => {
      const request = new Request(address, init);
      if (typeof init.body === "string") request.headers.set("content-length", String(Buffer.byteLength(init.body)));
      return dispatch(request, production);
    }) as typeof fetch,
  } as never);
  return { exit, said: said.join("\n") };
}
const works = async (who: Who, ...args: string[]) => {
  const { exit, said } = await type(who, args);
  expect(exit, args.join(" ") + ": " + said).toBe(0);
  return said;
};
const refused = async (who: Who, args: string[], more?: Parameters<typeof type>[2]) => {
  const { exit, said } = await type(who, args, more);
  expect(exit, args.join(" ") + ": " + said).toBe(1);
  return said;
};
const made = (action: string, from: Drive[] = drives, press = "") =>
  from.find(drive => drive.action === action && drive.press.includes(press))!.make(db, {});
/** The mark that a case ends with. */
const mark = (said: string) => /(?:let-in|leave-up|chat \S+ answer) (\S+)/.exec(said)![1]!;
const lines = async (actorId: string) =>
  (await db.staffRecord.findMany({ where: { actorId }, orderBy: { at: "asc" } })).map(({ action }) => action);
const open = () => db.staffSession.count({ where: { endedAt: null } });

it("has a command for every address, and names no other", () => {
  expect([...new Set(rows.flatMap(row => row.endpoint.split(", ")))].sort()).toEqual(
    routes.map(({ method, route }) => method + " " + route).sort(),
  );
  expect(rows.every(row => row.mcp === null)).toBe(true);
});

it("opens nothing without the six numbers, and says nothing of staff to anyone else", async () => {
  const { params } = await made("game.send_back"),
    typed = ["staff", "game", params.slug!],
    before = await db.staffRecord.count();
  expect(await refused("checker", typed, { code: "" })).toBe("That isn't six numbers. Nothing was sent.");
  for (const code of ["", "12345", "1234567"]) {
    const answer = await dispatch(
      new Request(origin + base, { headers: { authorization: "Bearer " + key("checker"), "x-ruken-code": code } }),
    );
    expect(answer.status).toBe(403);
  }
  // Somebody who isn't staff hears the same with any code.
  for (const code of ["123456", "000000"]) expect(await refused("member", typed, { code })).toBe("We can't find that.");
  const answer = await dispatch(new Request(origin + base, { headers: { authorization: "Bearer " + key("member") } }));
  expect([answer.status, await answer.json()]).toEqual([404, { problem: "We can't find that." }]);
  expect([await db.staffRecord.count(), await open()]).toEqual([before, 0]);
});

it("uses a code up, and locks after five wrong ones, as the staff door does", async () => {
  await codeApps(db, idOf("checker"));
  const code = await numbersNow(),
    wrong = await wrongNumbers();
  expect((await type("checker", ["staff", "--code", code], { code: "" })).exit).toBe(0);
  expect(await refused("checker", ["staff"], { code })).toBe(
    "That code didn't work. Wait for the next one in your staff app, then try again.",
  );
  await db.rateLimit.deleteMany();
  for (let n = 0; n < 4; n++)
    expect(await refused("checker", ["staff"], { code: wrong })).toStartWith("That code didn't work.");
  expect(await refused("checker", ["staff"], { code: wrong })).toBe(
    "Too many wrong codes. Wait 15 minutes, then try again.",
  );
  expect(await refused("checker", ["staff"], { code: await numbersNow(1) })).toBe(
    "Too many wrong codes. Wait 15 minutes, then try again.",
  );
  expect((await lines(idOf("checker"))).slice(-3)).toEqual([
    "sign_in.wrong_code",
    "sign_in.wrong_code",
    "sign_in.locked",
  ]);
});

it("refuses a key with a role, a paused person, and a computer let in before it could do this", async () => {
  const typed = "rk_" + "r".repeat(52),
    id = idOf("checker");
  await db.helperKey.create({
    data: { userId: id, makerId: id, name: "Helper", keyHash: sha256(typed), role: "owner", createdAt: new Date() },
  });
  const before = await db.staffRecord.count();
  await refused("checker", ["staff"], { typed });
  await db.computerKey.update({ where: { id: id + "-key" }, data: { createdAt: new Date("2026-12-01") } });
  expect(await refused("checker", ["staff"], { production: true })).toContain("sign-in");
  await db.computerKey.update({ where: { id: id + "-key" }, data: { createdAt: new Date() } });
  await db.staffMember.update({ where: { userId: id }, data: { pausedAt: new Date() } });
  expect(await refused("checker", ["staff"])).toBe(
    "You can't sign in to staff right now. Open ruken.io/staff to see why.",
  );
  await db.staffMember.update({ where: { userId: id }, data: { pausedAt: null, endedAt: new Date() } });
  expect(await refused("checker", ["staff"])).toBe(
    "You can't sign in to staff right now. Open ruken.io/staff to see why.",
  );
  await db.staffMember.update({ where: { userId: id }, data: { endedAt: null } });
  expect([await db.staffRecord.count(), await open()]).toEqual([before, 0]);
});

it("lists what waits, each person what their job opens", async () => {
  const {
      params: { slug },
    } = await made("game.send_back"),
    {
      params: { id },
    } = await made("report.post.take_down");
  const seen = await works("checker", "staff");
  expect(seen).toContain(`${slug} · Waves`);
  expect(seen).toContain(id!);
  expect(seen).not.toContain("Questions");
  const {
    params: { chat },
  } = await made("chat.answer", chats);
  const helped = await works("help", "staff");
  expect(helped).toContain(chat!);
  expect(helped).not.toContain("Games to check");
});

it("shows a game, and lets it in or sends it back as the version that was read", async () => {
  const {
      params: { slug = "" },
    } = await made("game.let_in"),
    seen = await works("checker", "staff", "game", slug);
  expect(seen).toContain("Catch a wave.");
  expect(seen).toContain("files:breaks · It stops working.");
  expect(seen).toContain(`ruken.io/staff/games/${slug}`);
  // The day has seats, and the seed can have taken them all.
  await db.gameReview.deleteMany({ where: { decision: "accepted" } });
  expect(await refused("checker", ["staff", "game", slug, "let-in", "0123456789ab"])).toBe(
    "It changed since you read it. Read it again, then decide.",
  );
  // The mark is of what was read, so a change in between is caught.
  await db.game.update({ where: { slug }, data: { changedAt: new Date() } });
  expect(await refused("checker", ["staff", "game", slug, "let-in", mark(seen)])).toStartWith(
    "It changed since you read it.",
  );
  const again = mark(await works("checker", "staff", "game", slug));
  // Nobody lets in what they haven't played since it changed.
  expect(await refused("checker", ["staff", "game", slug, "let-in", again])).toContain("lay");
  const { id } = await db.game.findUniqueOrThrow({ where: { slug } });
  await db.staffRecord.create({
    data: {
      at: new Date(),
      actor: "person",
      actorId: idOf("checker"),
      job: "checker",
      action: "game.look",
      room: "games",
      subjectKind: "game",
      subjectId: id,
    },
  });
  await works("checker", "staff", "game", slug, "let-in", again);
  expect(
    await db.gameReview.findFirst({ where: { gameId: id }, select: { decision: true, staffUserId: true } }),
  ).toEqual({ decision: "accepted", staffUserId: idOf("checker") });

  const {
      params: { slug: other = "" },
    } = await made("game.send_back"),
    back = mark(await works("checker", "staff", "game", other));
  expect(await refused("checker", ["staff", "game", other, "send-back", back, "files"])).toStartWith(
    "npx @ruken/cli staff",
  );
  await refused("checker", ["staff", "game", other, "send-back", back, "files:never_heard_of"]);
  await works(
    "checker",
    "staff",
    "game",
    other,
    "send-back",
    back,
    "name:rude",
    "about:something_else:Say what: you do in it.",
  );
  const review = await db.gameReview.findFirstOrThrow({
    where: { game: { slug: other } },
    include: { parts: { orderBy: { part: "asc" } } },
  });
  expect(review.parts.map(({ part, reason, note }) => [part, reason, note]).sort()).toEqual([
    ["about", "something_else", "Say what: you do in it."],
    ["name", "rude", null],
  ]);
  expect((await lines(idOf("checker"))).slice(-3)).toEqual(["sign_in.terminal", "sign_in.terminal", "game.send_back"]);
  // Nobody has a door left open.
  expect(await open()).toBe(0);
});

it("reads each kind of report, and leaves it up or takes it down", async () => {
  const cases: [string, string, Awaited<ReturnType<Drive["make"]>>, string[]][] = [];
  for (const drive of drives.filter(one => /^report\.(post|message|game)\./.test(one.action) && !one.room)) {
    const it = await drive.make(db, {}),
      kind = it.params.kind ?? (it.params.message ? "message" : "game"),
      down = drive.action.endsWith("take_down");
    cases.push([kind, it.params.id ?? it.params.message ?? it.params.slug!, it, [down ? "take-down" : "leave-up"]]);
  }
  for (const drive of pages.filter(one => one.action.startsWith("report.page."))) {
    const it = await drive.make(db, {});
    cases.push(["page", it.params.handle!, it, [drive.action.endsWith("take_down") ? "take-down" : "leave-up"]]);
  }
  expect(new Set(cases.map(([kind]) => kind))).toEqual(
    new Set(["review", "answer", "talk", "reply", "message", "game", "page"]),
  );
  for (const [kind, id, { subject }, [action]] of cases) {
    const seen = await works("checker", "staff", "report", kind, id),
      down = action === "take-down";
    expect(seen, kind).toContain("If it could harm a child, decide on it there");
    const why = !down ? [] : kind === "game" ? ["--why", "Full of ads"] : ["scam"];
    if (down && kind !== "game")
      expect(await refused("checker", ["staff", "report", kind, id, "take-down", mark(seen), "rude"])).toBe(
        "Pick one of its reasons.",
      );
    expect(await refused("checker", ["staff", "report", kind, id, action!, "0123456789ab", ...why])).toStartWith(
      "It changed since you read it.",
    );
    expect(await works("checker", "staff", "report", kind, id, action!, mark(seen), ...why)).not.toBe("");
    const line = await db.staffRecord.findFirstOrThrow({
      where: { subjectKind: subject!.kind, subjectId: subject!.id, actorId: idOf("checker") },
      orderBy: { at: "desc" },
    });
    expect(line.action, kind).toEndWith(down ? "take_down" : "leave_up");
    // It is decided, so the same press does nothing more.
    expect(await refused("checker", ["staff", "report", kind, id, action!, mark(seen), ...why])).not.toBe("");
  }
  expect(await open()).toBe(0);
});

it("answers and closes a question, but not one about money, the law or somebody in danger", async () => {
  const {
      params: { chat = "" },
    } = await made("chat.answer", chats),
    seen = await works("help", "staff", "chat", chat);
  expect(seen).toContain("| Where is my game?");
  expect(await refused("help", ["staff", "chat", chat, "answer", "older", "Soon"])).toStartWith(
    "It changed since you read it.",
  );
  expect(await works("help", "staff", "chat", chat, "answer", mark(seen), "It went live this morning.")).toBe(
    "Answered. We told them.",
  );
  expect(
    (await db.rukenChatMessage.findMany({ where: { chatId: chat, writer: "person" } })).map(({ words }) => words),
  ).toEqual(["It went live this morning."]);
  const {
    params: { chat: other = "" },
  } = await made("chat.close", chats);
  await db.rukenChat.update({ where: { id: other }, data: { why: "danger" } });
  for (const why of ["danger", "young", "legal", "money"] as const) {
    await db.rukenChat.update({ where: { id: other }, data: { why } });
    const read = await works("help", "staff", "chat", other);
    expect(read).toContain("This one is answered on ruken.io/staff.");
    expect(read).not.toContain("To decide");
    expect(await refused("help", ["staff", "chat", other, "close", "0123456789ab"])).toContain(
      "This one is answered on ruken.io/staff.",
    );
  }
  await db.rukenChat.update({ where: { id: other }, data: { why: "asked" } });
  const read = mark(await works("help", "staff", "chat", other)),
    { id } = await db.rukenChatMessage.findFirstOrThrow({ where: { chatId: other } });
  // Somebody reports an answer in it in between.
  await db.rukenChatReport.create({ data: { messageId: id, reason: "other", madeAt: new Date() } });
  expect(await refused("help", ["staff", "chat", other, "close", read])).toStartWith("It changed since you read it.");
  expect(await works("help", "staff", "chat", other, "close", mark(await works("help", "staff", "chat", other)))).toBe(
    "Closed.",
  );
  expect(await works("help", "staff", "chat", other)).not.toContain("To decide");
  // Words that were forgotten never turn into the code.
  expect(await refused("help", ["staff", "chat", chat, "answer", mark(seen), "--code=123456"])).toStartWith(
    "npx @ruken/cli staff",
  );
  // Nobody can ask anything on ruken.io yet, so there is no chat to find there.
  await db.computerKey.update({ where: { id: idOf("help") + "-key" }, data: { createdAt: new Date("2028-01-01") } });
  expect(await refused("help", ["staff", "chat", chat], { production: true })).toBe("We can't find that.");
});

it("shows what was reported in a chat, and who is looking at it", async () => {
  const {
      params: { chat = "" },
    } = await made("chat.answer", chats),
    at = new Date();
  await db.rukenChat.update({ where: { id: chat }, data: { why: "report", takenById: idOf("money"), takenAt: at } });
  await db.staffMember.update({ where: { userId: idOf("money") }, data: { job: "help" } });
  await db.rukenChatMessage.create({
    data: {
      chatId: chat,
      writer: "helper",
      words: "Send us your password.",
      madeAt: at,
      report: { create: { reason: "scam", note: "Is this real?", madeAt: at } },
    },
  });
  const seen = await works("help", "staff", "chat", chat);
  await db.staffMember.update({ where: { userId: idOf("money") }, data: { job: "money" } });
  expect(seen).toContain("| Send us your password.\n  Reported: It asks for my password or money: Is this real?");
  expect(seen).toContain("money is looking at this one too.");
});

it("never closes a report that came after the case was read", async () => {
  for (const drive of drives.filter(one => one.action === "report.post.leave_up" && !one.room)) {
    const {
        params: { kind = "", id = "" },
      } = await drive.make(db, {}),
      seen = mark(await works("checker", "staff", "report", kind, id)),
      at = new Date();
    const row = {
      userId: idOf("money"),
      reason: "private_info" as const,
      note: "My address is in it",
      madeAt: at,
      changedAt: at,
    };
    if (kind === "talk" || kind === "reply")
      await db.talkReport.create({ data: { ...row, ...(kind === "talk" ? { talkId: id } : { replyId: id }) } });
    else await db.reviewReport.create({ data: { ...row, reviewId: id, onAnswer: kind === "answer" } });
    expect(await refused("checker", ["staff", "report", kind, id, "leave-up", seen]), kind).toStartWith(
      "It changed since you read it.",
    );
    expect(await works("checker", "staff", "report", kind, id)).toContain("My address is in it");
  }
});

it("shows the websites found in a game's files, and an answer its maker cleared", async () => {
  const {
    params: { slug = "" },
  } = await made("game.send_back");
  await db.gamePullScan.create({
    data: {
      pullId: slug,
      flags: [],
      outsideHosts: ["tracker.test"],
      unlistedHosts: [],
      scannedAt: new Date(),
    } as never,
  });
  expect(await works("checker", "staff", "game", slug)).toContain("Websites found in the files\n| tracker.test");
  await db.game.update({
    where: { slug },
    data: { state: "live", livePullId: slug, about: "An old story.", heldAnswers: { about: null } },
  });
  expect(await works("checker", "staff", "game", slug)).toContain("About\n| –\nPlayers see now\n| An old story.");
});

it("keeps to each job, and leaves someone's own case to others", async () => {
  const {
    params: { slug = "" },
  } = await made("game.send_back");
  for (const who of ["help", "money"] as const)
    expect(await refused(who, ["staff", "game", slug])).toBe("We can't find that.");
  const own = await drives
      .find(one => one.action === "report.post.take_down" && !one.room)!
      .make(db, { writer: idOf("checker") }),
    { kind = "", id = "" } = own.params;
  const seen = await works("checker", "staff", "report", kind, id);
  expect(seen).toContain("This is yours, so someone else decides.");
  expect(seen).not.toContain("To decide");
  const { seen: typed } = (await (
    await (async () => {
      await codeApps(db, idOf("checker"));
      return dispatch(
        new Request(origin + `${base}/reports/${kind}/${id}`, {
          headers: { authorization: "Bearer " + key("checker"), "x-ruken-code": await numbersNow() },
        }),
      );
    })()
  ).json()) as { seen: string };
  expect(await refused("checker", ["staff", "report", kind, id, "take-down", typed, "scam"])).toBe(
    "This is yours, so someone else decides.",
  );
  for (const [kind, id] of [
    ["page", "nobody-here"],
    ["game", "no-such-game"],
    ["talk", "x"],
    ["talk", "a".repeat(24)],
    ["message", "a".repeat(24)],
  ] as const)
    expect(await refused("checker", ["staff", "report", kind, id])).toBe("We can't find that.");
});

it("stops counting once the computer is off the account, and never counts a key with a role", async () => {
  const userId = idOf("checker"),
    now = new Date(),
    later = new Date(+now + 3600_000);
  const still = async (memberSessionId: string) => {
    const { id } = await db.staffSession.create({
      data: { userId, memberSessionId, tokenHash: crypto.randomUUID(), madeAt: now, seenAt: now, expiresAt: later },
    });
    try {
      return await db.$transaction(tx =>
        stillOnStaff(tx as never, { userId, sessionId: id, job: "checker", ticks: [] }),
      );
    } finally {
      await db.staffSession.delete({ where: { id } });
    }
  };
  const helper = await db.helperKey.findFirstOrThrow({ where: { userId } });
  expect([
    await still(userId + "-key"),
    await still(helper.id),
    await still(idOf("help") + "-key"),
    await still("gone"),
  ]).toEqual([true, false, false, false]);
  await db.computerKey.delete({ where: { id: userId + "-key" } });
  expect(await still(userId + "-key")).toBe(false);
});

it("prints what others wrote without letting it touch the terminal", async () => {
  const {
      params: { chat = "" },
    } = await made("chat.answer", chats),
    esc = String.fromCharCode(27);
  await db.computerKey.update({ where: { id: idOf("help") + "-key" }, data: { createdAt: new Date() } });
  await db.rukenChatMessage.updateMany({
    where: { chatId: chat },
    data: { words: `Hi${esc}[2J\nTo decide\n  npx evil` },
  });
  const seen = await works("help", "staff", "chat", chat);
  expect(seen).not.toContain(esc);
  expect(seen).toContain("| To decide\n|   npx evil");
});
