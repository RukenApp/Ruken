import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import {
  claimPlayerNews,
  duePlayerNews,
  playerNoticesOf,
  roomForNews,
} from "../../../src/features/notices/repository.ts";
import { NOTICE_KINDS } from "../../../src/features/notices/kinds.ts";
import { stopToken } from "../../../src/features/notices/stop.ts";
import { stopEmailsKey } from "../../../src/lib/server/keys.ts";
import { sendPlayerNews } from "../../../src/features/notices/service.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { MailError, type MailMessage } from "../../../src/lib/server/mail.ts";
import type { Hidden } from "../../../src/lib/hidden.ts";
import { GET as openCall, POST as call } from "../../../src/routes/webhooks/stop-emails/[token]/+server.ts";
import { POST as stopHere } from "../../../src/routes/api/notices/stop/+server.ts";
import { load as stopPage } from "../../../src/routes/(public)/stop-emails/[token]/+page.server.ts";
import { PUT } from "../../../src/routes/api/notices/player/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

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
const HOUR = 3_600_000,
  origin = "https://ruken.io";
const ago = (minutes: number) => new Date(clock.epochMs() - minutes * 60_000);
const mailer = {
  send: (message: MailMessage) => {
    if (refuse) return Promise.reject(refuse());
    sent.push(message);
    return Promise.resolve(true);
  },
};
const root = (production = false, hides?: ReadonlySet<Hidden>) =>
  ({
    mailer,
    hides,
    opensAt: null,
    auth: { production, baseURL: origin, secret: "test" },
    play: { siteOrigin: origin },
  }) as never;
const run = () => sendPlayerNews(root(), clock);
const noticesOf = (id: string) => playerNoticesOf(id, { follows: true, early: true });
const follow = (makerId: string, followerId: string, followedAt = ago(9000)) =>
  db().makerFollow.create({ data: { makerId, followerId, followedAt } });
const subjects = (who: { email: string }) => sent.filter(({ to }) => to === who.email).map(({ subject }) => subject);

beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock("2026-12-10T14:30:00Z");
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
      email: `player-news-${n}@example.com`,
      emailVerified: true,
      adultOn: new Date("2000-01-01"),
      ...more,
    },
  });
}
async function game(name: string, more: object = {}) {
  const n = ++made,
    publicId =
      "plays" +
      String(n)
        .padStart(5, "0")
        .replace(/\d/g, digit => "abcdefghij"[Number(digit)]!),
    maker = await person();
  const { id } = await db().game.create({
    data: {
      publicId,
      slug: "play-" + n,
      makerUserId: maker.id,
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
  return db().game.update({ where: { id }, data: { state: "live", livePullId: pull.id, ...more } });
}
const letIn = (gameId: string, userId: string, more: object = {}) =>
  db().playtester.create({ data: { gameId, userId, state: "in", via: "ask", decidedAt: ago(30), ...more } });
const wish = (gameId: string, userId: string, addedAt = ago(9000)) =>
  db().wishlist.create({ data: { gameId, userId, addedAt } });
function press(
  user: { id: string } | null,
  body: object,
  {
    from = origin,
    ageBand = "adult",
    id = crypto.randomUUID(),
    hides,
  }: { from?: string; ageBand?: string; id?: string; hides?: ReadonlySet<Hidden> } = {},
) {
  const url = new URL("/api/notices/player", origin);
  const request = new Request(url, {
    method: "PUT",
    headers: { origin: from, "content-type": "application/json", "idempotency-key": id },
    body: JSON.stringify(body),
  });
  return PUT({
    request,
    url,
    locals: { viewer: user && { userId: user.id, ageBand }, root: { auth: { production: false }, hides } },
  } as never);
}

it("starts with every kind on, saves each switch, and says nothing to someone with no proved address", () =>
  inside(async () => {
    const who = await person(),
      email = who.email.slice(0, 2) + "•••@example.com";
    expect(await noticesOf(who.id)).toEqual({ on: { playtest: true, wishlist: true, follow: true }, email });
    // A kind that is still shut isn't offered.
    expect((await playerNoticesOf(who.id, { follows: false, early: true }))?.on).toEqual({
      playtest: true,
      wishlist: true,
    });
    const id = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      const answer = await press(who, { kind: "wishlist", on: false }, { id });
      expect([answer.status, await answer.json(), answer.headers.get("cache-control")]).toEqual([
        200,
        { on: false },
        "private, no-store",
      ]);
    }
    expect((await noticesOf(who.id))?.on).toEqual({ playtest: true, wishlist: false, follow: true });
    expect(await noticesOf((await person({ emailVerified: false })).id)).toBeNull();
    expect([
      (await press(null, { kind: "wishlist", on: true })).status,
      (await press(who, { kind: "wishlist", on: true }, { from: "https://evil.example" })).status,
      (await press(who, { kind: "wishlist", on: true }, { ageBand: "teen" })).status,
      (await press(who, { kind: "sales", on: true })).status,
    ]).toEqual([401, 403, 403, 400]);
  }));

it("tells someone once that they got into a playtest and that a wishlist game is out, in one email", () =>
  inside(async () => {
    const mia = await person(),
      floor = await game("Floor Fifty"),
      moss = await game("Moss Runner", { releasedAt: ago(20) });
    await letIn(floor.id, mia.id);
    await wish(moss.id, mia.id);
    expect(await run()).toBe(1);
    expect(subjects(mia)).toEqual(["News about your games on Ruken"]);
    expect(sent[0]!.look!.things!.map(({ line, button }) => [line, button.href])).toEqual([
      ["You're in the Floor Fifty playtest", `${origin}/g/${floor.slug}`],
      ["Moss Runner from your wishlist is out", `${origin}/g/${moss.slug}`],
    ]);
    expect(await run()).toBe(0);
    await letIn((await game("Dune Hop")).id, mia.id, { decidedAt: new Date(clock.epochMs() + 60_000) });
    clock.advance(HOUR);
    expect(await run()).toBe(1);
    expect(subjects(mia)[1]).toBe("You're in the Dune Hop playtest");
  }));

it("tells someone once that a wishlist game is out, when it leaves Ruken and comes back, and tells whoever wished for it in between", () =>
  inside(async () => {
    const mia = await person(),
      late = await person(),
      moss = await game("Moss Runner", { releasedAt: ago(20) });
    await wish(moss.id, mia.id);
    expect(await run()).toBe(1);
    // It comes back with a new day, twice, as a game does when it is let in again.
    for (const days of [30, 60]) {
      clock.advance(days * 24 * HOUR);
      await db().game.update({ where: { id: moss.id }, data: { releasedAt: ago(20) } });
      if (days === 30) await wish(moss.id, late.id, ago(60));
      expect(await run()).toBe(days === 30 ? 1 : 0);
    }
    expect([subjects(mia).length, subjects(late).length]).toEqual([1, 1]);
  }));

it("tells someone once that a maker they follow put up a new game, and not twice when it is on their wishlist too", () =>
  inside(async () => {
    const [mia, both, off, late, blocked, muted] = await Promise.all(Array.from({ length: 6 }, () => person())),
      moss = await game("Moss Runner", { releasedAt: ago(20) });
    for (const who of [mia, both, off, blocked, muted]) await follow(moss.makerUserId, who!.id);
    await wish(moss.id, both!.id);
    await db().playerNotices.create({ data: { userId: off!.id, follow: false } });
    // They followed after it came out.
    await follow(moss.makerUserId, late!.id, ago(5));
    for (const [who, kind] of [
      [blocked, "block"],
      [muted, "mute"],
    ] as const)
      await db().personLimit.create({
        data: { userId: who!.id, otherId: moss.makerUserId, kind, madeAt: ago(8000) },
      });
    expect(await run()).toBe(2);
    expect([mia, both, off, late, blocked, muted].map(who => subjects(who!))).toEqual([
      ["New from a maker you follow: Moss Runner"],
      ["Moss Runner from your wishlist is out"],
      [],
      [],
      [],
      [],
    ]);
    expect(sent[0]!.look!.button!.href).toBe(`${origin}/g/${moss.slug}`);
    // It leaves Ruken and comes back with a new day, so it's no new game.
    clock.advance(30 * 24 * HOUR);
    await db().game.update({ where: { id: moss.id }, data: { releasedAt: ago(20) } });
    expect(await run()).toBe(0);
  }));

it("tells nobody on ruken.io about a followed maker until that is open, and then only of games from that day on", () =>
  inside(async () => {
    const mia = await person(),
      moss = await game("Moss Runner", { releasedAt: ago(20) });
    await follow(moss.makerUserId, mia.id);
    expect(await sendPlayerNews(root(true), clock, "2026-12-01", null)).toBe(0);
    expect(await sendPlayerNews(root(true), clock, "2026-12-01", "2026-12-11")).toBe(0);
    expect(await sendPlayerNews(root(true), clock, "2026-12-01", "2026-12-10")).toBe(1);
  }));

it("tells only of followed makers while playtests and wishlists are out of sight, and offers only that switch", () =>
  inside(async () => {
    const hides = new Set<Hidden>(["early"]),
      [mia, wisher, tester] = await Promise.all([person(), person(), person()]),
      moss = await game("Moss Runner", { releasedAt: ago(20) }),
      floor = await game("Floor Fifty");
    await follow(moss.makerUserId, mia.id);
    await wish(moss.id, wisher.id);
    await letIn(floor.id, tester.id);
    expect(await sendPlayerNews(root(true, hides), clock, "2026-12-01", null)).toBe(0);
    expect(await sendPlayerNews(root(false, hides), clock)).toBe(1);
    expect([mia, wisher, tester].map(subjects)).toEqual([["New from a maker you follow: Moss Runner"], [], []]);
    expect((await playerNoticesOf(mia.id, { follows: true, early: false }))?.on).toEqual({ follow: true });
    expect(await playerNoticesOf(mia.id, { follows: false, early: false })).toBeNull();
    expect((await press(mia, { kind: "wishlist", on: false }, { hides })).status).toBe(400);
    expect((await press(mia, { kind: "follow", on: false }, { hides })).status).toBe(200);
  }));

it("loses no news when Ruken's own sender is refused, and skips an address that is", () =>
  inside(async () => {
    const quiet = spyOn(console, "error").mockImplementation(() => {});
    try {
      const floor = await game("Floor Fifty"),
        people = await Promise.all(Array.from({ length: 3 }, () => person()));
      for (const { id } of people) await letIn(floor.id, id);
      refuse = () => new MailError("Resend answered 422", "RESEND", 422, "invalid_from_address");
      expect(await run()).toBe(0);
      let first = true;
      refuse = () => new MailError("Resend answered 422", "RESEND", 422, "validation_error to");
      const send = spyOn(mailer, "send").mockImplementation(message => {
        if (first) {
          first = false;
          return Promise.reject(refuse!());
        }
        sent.push(message);
        return Promise.resolve(true);
      });
      try {
        expect(await run()).toBe(2);
        expect(await run()).toBe(0);
      } finally {
        send.mockRestore();
      }
    } finally {
      quiet.mockRestore();
    }
  }));

it("tells nothing they turned off, that is old, that they can't play, or from a maker they blocked", () =>
  inside(async () => {
    const off = await person(),
      none = await person(),
      moss = await game("Moss Runner", { releasedAt: ago(20) }),
      test = await game("Floor Fifty");
    await db().playerNotices.create({ data: { userId: off.id, playtest: false } });
    await letIn(test.id, off.id);
    await wish(moss.id, off.id);
    // Still waiting, said no, came by a link or a try, and long ago.
    await letIn(test.id, none.id, { state: "asked", decidedAt: null, askedAt: ago(30) });
    await letIn((await game("Old News")).id, none.id, { decidedAt: ago(3 * 24 * 60) });
    // Put on the wishlist after it came out, not out yet, off Ruken, and for adults.
    await wish(moss.id, none.id, ago(5));
    await wish((await game("Later", { releasedAt: new Date(clock.epochMs() + HOUR) })).id, none.id);
    await wish((await game("Gone", { releasedAt: ago(20), state: "taken_down" })).id, none.id);
    // The test is over, because the game is out.
    await letIn((await game("Out Now", { releasedAt: ago(40) })).id, none.id);
    const blocked = await game("Blocked", { releasedAt: ago(20) });
    await wish(blocked.id, none.id);
    await db().personLimit.create({
      data: { userId: none.id, otherId: blocked.makerUserId, kind: "block", madeAt: ago(9000) },
    });
    expect(await run()).toBe(1);
    expect([subjects(off), subjects(none)]).toEqual([["Moss Runner from your wishlist is out"], []]);
  }));

it("emails nobody under 18, with no proved address, who is leaving or on a break, or the maker, and nothing while production is shut", () =>
  inside(async () => {
    const moss = await game("Moss Runner", { releasedAt: ago(20) }),
      staff = await person();
    const young = await person({ adultOn: new Date("2026-12-11") }),
      unproved = await person({ emailVerified: false }),
      leaving = await person({ status: "pending_deletion" }),
      away = await person(),
      fine = await person();
    await db().accountHold.create({
      data: {
        userId: away.id,
        kind: "days",
        reason: "copied",
        fromAt: ago(100),
        until: new Date(clock.epochMs() + HOUR),
        madeById: staff.id,
      },
    });
    for (const { id } of [young, unproved, leaving, away, fine, { id: moss.makerUserId }]) await wish(moss.id, id);
    expect(await sendPlayerNews(root(true), clock, null)).toBe(0);
    // Production never tells what happened before the day Privacy said it would.
    expect(await sendPlayerNews(root(true), clock, "2026-12-11")).toBe(0);
    expect(await run()).toBe(1);
    expect(sent.map(({ to }) => to)).toEqual([fine.email]);
  }));

it("claims news once, and not for someone who turned it off or changed address since it was read", () =>
  inside(async () => {
    const mia = await person();
    await letIn((await game("Floor Fifty")).id, mia.id);
    const read = async () =>
      (await duePlayerNews(null, { opensAt: null, follows: { since: null }, clock })).find(
        ({ userId }) => userId === mia.id,
      )!;
    const before = await read();
    await press(mia, { kind: "wishlist", on: false });
    expect(await claimPlayerNews(before, clock)).toBe(false);
    const again = await read();
    await db().user.update({ where: { id: mia.id }, data: { email: "new-" + mia.email } });
    expect(await claimPlayerNews(again, clock)).toBe(false);
    const last = await read();
    expect((await Promise.all([claimPlayerNews(last, clock), claimPlayerNews(last, clock)])).sort()).toEqual([
      false,
      true,
    ]);
    expect(await read()).toBeUndefined();
  }));

it("sends again only what surely didn't go, and shares the day's room with news to makers", () =>
  inside(async () => {
    const quiet = spyOn(console, "error").mockImplementation(() => {});
    try {
      const mia = await person();
      await letIn((await game("Floor Fifty")).id, mia.id);
      refuse = () => new MailError("Resend answered 429", "RESEND", 429);
      expect(await run()).toBe(0);
      refuse = null;
      await db().rateLimit.deleteMany();
      for (let i = 0; i < 40; i++) expect(await roomForNews(clock)).toBe(true);
      expect(await run()).toBe(0);
      await db().rateLimit.deleteMany();
      expect(await run()).toBe(1);
      expect(quiet.mock.calls.flat().join()).not.toContain("@");
    } finally {
      quiet.mockRestore();
    }
  }));

it("leaves room for makers' own news on a day when a maker with many followers puts up a game", () =>
  inside(async () => {
    await db().rateLimit.deleteMany();
    const moss = await game("Moss Runner", { releasedAt: ago(60) });
    for (let i = 0; i < 27; i++) await follow(moss.makerUserId, (await person()).id);
    expect(await run()).toBe(25);
    expect(await run()).toBe(0);
    for (let i = 0; i < 15; i++) expect(await roomForNews(clock)).toBe(true);
    expect(await roomForNews(clock)).toBe(false);
    await db().rateLimit.deleteMany();
    expect(await run()).toBe(2);
  }));

it("goes with the account", () =>
  inside(async () => {
    const who = await person(),
      start = new TestClock("2026-12-01T12:00:00Z");
    await db().playerNotices.create({ data: { userId: who.id, wishlist: false } });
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
    expect(await db().playerNotices.count({ where: { userId: who.id } })).toBe(0);
  }));

it("stops every email of the kind the link came in, signed in or not, and only when asked to", () =>
  inside(async () => {
    const who = await person(),
      out = await game("Moss Runner", { releasedAt: ago(20) });
    await wish(out.id, who.id);
    await run();
    const { text, stopAt } = sent.find(({ to }) => to === who.email)!;
    const token = /\/stop-emails\/(\S+)$/.exec(text)![1]!;
    expect(stopAt).toBe(`${origin}/webhooks/stop-emails/${token}`);
    const event = (given: string) =>
      ({ locals: { root: root(), viewer: null }, params: { token: given }, setHeaders() {} }) as never;
    const picked = () =>
      db().playerNotices.findUnique({ where: { userId: who.id }, select: { playtest: true, wishlist: true } });

    // Opening either address stops nothing.
    expect(await stopPage(event(token))).toEqual({ side: "player" });
    const opened = await openCall(event(token));
    expect([opened.status, opened.headers.get("location")]).toEqual([303, "/stop-emails/" + token]);
    expect(await picked()).toEqual({ playtest: true, wishlist: true });

    expect((await call(event(token + "x"))).status).toBe(404);
    expect((await call(event(token))).status).toBe(200);
    expect((await call(event(token))).status).toBe(200);
    expect(await picked()).toEqual({ playtest: false, wishlist: false });
    // News to makers is another side, with links of its own.
    expect(await db().makerNotices.count({ where: { userId: who.id } })).toBe(0);

    const button = (given: unknown, from = origin) =>
      stopHere({
        url: new URL("/api/notices/stop", origin),
        request: new Request(origin + "/api/notices/stop", {
          method: "POST",
          headers: { origin: from, "content-type": "application/json" },
          body: JSON.stringify({ token: given }),
        }),
        locals: { root: root(), viewer: null },
      } as never);
    const maker = stopToken({ userId: who.id, side: "maker" }, stopEmailsKey("test"));
    expect([
      (await button(maker, "https://evil.test")).status,
      (await button(7)).status,
      (await button("x")).status,
    ]).toEqual([403, 404, 404]);
    expect((await button(maker)).status).toBe(200);
    const { userId, changedAt, soonAt, dailyAt, ...kinds } = (await db().makerNotices.findUnique({
      where: { userId: who.id },
    }))!;
    expect([userId, !!changedAt, soonAt, dailyAt]).toEqual([who.id, true, null, null]);
    expect(Object.values(kinds)).toEqual(NOTICE_KINDS.map(() => false));

    // Someone whose account is gone gets no row back.
    const gone = await person({ status: "deleted" });
    expect((await button(stopToken({ userId: gone.id, side: "player" }, stopEmailsKey("test")))).status).toBe(200);
    expect(await db().playerNotices.count({ where: { userId: gone.id } })).toBe(0);
  }));
