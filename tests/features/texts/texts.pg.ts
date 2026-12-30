import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { inboxPage } from "../../../src/features/inbox/repository.ts";
import { choicesOf, claimText, dueTexts, heardStop } from "../../../src/features/texts/repository.ts";
import { sendNoticeTexts, textAnswer } from "../../../src/features/texts/service.ts";
import { twilioSignature } from "../../../src/features/texts/twilio.ts";
import { TextError, type TextLine } from "../../../src/lib/server/text.ts";
import { spoken } from "../../../src/lib/words/every.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words as messages } from "../../../src/lib/words/messages/en.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { PUT } from "../../../src/routes/api/texts/+server.ts";
import { POST } from "../../../src/routes/webhooks/twilio/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createCaptureTexter } from "../accounts/capture-texter.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase,
  clock: TestClock,
  texter: ReturnType<typeof createCaptureTexter>,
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
// 13:00 in New York.
const NOON = "2026-12-10T18:00:00Z",
  HOUR = 3_600_000;
const origin = "https://ruken.io",
  token = "stand-in",
  services = { account: "MGaccount", news: "MGnews" };
const root = () =>
  ({
    texter,
    texts: { signingToken: token, services },
    opensAt: null,
    auth: { production: false, baseURL: origin, secret: "" },
    play: { siteOrigin: origin },
  }) as never;

beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock(NOON);
  texter = createCaptureTexter();
  await db().textChoice.deleteMany();
  await db().textStop.deleteMany();
});

async function person(more: object = {}) {
  const n = ++made,
    phoneNumber = `+1212555${String(n).padStart(4, "0")}`;
  const { id } = await db().user.create({
    data: {
      name: "Person " + n,
      email: `texts-${n}@test.ruken.invalid`,
      phoneNumber,
      phoneNumberVerified: true,
      adultOn: new Date("2000-01-01"),
      ...more,
    },
  });
  return { id, phoneNumber: ("phoneNumber" in more ? more.phoneNumber : phoneNumber) as string };
}
async function game(makerUserId: string, name: string, more: object = {}) {
  const n = ++made,
    publicId =
      "texts" +
      String(n)
        .padStart(5, "0")
        .replace(/\d/g, digit => "abcdefghij"[Number(digit)]!);
  const { id } = await db().game.create({
    data: {
      publicId,
      slug: "game-" + n,
      makerUserId,
      name,
      oneLine: "A game about a thing.",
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
      pulledAt: said(-9000),
    },
  });
  return db().game.update({ where: { id }, data: { state: "live", livePullId: pull.id, ...more } });
}
const said = (minutes: number) => new Date(Date.parse(NOON) + minutes * 60_000);
const yes = (
  userId: string,
  kind: "playtest" | "extra" | "wishlist" | "answer",
  { at = said(-120), zone = "America/New_York" } = {},
) => db().textChoice.create({ data: { userId, kind, yes: true, by: "settings", words: "shown", zone, at } });
const letIn = (gameId: string, userId: string, more: object = {}) =>
  db().playtester.create({ data: { gameId, userId, state: "in", via: "invite", decidedAt: said(-30), ...more } });
const hold = (userId: string, until: Date | null, more: object = {}) =>
  db().accountHold.create({
    data: {
      userId,
      kind: until ? "days" : "for_good",
      reason: "copied",
      fromAt: said(-100),
      until,
      madeById: userId,
      ...more,
    },
  });
/** Returns once some other query waits for a lock. */
async function waiting() {
  for (;;) {
    const [row] = await db().$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n) return;
  }
}
const run = () => sendNoticeTexts(root(), clock);
const bodies = () => texter.sent.map(({ body }) => body);

function press(
  user: { id: string } | null,
  body: object,
  { from = origin, ageBand = "adult", production = false, id = crypto.randomUUID() } = {},
) {
  const url = new URL("/api/texts", origin);
  const request = new Request(url, {
    method: "PUT",
    headers: { origin: from, "content-type": "application/json", "idempotency-key": id },
    body: JSON.stringify(body),
  });
  return PUT({
    request,
    url,
    cookies: { get: () => undefined },
    locals: { viewer: user && { userId: user.id, ageBand }, root: { auth: { production } } },
  } as never);
}
const zone = "America/New_York",
  on = { kind: "playtest", on: true, zone };
function textUs(from: string, Body: string, { service = services.news, key = token } = {}) {
  const url = origin + "/webhooks/twilio",
    body = new URLSearchParams({ From: from, Body, MessagingServiceSid: service });
  const request = new Request(url, {
    method: "POST",
    body: body.toString(),
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": twilioSignature(key, url, body),
    },
  });
  return POST({ request, locals: { root: root() } } as never);
}

it("starts with every switch off, saves each with its words and zone, and replays a repeated press", () =>
  inside(async () => {
    const who = await person(),
      off = { playtest: false, answer: false, extra: false, wishlist: false };
    expect(await choicesOf(who.id)).toEqual({ on: off, stopped: null });
    const id = crypto.randomUUID();
    for (let i = 0; i < 2; i++) {
      const answer = await press(who, on, { id });
      expect([answer.status, await answer.json(), answer.headers.get("cache-control")]).toEqual([
        200,
        { on: true },
        "private, no-store",
      ]);
    }
    expect((await press(who, { ...on, on: false }, { id })).status).toBe(409);
    expect(await choicesOf(who.id)).toEqual({ on: { ...off, playtest: true }, stopped: null });
    const [row, ...others] = await db().textChoice.findMany({ where: { userId: who.id } });
    expect(others).toEqual([]);
    expect(row).toMatchObject({ yes: true, by: "settings", zone });
    expect(row!.words).toContain("When a maker lets you in");
    // A no saves from a browser whose zone we don't know, too.
    expect((await press(who, { ...on, on: false, zone: "Etc/Unknown" })).status).toBe(200);
    expect((await choicesOf(who.id)).on).toEqual(off);
    expect(await db().textChoice.count({ where: { userId: who.id } })).toBe(2);
  }));

it("refuses another site, a visitor, anyone under 18, nonsense, and everyone while it is shut", () =>
  inside(async () => {
    const who = await person();
    const statuses = await Promise.all([
      press(who, on, { from: "https://evil.test" }),
      press(null, on),
      press(who, on, { ageBand: "under18" }),
      press(who, { ...on, zone: "Mars/Base" }),
      press(who, on, { production: true }),
    ]);
    expect(statuses.map(({ status }) => status)).toEqual([403, 401, 403, 400, 404]);
    expect(await db().textChoice.count()).toBe(0);
  }));

it("never changes a choice once made", async () => {
  const { id } = await yes((await person()).id, "extra");
  await expect(
    (async () => {
      await db().$executeRaw`UPDATE "TextChoice" SET at = now() WHERE id = ${id}`;
    })(),
  ).rejects.toThrow("append-only");
});

it("texts one playtest yes once, on the news line, to the one person who asked for it", () =>
  inside(async () => {
    const maker = await person(),
      who = await person(),
      quiet = await person(),
      leaf = await game(maker.id, "Leaf Jump");
    await yes(who.id, "playtest");
    await yes(quiet.id, "wishlist");
    await letIn(leaf.id, who.id);
    await letIn(leaf.id, quiet.id);
    expect(await run()).toBe(1);
    expect(texter.sent).toEqual([
      {
        to: who.phoneNumber,
        line: "news",
        body: `Ruken: You're in the Leaf Jump playtest. ruken.io/g/${leaf.slug} Reply STOP to stop.`,
      },
    ]);
    expect(await run()).toBe(0);
    expect(await db().textSent.findMany({ where: { userId: who.id }, select: { kind: true, line: true } })).toEqual([
      { kind: "playtest", line: "news" },
    ]);
  }));

it("two runs at one moment send it once", () =>
  inside(async () => {
    const maker = await person(),
      who = await person();
    await yes(who.id, "playtest");
    await letIn((await game(maker.id, "Leaf Jump")).id, who.id);
    expect((await Promise.all([run(), run()])).sort()).toEqual([0, 1]);
    expect(texter.sent).toHaveLength(1);
  }));

it("waits for the morning where the person is, and lets old news go", () =>
  inside(async () => {
    const maker = await person(),
      who = await person(),
      leaf = await game(maker.id, "Leaf Jump");
    await yes(who.id, "playtest", { zone: "Pacific/Auckland" });
    await letIn(leaf.id, who.id);
    // 7:00 in Auckland, and then 9:00.
    expect(await run()).toBe(0);
    clock.advance(2 * HOUR);
    expect(await run()).toBe(1);
    const late = await person();
    await yes(late.id, "playtest", { at: said(-10_000) });
    await letIn(leaf.id, late.id, { decidedAt: said(-3 * 1440) });
    clock = new TestClock(NOON);
    expect(await run()).toBe(0);
  }));

it("texts nothing from before the yes, after a no, or to someone it may not reach", () =>
  inside(async () => {
    const maker = await person(),
      leaf = await game(maker.id, "Leaf Jump"),
      hidden = await game(maker.id, "Gone", { state: "taken_off" }),
      own = await person(),
      mine = await game(own.id, "Mine");
    const people = {
      before: await person(),
      no: await person(),
      young: await person({ adultOn: new Date("2030-01-01") }),
      unknown: await person({ adultOn: null }),
      unproven: await person({ phoneNumberVerified: false }),
      nobody: await person({ phoneNumber: null }),
      leaving: await person({ status: "deleted" }),
      blocks: await person(),
      blocked: await person(),
      mutes: await person(),
      declined: await person(),
      link: await person(),
      resting: await person(),
      closed: await person(),
    };
    for (const [why, { id }] of Object.entries(people)) {
      await yes(id, "playtest", why === "before" ? { at: said(-10) } : {});
      await letIn(
        leaf.id,
        id,
        why === "declined"
          ? { state: "declined", via: "ask", askedAt: said(-60) }
          : why === "link"
            ? { via: "link" }
            : {},
      );
    }
    await db().textChoice.create({
      data: { userId: people.no.id, kind: "playtest", yes: false, by: "settings", at: said(-20) },
    });
    await hold(people.resting.id, said(60));
    await hold(people.closed.id, null);
    const limit = (userId: string, otherId: string, kind: "block" | "mute") => ({
      userId,
      otherId,
      kind,
      madeAt: said(-20),
    });
    await db().personLimit.createMany({
      data: [
        limit(people.blocks.id, maker.id, "block"),
        limit(maker.id, people.blocked.id, "block"),
        limit(people.mutes.id, maker.id, "mute"),
      ],
    });
    for (const { id, userId } of [
      { id: hidden.id, userId: people.before.id },
      { id: mine.id, userId: own.id },
    ])
      await letIn(id, userId);
    await yes(own.id, "playtest");
    expect(await run()).toBe(0);
    expect(bodies()).toEqual([]);
  }));

it("texts someone again once their break is over or was lifted", () =>
  inside(async () => {
    const maker = await person(),
      leaf = await game(maker.id, "Leaf Jump"),
      over = await person(),
      lifted = await person();
    await hold(over.id, said(-5));
    await hold(lifted.id, null, { liftedAt: said(-5), liftedById: maker.id });
    for (const { id } of [over, lifted]) {
      await yes(id, "playtest");
      await letIn(leaf.id, id);
    }
    expect(await run()).toBe(2);
  }));

it("asks once more just before each text, so a change since the list was read stops it", () =>
  inside(async () => {
    const maker = await person(),
      leaf = await game(maker.id, "Leaf Jump");
    const changes: Record<string, (who: { id: string; phoneNumber: string }) => Promise<unknown>> = {
      nothing: async () => {},
      no: ({ id }) =>
        db().textChoice.create({ data: { userId: id, kind: "playtest", yes: false, by: "settings", at: said(0) } }),
      // A STOP alone, with the switch still on.
      stop: ({ id, phoneNumber }) =>
        db().textStop.create({ data: { userId: id, line: "news", phoneNumber, at: said(0) } }),
      leaving: ({ id }) => db().user.update({ where: { id }, data: { status: "pending_deletion" } }),
      number: ({ id }) => db().user.update({ where: { id }, data: { phoneNumber: "+12125557777" } }),
      closed: ({ id }) => hold(id, null),
    };
    const people = await Promise.all(Object.keys(changes).map(() => person()));
    for (const { id } of people) {
      await yes(id, "playtest");
      await letIn(leaf.id, id);
    }
    const due = await dueTexts([zone], { opensAt: null, clock });
    expect(due).toHaveLength(people.length);
    const claimed: Record<string, boolean> = {};
    for (const [n, [why, change]] of Object.entries(changes).entries()) {
      await change(people[n]!);
      claimed[why] = await claimText(
        due.find(({ userId }) => userId === people[n]!.id)!,
        clock,
      );
    }
    expect(claimed).toEqual({ nothing: true, no: false, stop: false, leaving: false, number: false, closed: false });
  }));

it("waits for a STOP that is being saved", () =>
  inside(async () => {
    const maker = await person(),
      who = await person();
    await yes(who.id, "playtest");
    await letIn((await game(maker.id, "Leaf Jump")).id, who.id);
    const [due] = await dueTexts([zone], { opensAt: null, clock });
    let claim: Promise<boolean>;
    await db().$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${who.id} FOR UPDATE`;
      await tx.textStop.create({ data: { userId: who.id, line: "news", phoneNumber: who.phoneNumber, at: said(0) } });
      claim = claimText(due!, clock);
      await waiting();
    });
    expect(await claim!).toBe(false);
  }));

it("a STOP waits its turn behind whoever holds the account", () =>
  inside(async () => {
    const who = await person();
    await yes(who.id, "playtest");
    let stop: Promise<void>;
    await db().$transaction(async tx => {
      await tx.$queryRaw`SELECT 1 FROM "User" WHERE id = ${who.id} FOR SHARE`;
      stop = heardStop(who.phoneNumber, "news", clock);
      await waiting();
      expect(await tx.textStop.count({ where: { userId: who.id } })).toBe(0);
    });
    await stop!;
    expect((await choicesOf(who.id)).stopped).toBe("news");
  }));

it("tells wishlisters a game is out once it is, and not one that came out before they added it", () =>
  inside(async () => {
    const maker = await person(),
      who = await person();
    const neon = await game(maker.id, "Neon Drift", { releasedAt: said(30) }),
      old = await game(maker.id, "Old", { releasedAt: said(-60) });
    await yes(who.id, "wishlist");
    await db().wishlist.createMany({
      data: [
        { userId: who.id, gameId: neon.id, addedAt: said(-100) },
        { userId: who.id, gameId: old.id, addedAt: said(-50) },
      ],
    });
    // The inbox says it at the same moment, to everyone who wished for it, whether or not they asked for texts.
    const inbox = async () =>
      (await inboxPage({ userId: who.id, ageBand: "adult" }, { opensAt: null, clock }, "games")).rows.map(
        ({ kind, slug }) => [kind, slug],
      );
    expect(await inbox()).toEqual([]);
    expect(await run()).toBe(0);
    clock.advance(HOUR);
    expect(await inbox()).toEqual([["wishlist_out", neon.slug]]);
    expect(await run()).toBe(1);
    expect(await run()).toBe(0);
    expect(bodies()).toEqual([
      `Ruken: Neon Drift from your wishlist is out. ruken.io/g/${neon.slug} Reply STOP to stop.`,
    ]);
  }));

it("makes one text of a game's new extras, for people who bought in that game and don't have it", () =>
  inside(async () => {
    const maker = await person(),
      who = await person(),
      stranger = await person(),
      moss = await game(maker.id, "Moss Runner"),
      off = await game(maker.id, "Off");
    await db().makerPage.create({ data: { userId: maker.id, handle: "texts-fern", name: "Pixel Fern" } });
    const extra = (gameId: string, name: string, createdAt: Date, more: object = {}) =>
      db().gameExtra.create({
        data: {
          gameId,
          code: name.toLowerCase().replaceAll(" ", "-"),
          kind: "keep",
          name,
          says: "x",
          priceCents: 499,
          version: 1,
          position: 1,
          acceptedAt: createdAt,
          createdAt,
          ...more,
        },
      });
    const buy = async (userId: string, { id: extraId, gameId }: { id: string; gameId: string }) => {
      const { id: checkoutId } = await db().extraCheckout.create({
        data: {
          userId,
          extraId,
          extraVersion: 1,
          priceCents: 499,
          provider: "fake",
          providerSessionId: crypto.randomUUID(),
          state: "paid",
          openedAt: said(-5000),
          paidAt: said(-5000),
        },
      });
      await db().extraPurchase.create({
        data: {
          userId,
          extraId,
          gameId,
          makerUserId: maker.id,
          checkoutId,
          provider: "fake",
          providerPaymentId: crypto.randomUUID(),
          priceCents: 499,
          boughtAt: said(-5000),
        },
      });
    };
    for (const { id } of [who, stranger]) await yes(id, "extra");
    const first = await extra(moss.id, "First", said(-6000)),
      closed = await extra(off.id, "First", said(-6000));
    await buy(who.id, first);
    await buy(who.id, closed);
    await db().gameStoreOff.create({ data: { gameId: off.id, why: "x", byId: maker.id, at: said(-10) } });
    await extra(off.id, "Shut", said(-20));
    await extra(moss.id, "Log Bridge", said(-40));
    await extra(moss.id, "Frog Island", said(-30));
    await extra(moss.id, "Taken Out", said(-20), { offAt: said(-10) });
    await extra(moss.id, "Over", said(-15), { kind: "pass", lastDay: new Date("2026-12-01") });
    expect(await run()).toBe(1);
    expect(texter.sent).toEqual([
      {
        to: who.phoneNumber,
        line: "news",
        body: `Ruken: Pixel Fern added Frog Island to Moss Runner. ruken.io/g/${moss.slug} Reply STOP to stop.`,
      },
    ]);
    // The older one was part of that news. A later one is news of its own.
    expect(await run()).toBe(0);
    await extra(moss.id, "Moon Boots", said(30));
    clock.advance(HOUR);
    expect(await run()).toBe(1);
    expect(bodies().at(-1)).toContain("added Moon Boots to");
  }));

it("STOP to either number turns all four off and says so, START lets texts through again, and turning one on is still a choice", () =>
  inside(async () => {
    for (const [line, service] of Object.entries(services)) {
      const who = await person();
      await yes(who.id, "playtest");
      await yes(who.id, "extra");
      expect((await textUs(who.phoneNumber, "STOP", { service, key: "forged" })).status).toBe(403);
      expect((await choicesOf(who.id)).on.playtest).toBe(true);
      for (let i = 0; i < 2; i++) {
        const answer = await textUs(who.phoneNumber, "Stop", { service });
        expect([answer.status, await answer.text()]).toEqual([200, "<Response/>"]);
      }
      expect(await choicesOf(who.id)).toEqual({
        on: { playtest: false, answer: false, extra: false, wishlist: false },
        stopped: line as TextLine,
      });
      expect(await db().textChoice.count({ where: { userId: who.id, by: "stop" } })).toBe(2);
      await textUs(who.phoneNumber, "START", { service });
      expect(await choicesOf(who.id)).toMatchObject({ on: { playtest: false }, stopped: null });
    }
    expect((await textUs("+12125559999", "STOP")).status).toBe(200);
  }));

it("texts nobody who said STOP to the news number, even with a switch on, until they text START", () =>
  inside(async () => {
    const maker = await person(),
      who = await person(),
      leaf = await game(maker.id, "Leaf Jump");
    await textUs(who.phoneNumber, "STOP");
    await yes(who.id, "playtest");
    await letIn(leaf.id, who.id);
    expect(await run()).toBe(0);
    await textUs(who.phoneNumber, "START");
    expect(await run()).toBe(1);
  }));

it("a new phone number has said STOP to nothing", () =>
  inside(async () => {
    const who = await person();
    await textUs(who.phoneNumber, "STOP");
    await db().user.update({ where: { id: who.id }, data: { phoneNumber: "+12125558888" } });
    expect((await choicesOf(who.id)).stopped).toBeNull();
  }));

it("never sends again after an unclear answer, learns a STOP from Twilio's refusal, and stops the run when Twilio is down", () =>
  inside(async () => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const maker = await person(),
        leaf = await game(maker.id, "Leaf Jump"),
        people = [await person(), await person(), await person()];
      for (const [n, { id }] of people.entries()) {
        await yes(id, "playtest");
        await letIn(leaf.id, id, { decidedAt: said(-30 + n) });
      }
      const tried: string[] = [];
      const errors = [new TextError(400, 21610), new Error(`lost ${people[1]!.phoneNumber}`)];
      texter.send = async ({ to }) => {
        tried.push(to);
        const error = errors.shift();
        if (error) throw error;
        return { sent: true, providerId: "SM" };
      };
      expect(await run()).toBe(0);
      expect(tried).toEqual([people[0]!.phoneNumber, people[1]!.phoneNumber]);
      expect(await choicesOf(people[0]!.id)).toMatchObject({ on: { playtest: false }, stopped: "news" });
      expect(await run()).toBe(1);
      expect(tried).toEqual(people.map(({ phoneNumber }) => phoneNumber));
      expect(JSON.stringify(log.mock.calls)).not.toContain("+1212");
    } finally {
      log.mockRestore();
    }
  }));

it("stops after five refusals in a row, which says the trouble is ours", () =>
  inside(async () => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const maker = await person(),
        leaf = await game(maker.id, "Leaf Jump");
      for (let n = 0; n < 7; n++) {
        const { id } = await person();
        await yes(id, "playtest");
        await letIn(leaf.id, id);
      }
      let tried = 0;
      texter.send = async () => {
        tried += 1;
        throw new TextError(400, 21606);
      };
      expect(await run()).toBe(0);
      expect(tried).toBe(5);
    } finally {
      log.mockRestore();
    }
  }));

it("sends nothing while it is shut", () =>
  inside(async () => {
    const maker = await person(),
      who = await person();
    await yes(who.id, "playtest");
    await letIn((await game(maker.id, "Leaf Jump")).id, who.id);
    expect(await sendNoticeTexts(root(), clock, false)).toBe(0);
    expect(await db().textSent.count({ where: { userId: who.id } })).toBe(0);
  }));

it("words each text in the language its reader picked, and in English for one Ruken doesn't have", () =>
  inside(async () => {
    spoken.push("zz");
    addWords({
      "./messages/zz.ts": {
        ...messages,
        locale: "zz",
        texts: {
          ...messages.texts,
          playtest: (name: string, link: string) => `Ruken: zz ${name} ${link} STOP`,
          answer: (link: string) => `Ruken: zz ${link} STOP`,
        },
      },
    });
    try {
      const maker = await person({ language: "zz" }),
        leaf = await game(maker.id, "Leaf Jump");
      const readers = [await person({ language: "zz" }), await person(), await person({ language: "qq" })];
      for (const { id } of readers) {
        await yes(id, "playtest");
        await letIn(leaf.id, id);
      }
      await run();
      const link = `ruken.io/g/${leaf.slug}`,
        english = messages.texts.playtest("Leaf Jump", link);
      expect(
        readers.map(({ phoneNumber }) => texter.sent.filter(({ to }) => to === phoneNumber).map(({ body }) => body)),
      ).toEqual([[`Ruken: zz Leaf Jump ${link} STOP`], [english], [english]]);
      await yes(readers[0]!.id, "answer");
      expect(await textAnswer(root(), readers[0]!.id, "zz-one", clock)).toBe(true);
      expect(bodies().at(-1)).toBe("Ruken: zz ruken.io/inbox STOP");
    } finally {
      spoken.splice(1);
    }
  }));

it("tells somebody at once that a person answered, once for each answer, on the account line, and only with a yes", () =>
  inside(async () => {
    const who = await person(),
      tell = (id: string, open = true) => textAnswer(root(), who.id, id, clock, open);
    expect(await tell("one")).toBe(false);
    await yes(who.id, "answer");
    expect([await tell("one", false), await tell("one"), await tell("one"), await tell("two")]).toEqual([
      false,
      true,
      false,
      true,
    ]);
    expect(texter.sent).toMatchObject(
      [1, 2].map(() => ({
        to: who.phoneNumber,
        line: "account",
        body: "Ruken: A person at Ruken answered you. ruken.io/inbox Reply STOP to stop.",
      })),
    );
    // Night waits for nobody here, because they are waiting for the answer. A STOP to this number does stop it.
    clock.advance(10 * HOUR);
    expect(await tell("three")).toBe(true);
    await heardStop(who.phoneNumber, "account", clock);
    expect(await tell("four")).toBe(false);
  }));

it("an answer's text that Twilio refuses never breaks the answer, and a STOP it tells of is kept", () =>
  inside(async () => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const who = await person();
      await yes(who.id, "answer");
      texter.send = async () => {
        throw new TextError(400, 21610);
      };
      expect(await textAnswer(root(), who.id, "one", clock, true)).toBe(false);
      expect((await choicesOf(who.id)).stopped).not.toBeNull();
      expect(JSON.stringify(log.mock.calls)).not.toContain("+1212");
    } finally {
      log.mockRestore();
    }
  }));

it("goes with the account", async () => {
  const who = await person(),
    stays = await person();
  for (const { id, phoneNumber } of [who, stays]) {
    await yes(id, "extra");
    await db().textStop.create({ data: { userId: id, line: "news", phoneNumber, at: said(0) } });
  }
  const deps = {
    prisma: db(),
    clock,
    files: new MemoryFileStore(),
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, db()),
  };
  await requestDeletion(deps, who.id);
  clock.advance(15 * 24 * HOUR);
  expect(await purgeDueAccounts(deps)).toBe(1);
  expect(await db().textChoice.findMany({ select: { userId: true } })).toEqual([{ userId: stays.id }]);
  expect(await db().textStop.findMany({ select: { userId: true } })).toEqual([{ userId: stays.id }]);
});
