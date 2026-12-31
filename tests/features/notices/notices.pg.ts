import { afterAll, beforeAll, beforeEach, expect, it, mock, spyOn } from "bun:test";
import { sha256 } from "../../../src/features/accounts/computer-keys.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { noticesOpen } from "../../../src/features/notices/gate.ts";
import type { Hidden } from "../../../src/lib/hidden.ts";
import { claimNews, dueNews, noticesOf } from "../../../src/features/notices/repository.ts";
import { sendNews } from "../../../src/features/notices/service.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { MailError, type MailMessage } from "../../../src/lib/server/mail.ts";
import { PUT } from "../../../src/routes/api/notices/+server.ts";
import * as v1 from "../../../src/routes/api/v1/notices/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

mock.module("$app/env", () => ({ version: "test" }));
const { load: home } = await import("../../../src/routes/studio/+page.server.ts");
let database: TestDatabase,
  clock: TestClock,
  sent: MailMessage[],
  refuse: (() => Error) | null,
  made = 0;
const db = () => database.prisma;
const handle = databasePerRequest(db, () => {});
const inside = async (work: () => Promise<void>) => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
// 8:30 in the morning in Chicago, before the day's news goes.
const EARLY = "2026-12-10T14:30:00Z",
  HOUR = 3_600_000,
  origin = "https://ruken.io";
const ago = (minutes: number) => new Date(clock.epochMs() - minutes * 60_000);
const mailer = {
  send: (message: MailMessage) => {
    if (refuse) return Promise.reject(refuse());
    sent.push(message);
    return Promise.resolve(true);
  },
};
const root = (production = false) =>
  ({ mailer, auth: { production, baseURL: origin, secret: "test" }, play: { siteOrigin: origin } }) as never;
const run = () => sendNews(root(), clock);
/** What each email said, without its first and last part, for the people of one test. */
const told = (who: { email: string }) =>
  sent
    .filter(({ to }) => to === who.email)
    .map(({ text }) =>
      text
        .split("\n\n")
        .slice(1, -2)
        .map(part => part.split("\n")[0]),
    );

beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock(EARLY);
  sent = [];
  refuse = null;
  // What an earlier test left behind is news to nobody here.
  await db().user.updateMany({ data: { emailVerified: false } });
  await db().rateLimit.deleteMany();
});

async function person(more: object = {}) {
  const n = ++made;
  return db().user.create({
    data: {
      name: "Person " + n,
      email: `notices-${n}@example.com`,
      emailVerified: true,
      adultOn: new Date("2000-01-01"),
      ...more,
    },
  });
}
async function game(makerUserId: string, name: string) {
  const n = ++made,
    publicId =
      "notes" +
      String(n)
        .padStart(5, "0")
        .replace(/\d/g, digit => "abcdefghij"[Number(digit)]!);
  const { id } = await db().game.create({
    data: {
      publicId,
      slug: "note-" + n,
      makerUserId,
      name,
      oneLine: "A game.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  const pull = await db().gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: ago(9000),
    },
  });
  return db().game.update({ where: { id }, data: { state: "live", livePullId: pull.id } });
}
async function studio(ownerId: string, name: string, joinedAt = ago(9000)) {
  const { id } = await db().user.create({
    data: {
      name,
      email: `s-${++made}@studio.invalid`,
      adultOn: new Date("2000-01-01"),
      studio: { create: { startedAt: ago(9001) } },
    },
  });
  await db().studioMember.create({ data: { studioId: id, userId: ownerId, role: "owner", joinedAt } });
  return id;
}
const question = (gameId: string, userId: string, at: Date, more: object = {}) =>
  db().helpThread.create({
    data: {
      gameId,
      userId,
      topic: "save",
      state: "open",
      madeAt: at,
      lastAt: at,
      messages: { create: [{ userId, words: "Where is my save?", fromMaker: false, madeAt: at, ...more }] },
    },
  });
const review = (gameId: string, userId: string, at: Date, more: object = {}) =>
  db().playerReview.create({
    data: { gameId, userId, stars: 4, words: "Good frogs.", playedSeconds: 900, madeAt: at, changedAt: at, ...more },
  });
const talk = (gameId: string, userId: string, at: Date) =>
  db().talk.create({ data: { gameId, userId, title: "Secret level?", madeAt: at, changedAt: at } });
function press(
  user: { id: string } | null,
  body: object,
  { from = origin, ageBand = "adult", production = false, id = crypto.randomUUID() } = {},
) {
  const url = new URL("/api/notices", origin);
  const request = new Request(url, {
    method: "PUT",
    headers: { origin: from, "content-type": "application/json", "idempotency-key": id },
    body: JSON.stringify(body),
  });
  return PUT({
    request,
    url,
    locals: { viewer: user && { userId: user.id, ageBand }, root: { auth: { production } } },
  } as never);
}

it("starts as drawn, saves each switch, and says only what can happen to them", () =>
  inside(async () => {
    const who = await person(),
      on = {
        help: true,
        reports: true,
        checks: true,
        oks: true,
        playtesters: true,
        reviews: true,
        sales: true,
        team: true,
        talks: false,
      };
    expect(await noticesOf(who.id, { sells: false })).toEqual({
      on,
      offered: ["help", "reports", "checks", "playtesters", "reviews", "talks"],
      email: who.email.slice(0, 2) + "•••@example.com",
    });
    const id = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      const answer = await press(who, { kind: "talks", on: true }, { id });
      expect([answer.status, await answer.json(), answer.headers.get("cache-control")]).toEqual([
        200,
        { on: true },
        "private, no-store",
      ]);
    }
    expect((await press(who, { kind: "help", on: false })).status).toBe(200);
    await studio(who.id, "Pixel Fern");
    expect(await noticesOf(who.id, { sells: true })).toMatchObject({
      on: { ...on, talks: true, help: false },
      offered: Object.keys(on),
    });
    expect((await noticesOf((await person({ emailVerified: false })).id, { sells: true })).email).toBeNull();
    const statuses = [
      press(null, { kind: "help", on: true }),
      press(who, { kind: "help", on: true }, { from: "https://evil.test" }),
      press(who, { kind: "help", on: true }, { ageBand: "teen" }),
      press(who, { kind: "likes", on: true }),
    ];
    expect((await Promise.all(statuses)).map(({ status }) => status)).toEqual([401, 403, 403, 400]);
  }));

it("tells a maker once a day that players asked to playtest, never who, and only while an answer still helps", () =>
  inside(async () => {
    const maker = await person(),
      askers = [await person(), await person(), await person(), await person()],
      [soon, out] = [await game(maker.id, "Fern Hollow"), await game(maker.id, "Fern Field")],
      ask = (gameId: string, userId: string, more: object = {}) =>
        db().playtester.create({ data: { gameId, userId, state: "asked", via: "ask", askedAt: ago(30), ...more } });
    await db().game.update({ where: { id: soon.id }, data: { releasedAt: new Date("2027-06-01") } });
    await db().game.update({ where: { id: out.id }, data: { releasedAt: ago(600) } });
    await ask(soon.id, askers[0]!.id);
    await ask(soon.id, askers[1]!.id);
    // One was answered already, one is blocked, and one game came out.
    await ask(soon.id, askers[2]!.id, { state: "declined", decidedAt: ago(10) });
    await ask(soon.id, askers[3]!.id);
    await db().personLimit.create({
      data: { userId: maker.id, otherId: askers[3]!.id, kind: "block", madeAt: ago(5) },
    });
    await ask(out.id, askers[0]!.id);
    await run();
    expect(told(maker)).toEqual([]);
    clock.set("2026-12-10T15:00:00Z");
    const due = () => dueNews(null, clock, new Set<Hidden>(["early"]));
    expect((await due()).filter(({ userId }) => userId === maker.id)).toEqual([]);
    await run();
    expect(told(maker)).toEqual([["2 players asked to playtest Fern Hollow."]]);
    const mail = sent.find(({ to }) => to === maker.email)!;
    expect(mail.text).toContain(origin + "/make/" + soon.slug + "/playtesters");
    for (const { name } of askers) expect(mail.text).not.toContain(name);
    clock.set("2026-12-11T15:00:00Z");
    await run();
    expect(told(maker)).toHaveLength(1);
    expect((await noticesOf(maker.id, { sells: true, hides: new Set<Hidden>(["early"]) })).offered).not.toContain(
      "playtesters",
    );
  }));

it("tells a studio's Owner of nobody who is apart from the studio, whoever of the two said so", () =>
  inside(async () => {
    const maker = await person(),
      [kept, blocks, blocked] = [await person(), await person(), await person()],
      fern = await studio(maker.id, "Pixel Fern"),
      soon = await game(fern, "Fern Hollow");
    await db().game.update({ where: { id: soon.id }, data: { releasedAt: new Date("2027-06-01") } });
    for (const { id } of [kept, blocks, blocked])
      await db().playtester.create({
        data: { gameId: soon.id, userId: id, state: "asked", via: "ask", askedAt: ago(30) },
      });
    await db().personLimit.createMany({
      data: [
        { userId: blocks.id, otherId: fern, kind: "block", madeAt: ago(5) },
        { userId: fern, otherId: blocked.id, kind: "block", madeAt: ago(5) },
      ],
    });
    clock.set("2026-12-10T15:00:00Z");
    const mine = (await dueNews(null, clock)).filter(({ userId }) => userId === maker.id);
    expect(mine.flatMap(({ news }) => news.map(({ kind, n }) => [kind, n]))).toEqual([["playtesters", 1]]);
  }));

it("tells what can't wait within the hour, once, and the rest once a day from nine in Chicago", () =>
  inside(async () => {
    const maker = await person(),
      player = await person(),
      other = await person(),
      moss = await game(maker.id, "Moss Runner");
    await question(moss.id, player.id, ago(20));
    await question(moss.id, other.id, ago(10));
    await review(moss.id, player.id, ago(30));
    await db().listingCheck.create({
      data: {
        gameId: moss.id,
        kind: "extra",
        listingId: "x",
        code: "x",
        version: 1,
        decision: "accepted",
        byId: player.id,
        at: ago(5),
      },
    });
    // An extra's check is no news while the store is off.
    const kindsWith = async (hides?: ReadonlySet<Hidden>) =>
      (await dueNews(null, clock, hides)).flatMap(({ news }) => news.map(({ kind }) => kind));
    expect(await kindsWith()).toContain("checks");
    expect(await kindsWith(new Set(["store"]))).not.toContain("checks");
    expect(await run()).toBe(1);
    expect(told(maker)).toEqual([
      ["2 players need help with Moss Runner.", "There's news from Ruken about Moss Runner."],
    ]);
    // No player's words or name are in it.
    expect(sent[0]!.text).not.toMatch(/save|frogs|Person/);
    expect(await run()).toBe(0);
    clock.advance(HOUR);
    expect(await run()).toBe(1);
    expect(told(maker)[1]).toEqual(["Moss Runner has 1 new review."]);
    clock.advance(HOUR);
    await review(moss.id, other.id, ago(5));
    expect(await run()).toBe(0);
    clock.advance(22 * HOUR);
    expect(await run()).toBe(0);
    clock.advance(HOUR);
    expect(await run()).toBe(1);
    expect(told(maker)[2]).toEqual(["Moss Runner has 1 new review."]);
  }));

it("tells the day's news once when the job runs at nine on the dot", () =>
  inside(async () => {
    const maker = await person(),
      player = await person(),
      moss = await game(maker.id, "Moss Runner");
    clock.advance(HOUR / 2);
    await review(moss.id, player.id, ago(5));
    expect(await run()).toBe(1);
    await review(moss.id, (await person()).id, new Date(clock.epochMs() + 60_000));
    clock.advance(HOUR);
    expect(await run()).toBe(0);
    clock.advance(23 * HOUR);
    expect(await run()).toBe(1);
  }));

it("tells nothing they turned off, that is hidden or answered, or from someone they blocked or who left", () =>
  inside(async () => {
    clock.advance(3 * HOUR);
    const maker = await person(),
      player = await person(),
      blocked = await person(),
      gone = await person({ status: "pending_deletion" }),
      moss = await game(maker.id, "Moss Runner");
    await db().makerNotices.create({ data: { userId: maker.id, checks: false, changedAt: ago(9000) } });
    await db().personLimit.create({
      data: { userId: maker.id, otherId: blocked.id, kind: "block", madeAt: ago(9000) },
    });
    await db().listingCheck.create({
      data: {
        gameId: moss.id,
        kind: "extra",
        listingId: "y",
        code: "x",
        version: 1,
        decision: "accepted",
        byId: player.id,
        at: ago(5),
      },
    });
    await talk(moss.id, player.id, ago(5));
    await review(moss.id, blocked.id, ago(5));
    await review(moss.id, gone.id, ago(5));
    await review(moss.id, player.id, ago(5), { hiddenAt: ago(4), hiddenReason: "other" });
    const { id } = await question(moss.id, player.id, ago(30));
    await db().helpMessage.create({
      data: { threadId: id, userId: maker.id, fromMaker: true, words: "Here.", madeAt: ago(5) },
    });
    expect(await run()).toBe(0);
    await db().makerNotices.update({ where: { userId: maker.id }, data: { talks: true } });
    expect(await run()).toBe(1);
    expect(told(maker)).toEqual([["Moss Runner has 1 new talk."]]);
  }));

it("tells a studio's Owners, from when they became one, and nobody else on its team", () =>
  inside(async () => {
    clock.advance(3 * HOUR);
    const mia = await person(),
      late = await person(),
      jo = await person(),
      player = await person(),
      fern = await studio(mia.id, "Pixel Fern"),
      moss = await game(fern, "Moss Runner");
    await db().studioMember.create({
      data: { studioId: fern, userId: jo.id, role: "numbers", edits: true, joinedAt: ago(60) },
    });
    await review(moss.id, player.id, ago(30));
    await db().studioMember.create({ data: { studioId: fern, userId: late.id, role: "owner", joinedAt: ago(20) } });
    await db().ownerAsk.create({ data: { gameId: moss.id, byId: jo.id, at: ago(10) } });
    await db().moderationNotice.create({ data: { userId: fern, kind: "strike", at: ago(5) } });
    await db().moderationNotice.create({
      data: { userId: fern, kind: "message_report_left_up", studio: true, at: ago(5) },
    });
    await db().moderationNotice.create({ data: { userId: fern, kind: "appeal_kept", studio: true, at: ago(5) } });
    // This is about them, and not about a studio, so it stays in their own inbox.
    await db().moderationNotice.create({ data: { userId: mia.id, kind: "strike", at: ago(5) } });
    expect(await run()).toBe(2);
    const both = [
      "There's an answer from Ruken about a report.",
      "There's news from Ruken about Pixel Fern.",
      "Someone changed Moss Runner, and it needs your yes.",
    ];
    expect(told(mia)).toEqual([[...both, "Moss Runner has 1 new review.", "2 people joined Pixel Fern."]]);
    expect(told(late)).toEqual([both]);
    expect(told(jo)).toEqual([]);
  }));

it("tells a decision when it goes out, not when it was made", () =>
  inside(async () => {
    const maker = await person(),
      staff = await person(),
      moss = await game(maker.id, "Moss Runner"),
      pullId = moss.livePullId!;
    const held = await db().gameReview.create({
      data: {
        gameId: moss.id,
        pullId,
        staffUserId: staff.id,
        decision: "accepted",
        decidedAt: ago(30),
        goesOutOn: new Date("2026-12-11"),
      },
    });
    expect(await run()).toBe(0);
    await db().decisionOutcome.create({ data: { reviewId: held.id, result: "applied", createdAt: ago(5) } });
    expect(await run()).toBe(1);
    expect(told(maker)).toEqual([["There's news from Ruken about Moss Runner."]]);
  }));

it("emails nobody under 18, with no proved address, who is leaving or on a break, and nothing while production is shut", () =>
  inside(async () => {
    const player = await person();
    for (const more of [
      { adultOn: new Date("2027-01-01") },
      { adultOn: null },
      { emailVerified: false },
      { status: "pending_deletion" },
    ])
      await question((await game((await person(more)).id, "Moss Runner")).id, player.id, ago(5));
    const paused = await person();
    await db().accountHold.create({
      data: {
        userId: paused.id,
        kind: "for_good",
        reason: "copied",
        fromAt: ago(100),
        until: null,
        madeById: player.id,
      },
    });
    await question((await game(paused.id, "Moss Runner")).id, player.id, ago(5));
    expect(await run()).toBe(0);
    const maker = await person(),
      moss = await game(maker.id, "Moss Runner");
    await question(moss.id, player.id, ago(5));
    // Nothing about a game that was thrown away, which has no page.
    const gone = await game(maker.id, "Gone");
    await review(gone.id, player.id, ago(5));
    await question(gone.id, player.id, ago(5));
    await db().game.update({ where: { id: gone.id }, data: { state: "thrown_away", livePullId: null } });
    expect((await dueNews(null, clock)).flatMap(({ news }) => news.map(({ name }) => name))).toEqual(["Moss Runner"]);
    expect(await sendNews(root(true), clock, null)).toBe(0);
    // What happened before the day it opens is never told.
    expect(await sendNews(root(true), clock, "2026-12-11")).toBe(0);
    expect(await sendNews(root(true), clock, "2026-12-10")).toBe(1);
  }));

it("sends again only what surely didn't go, and stops when the mail service has a problem", () =>
  inside(async () => {
    const quiet = spyOn(console, "error").mockImplementation(() => {});
    try {
      const maker = await person(),
        player = await person(),
        moss = await game(maker.id, "Moss Runner");
      await question(moss.id, player.id, ago(5));
      refuse = () => new MailError("Resend answered 429", "RESEND", 429);
      expect(await run()).toBe(0);
      refuse = null;
      expect(await run()).toBe(1);
      await question(moss.id, (await person()).id, new Date(clock.epochMs() + 60_000));
      clock.advance(HOUR);
      refuse = () => new TypeError("no answer");
      expect(await run()).toBe(0);
      refuse = null;
      expect(await run()).toBe(0);
      // An answer that doesn't say whether it went counts as gone.
      await question(moss.id, (await person()).id, new Date(clock.epochMs() + 60_000));
      clock.advance(HOUR);
      refuse = () => new MailError("Resend answered 504", "RESEND", 504);
      expect(await run()).toBe(0);
      refuse = null;
      expect(await run()).toBe(0);
      expect(quiet.mock.calls.flat().join()).not.toContain("@");
    } finally {
      quiet.mockRestore();
    }
  }));

it("passes over a refused address, and lets the rest wait when so many in a row are refused that the fault is ours", () =>
  inside(async () => {
    const quiet = spyOn(console, "error").mockImplementation(() => {});
    try {
      const player = await person();
      const waiting = async (many: number) => {
        for (let i = 0; i < many; i++)
          await question((await game((await person()).id, "Moss Runner")).id, player.id, ago(5));
      };
      await waiting(4);
      refuse = () => new MailError("Resend answered 422", "RESEND", 422, "validation_error to");
      expect(await run()).toBe(0);
      refuse = null;
      expect(await run()).toBe(0);
      await waiting(6);
      refuse = () => new MailError("Resend answered 422", "RESEND", 422, "validation_error to");
      expect(await run()).toBe(0);
      refuse = null;
      // The five aren't tried again, so they never stand in the way of whoever waits behind them.
      expect(await run()).toBe(1);
      // Refused for our own sender, they lost nothing and are told once it's right.
      await waiting(6);
      refuse = () => new MailError("Resend answered 422", "RESEND", 422, "invalid_from_address");
      expect(await run()).toBe(0);
      refuse = null;
      expect(await run()).toBe(6);
    } finally {
      quiet.mockRestore();
    }
  }));

it("claims news once, and not for someone who turned it off or changed address since it was read", () =>
  inside(async () => {
    const maker = await person(),
      player = await person(),
      moss = await game(maker.id, "Moss Runner");
    await question(moss.id, player.id, ago(5));
    const read = async () => (await dueNews(null, clock)).find(({ userId }) => userId === maker.id)!;
    const before = await read();
    await press(maker, { kind: "talks", on: true });
    expect(await claimNews(before, clock)).toBe(false);
    const again = await read();
    await db().user.update({ where: { id: maker.id }, data: { email: "new-" + maker.email } });
    expect(await claimNews(again, clock)).toBe(false);
    const last = await read();
    expect((await Promise.all([claimNews(last, clock), claimNews(last, clock)])).sort()).toEqual([false, true]);
    expect(await read()).toBeUndefined();
  }));

it(
  "leaves most of the day's free emails for sign-in codes, and whoever waits is told once there is room",
  () =>
    inside(async () => {
      const player = await person();
      for (let i = 0; i < 42; i++)
        await question((await game((await person()).id, "Moss Runner")).id, player.id, ago(5));
      expect(await run()).toBe(40);
      clock.advance(HOUR);
      expect(await run()).toBe(0);
      clock.advance(24 * HOUR);
      expect(await run()).toBe(2);
      // The room is for a UTC day, as Resend counts, whenever that day's first email went.
      for (let i = 0; i < 40; i++)
        await question((await game((await person()).id, "Moss Runner")).id, player.id, ago(5));
      expect(await run()).toBe(38);
      clock.advance(8 * HOUR);
      expect(await run()).toBe(0);
      clock.advance(HOUR);
      expect(await run()).toBe(2);
    }),
  30_000,
);

it("spends no more of the day's emails when two runs meet than the people they told", () =>
  inside(async () => {
    const player = await person();
    const ask = async (most: number) => {
      for (let i = 0; i < most; i++)
        await question((await game((await person()).id, "Moss Runner")).id, player.id, ago(5));
    };
    await ask(25);
    const [one, other] = await Promise.all([run(), run()]);
    expect(one! + other!).toBe(25);
    await ask(15);
    expect(await run()).toBe(15);
  }));

it("answers a computer's key about the person themselves, and saves nothing it can't use", () =>
  inside(async () => {
    const mia = await person(),
      leo = await person({ adultOn: new Date("2030-01-01") }),
      nomail = await person({ emailVerified: false }),
      fern = await studio(mia.id, "Pixel Fern");
    await db().studioMember.updateMany({ where: { studioId: fern }, data: { role: "numbers", working: true } });
    const keyOf = (who: { id: string }) =>
      "rk_" +
      who.id
        .toLowerCase()
        .replace(/[^a-z]/g, "")
        .padEnd(52, "a")
        .slice(0, 52);
    for (const who of [mia, leo, nomail])
      await db().computerKey.create({ data: { userId: who.id, name: "Laptop", keyHash: sha256(keyOf(who)) } });
    const ask = async (who: { id: string } | null, body?: object, production = false) => {
      const url = new URL(origin + "/api/v1/notices"),
        text = JSON.stringify(body);
      const request = new Request(url, {
        method: body ? "PUT" : "GET",
        headers: {
          ...(who && { authorization: "Bearer " + keyOf(who) }),
          ...(body && { "content-type": "application/json", "content-length": String(text.length) }),
        },
        body: text,
      });
      const root = {
        opensAt: null,
        auth: { production, secret: "test-secret-that-is-long-enough", baseURL: origin },
        files: {},
        services: {},
        checkout: {},
      };
      const response = await (body ? v1.PUT : v1.GET)({
        url,
        request,
        route: { id: "/api/v1/notices" },
        params: {},
        locals: { root },
      } as never);
      return [response.status, await response.json()] as const;
    };
    expect((await ask(null))[0]).toBe(401);
    expect((await ask(mia, undefined, true))[0]).toBe(noticesOpen({ auth: { production: true } }) ? 200 : 404);
    for (const body of [undefined, { kind: "help", on: false }]) {
      expect((await ask(leo, body))[0]).toBe(403);
      expect((await ask(nomail, body))[0]).toBe(409);
    }
    expect((await ask(mia, { kind: "likes", on: false }))[0]).toBe(400);
    expect(await db().makerNotices.count({ where: { userId: { in: [leo.id, nomail.id, mia.id] } } })).toBe(0);
    // They only see numbers in the studio they work in, and the choice is still their own.
    const [status, { notices }] = await ask(mia, { kind: "help", on: false });
    expect([status, notices.find((one: { kind: string }) => one.kind === "help")]).toEqual([
      200,
      { kind: "help", title: "A player needs help", on: false },
    ]);
    expect(
      await db().makerNotices.findMany({
        where: { userId: { in: [mia.id, fern] } },
        select: { userId: true, help: true },
      }),
    ).toEqual([{ userId: mia.id, help: false }]);
  }));

it("shows the way there to whoever has a game or owns a studio, whichever studio they work in", () =>
  inside(async () => {
    const way = async (who: { id: string }, team?: { id: string; role: string }) => {
      const viewer = {
        userId: who.id,
        name: "Mia",
        ageBand: "adult",
        teams: team ? [{ ...team, name: "Fern", working: true }] : [],
      };
      return (
        (
          (await home({
            setHeaders() {},
            parent: async () => ({ languages: ["en"] }),
            locals: { viewer, root: { ...(root() as object), services: {}, checkout: {} } },
          } as never)) as { notices: object | null }
        ).notices !== null
      );
    };
    const owner = await person(),
      looker = await person(),
      maker = await person(),
      fern = await studio(owner.id, "Pixel Fern"),
      empty = await studio((await person()).id, "Empty");
    await game(fern, "Moss Runner");
    await game(maker.id, "Fog");
    expect(await way(looker)).toBe(false);
    expect(await way(looker, { id: fern, role: "numbers" })).toBe(false);
    expect(await way(owner, { id: fern, role: "owner" })).toBe(true);
    expect(await way(maker)).toBe(true);
    expect(await way(maker, { id: empty, role: "numbers" })).toBe(true);
  }));

it("goes with the account", () =>
  inside(async () => {
    const who = await person(),
      start = new TestClock("2026-12-01T12:00:00Z");
    await db().makerNotices.create({ data: { userId: who.id, talks: true } });
    const deps = {
      prisma: db(),
      clock: start,
      files: new MemoryFileStore(),
      secret: "test-secret-that-is-long-enough",
      money: leavers(false, start, db()),
    };
    await requestDeletion(deps, who.id);
    start.advance(15 * 24 * HOUR);
    expect(await purgeDueAccounts(deps)).toBe(1);
    expect(await db().makerNotices.count({ where: { userId: who.id } })).toBe(0);
  }));
