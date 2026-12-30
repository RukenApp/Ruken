import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { createHmac } from "node:crypto";
import { seed } from "../../../scripts/seed-preview.ts";
import { purgeDueAccounts } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { repository } from "../../../src/features/accounts/repository.ts";
import { STRIKE_REASONS, type StrikeReason } from "../../../src/features/accounts/standing.ts";
import { APPEAL_KINDS, type AppealKind } from "../../../src/features/actions/appeals.ts";
import { lockWords } from "../../../src/features/childsafety/childsafety.ts";
import { editorRepository } from "../../../src/features/profiles/repository.ts";
import { endLock } from "../../../src/features/record/record.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { firstPeriod } from "../../../src/features/staff/repository.ts";
import type { AccountView, LookView, RecordView } from "../../../src/features/staff/staff.browser.ts";
import { looksToAnswer } from "../../../src/features/staff/staff.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { moveClip } from "../../support/fan-clips.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Ask us to look again, and the second look, through their own routes on the real database.
setDefaultTimeout(60_000);
const origin = "http://localhost:5173",
  phoneKey = new Uint8Array(32).fill(7),
  DAY = 864e5;
const root = {
  auth: { baseURL: origin, secret: "test", production: false },
  bans: { phoneKey },
  files: new MemoryFileStore(),
  looks: { postLockSince: "2027-01-31" },
  placeOf: () => ({ country: "US", region: null }),
} as unknown as App.Locals["root"];
const crew = { ava: "owner", sam: "lead", theo: "checker", rae: "checker", kai: "help" } as const;
type Who = keyof typeof crew;
const staffer = (who: Who) => ("staff" + who).padEnd(24, "0");
let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0,
  game: { id: string; makerUserId: string };
let here: Record<Who, Awaited<ReturnType<typeof atWork>>>;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.staffMember.updateMany({ data: { endedAt: new Date() } });
  await db.appeal.deleteMany();
  game = await db.game.findFirstOrThrow({
    where: { state: "live", livePullId: { not: null } },
    select: { id: true, makerUserId: true },
  });
  for (const who of Object.keys(crew) as Who[])
    await db.user.create({
      data: {
        id: staffer(who),
        name: who,
        email: who + "@example.test",
        staffAssignments: { create: rolesOf(crew[who]).map(role => ({ role })) },
      },
    });
});
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await db.appeal.deleteMany();
  here = {} as typeof here;
  for (const [who, job] of Object.entries(crew) as [Who, (typeof crew)[Who]][])
    here[who] = await atWork(db, staffer(who), job);
});
afterAll(async () => {
  await database?.stop();
});

const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(staffer) } }, data: { pausedAt: new Date() } });
async function person() {
  const id = "asker" + String(++made).padStart(19, "0"),
    phoneNumber = "+1312555" + String(1000 + made);
  await db.user.create({
    data: {
      id,
      name: "Dana",
      email: id + "@example.test",
      phoneNumber,
      phoneNumberVerified: true,
      makerPage: { create: { name: "Dana", handle: "dana-" + made, listed: true } },
    },
  });
  return { id, phoneNumber };
}
async function inside<T>(run: () => T | Promise<T>) {
  let said!: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      said = await run();
      return new Response();
    },
  });
  return said;
}

type As = "viewer" | "held";
type OnTeam = { id: string; role: "owner" | "numbers"; working: boolean };
const locals = (userId: string | null, as: As, teams?: OnTeam[]) => ({
  root,
  viewer: null,
  held: null,
  ...(userId && { [as]: { userId, teams } }),
});
/** Asks for a thing of this person's to be looked at again. A suspended person asks with `held`. */
async function ask(
  userId: string | null,
  about: { kind: string; id?: string; as?: string },
  {
    as = about.kind === "hold" ? "held" : "viewer",
    words = "You got this wrong.",
    from = origin,
    teams,
  }: { as?: As; words?: unknown; from?: string; teams?: OnTeam[] } = {},
) {
  const { POST } = await import("../../../src/routes/api/appeals/+server.ts"),
    url = new URL(origin + "/api/appeals");
  const request = new Request(url, {
    method: "POST",
    body: JSON.stringify({ ...about, words }),
    headers: { origin: from, "content-type": "application/json" },
  });
  const response = await inside(() => POST({ request, url, locals: locals(userId, as, teams) } as never));
  return [response.status, await response.text()] as const;
}
async function state(
  userId: string | null,
  about: { kind: string; id?: string; as?: string },
  as: As = about.kind === "hold" ? "held" : "viewer",
  teams?: OnTeam[],
) {
  const { GET } = await import("../../../src/routes/api/appeals/+server.ts");
  const response = await inside(() =>
    GET({
      url: new URL(origin + "/api/appeals?" + new URLSearchParams(about)),
      locals: locals(userId, as, teams),
    } as never),
  );
  return response.ok ? (await response.json()).state : [response.status, await response.text()];
}
const event = (who: Who, params: object, request?: Request) =>
  ({
    request,
    url: new URL(origin),
    params,
    locals: { root, viewer: { userId: staffer(who), name: who }, staff: here[who] },
  }) as never;
async function answer(who: Who, id: string, body: object = { do: "change", why: "We got it wrong." }, from = origin) {
  const { PUT } = await import("../../../src/routes/api/staff/appeals/[id=id]/+server.ts");
  const request = new Request(origin, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { origin: from, "content-type": "application/json" },
  });
  return (await inside(() => PUT(event(who, { id }, request)))).status;
}
async function room(who: Who) {
  const { load } = await import("../../../src/routes/staff/reports/look-again/+page.server.ts");
  const { rows } = (await inside(async () => (await load(event(who, {}))) as { view: LookView })).view;
  // The Desk counts, in one query, the ones the list lets them answer.
  expect(await toAnswer(who)).toBe(rows.filter(({ seat }) => seat !== "first").length);
  return rows;
}
const toAnswer = (who: Who) => inside(() => looksToAnswer({ userId: staffer(who), staff: here[who] } as never));
async function counted(who: Who) {
  const { load } = await import("../../../src/routes/staff/reports/+page.server.ts");
  return (await inside(async () => (await load(event(who, {}))) as { again: { n: number } })).again.n;
}
const asks = () => db.appeal.findMany({ orderBy: { askedAt: "asc" } });
const lastAsk = async () => (await asks()).at(-1)!;
const told = async (userId: string) =>
  (await db.moderationNotice.findMany({ where: { userId }, orderBy: { at: "asc" } })).map(
    ({ kind, reason, studio }) => ({ kind, reason, studio }),
  );
const lines = async (subjectId: string) =>
  (
    await db.staffRecord.findMany({
      where: {
        subjectId,
        OR: [{ action: { startsWith: "appeal." } }, { action: { startsWith: "child_safety.look_" } }],
      },
    })
  ).map(({ action, actorId, room, subjectKind, why, doneAlone, detail }) => ({
    action,
    actorId,
    room,
    subjectKind,
    why,
    doneAlone,
    detail,
  }));

const hold = (
  userId: string,
  more: { reason?: StrikeReason; days?: number | null; strikeId?: string; by?: Who } = {},
) => {
  const { reason = "scam", days = 7, strikeId, by = "theo" } = more,
    fromAt = new Date();
  return db.accountHold.create({
    data: {
      userId,
      reason,
      kind: days ? "days" : "for_good",
      fromAt,
      until: days ? new Date(fromAt.getTime() + days * DAY) : null,
      strikeId,
      madeById: staffer(by),
    },
  });
};
/** A strike, a warning unless it came with a suspension. */
const strikeOn = (userId: string, { reason = "hateful", by = "theo" }: { reason?: StrikeReason; by?: Who } = {}) => {
  const givenAt = new Date();
  return db.accountStrike.create({
    data: {
      userId,
      reason,
      note: "Said it twice.",
      givenById: staffer(by),
      givenAt,
      fadesAt: new Date(givenAt.getTime() + 365 * DAY),
    },
  });
};
type Thing = {
  about: { kind: AppealKind; id?: string };
  owner: string;
  subject: { kind: string; id: string };
  room: string;
  back: () => Promise<unknown>;
  still: unknown;
  undone: unknown;
  reason?: string;
};
/** One of each thing Theo decided against its owner, how it reads now, and how it reads while the call stands and once it is changed. */
async function thing(kind: AppealKind, by: Who = "theo"): Promise<Thing> {
  const { id: owner } = await person(),
    at = new Date(),
    byId = staffer(by),
    dates = { madeAt: at, changedAt: at },
    hidden = { hiddenAt: at, hiddenById: byId, hiddenReason: "hateful" as const };
  const post = (
    id: string,
    back: () => Promise<{ hiddenAt: Date | null; hiddenById: string | null; hiddenReason: string | null }>,
  ): Thing => ({
    about: { kind, id },
    owner,
    subject: { kind, id },
    room: "reports",
    back,
    still: hidden,
    undone: { hiddenAt: null, hiddenById: null, hiddenReason: null },
  });
  const select = { hiddenAt: true, hiddenById: true, hiddenReason: true } as const;
  switch (kind) {
    case "fan_clip": {
      const id = "c" + String(made).padStart(23, "0");
      await db.creatorPost.create({
        data: {
          id,
          kind: "clip",
          creatorUserId: owner,
          gameId: game.id,
          state: "draft",
          createdAt: at,
          clip: { create: { uploads: 1, round: 1, cameAt: at, type: "video/mp4", bytes: 1000, says: "Level 4" } },
        },
      });
      for (const state of ["making", "waiting", "shown"] as const) await moveClip(db, id, state, at);
      const still = { state: "taken_down", downAt: at, downById: byId, why: "other" } as const;
      await db.creatorPost.update({ where: { id }, data: still });
      return {
        about: { kind, id },
        owner,
        subject: { kind, id },
        room: "reports",
        still,
        undone: { state: "shown", downAt: null, downById: null, why: null },
        back: () =>
          db.creatorPost.findUniqueOrThrow({
            where: { id },
            select: { state: true, downAt: true, downById: true, why: true },
          }),
      };
    }
    case "hold": {
      const { id } = await hold(owner, { by });
      return {
        about: { kind },
        owner,
        subject: { kind: "account", id: owner },
        room: "safety",
        back: async () => (await db.accountHold.findUniqueOrThrow({ where: { id } })).liftedById,
        still: null,
        undone: staffer("sam"),
      };
    }
    case "strike": {
      const { id } = await strikeOn(owner, { by });
      return {
        about: { kind, id },
        owner,
        subject: { kind: "account", id: owner },
        room: "safety",
        back: async () => (await db.accountStrike.findUniqueOrThrow({ where: { id } })).liftedById,
        still: null,
        undone: staffer("sam"),
      };
    }
    case "page": {
      await db.makerPage.update({ where: { userId: owner }, data: { listed: false } });
      const { id } = await db.pageTakedown.create({
        data: { pageUserId: owner, reason: "copied", note: "Same logo.", byId, at },
      });
      return {
        about: { kind },
        owner,
        subject: { kind, id: owner },
        room: "reports",
        still: [false, null],
        undone: [true, staffer("sam")],
        back: async () => [
          (await db.makerPage.findUniqueOrThrow({ where: { userId: owner } })).listed,
          (await db.pageTakedown.findUniqueOrThrow({ where: { id } })).liftedById,
        ],
      };
    }
    case "link":
    case "photo":
    case "banner": {
      const key =
        kind === "link"
          ? (
              await db.pageLink.create({
                data: {
                  page: { connect: { userId: owner } },
                  title: "My shop",
                  url: "https://shop.example/",
                  kind: "link",
                  position: 0,
                } as never,
              })
            ).id
          : `${kind}-${owner}.webp`;
      const no = { state: "refused" as const, why: "copied", decidedAt: at, decidedById: byId };
      const { id } = await db.mediaCheck.create({ data: { ownerId: owner, kind, key, at, ...no } });
      return {
        about: { kind, ...(kind === "link" && { id: key }) },
        owner,
        subject: { kind, id },
        room: "held",
        back: () =>
          db.mediaCheck.findUniqueOrThrow({
            where: { id },
            select: { state: true, why: true, decidedAt: true, decidedById: true },
          }),
        still: no,
        // The file went with the no, so nothing can show it. Its row stays, out of use, so a file that wasn't deleted stays private.
        undone:
          kind === "link"
            ? { state: "shown", why: null, decidedAt: expect.any(Date), decidedById: staffer("sam") }
            : { state: "refused", why: null, decidedAt: null, decidedById: null },
        reason: kind === "link" ? undefined : "pick_again",
      };
    }
    case "name":
    case "line": {
      // What the page says now stands in for the words that the card keeps.
      const { id } = await db.aiFlag.create({
        data: {
          kind,
          thingId: owner,
          personId: owner,
          reason: "hateful",
          wouldHide: true,
          kept: "Free Coins",
          at,
          decision: "taken_down",
          decidedAt: at,
          decidedById: byId,
        },
      });
      return {
        about: { kind },
        owner,
        subject: { kind, id: owner },
        room: "held",
        still: [kind === "name" ? "Dana" : "", "Free Coins", "taken_down"],
        undone: ["Free Coins", null, "put_back"],
        back: async () => {
          const { name, oneLine } = await db.makerPage.findUniqueOrThrow({ where: { userId: owner } }),
            { kept, decision } = await db.aiFlag.findUniqueOrThrow({ where: { id } });
          return [kind === "name" ? name : oneLine, kept, decision];
        },
      };
    }
    case "review": {
      const { id } = await db.playerReview.create({
        data: {
          gameId: game.id,
          userId: owner,
          stars: 2,
          words: "Too slow for me.",
          playedSeconds: 900,
          ...dates,
          ...hidden,
        },
      });
      return post(id, () => db.playerReview.findUniqueOrThrow({ where: { id }, select }));
    }
    case "answer": {
      const { id } = await db.playerReview.create({
        data: { gameId: game.id, userId: (await person()).id, stars: 2, playedSeconds: 900, ...dates },
      });
      await db.reviewAnswer.create({
        data: { reviewId: id, userId: owner, words: "We are on it.", ...dates, ...hidden },
      });
      return post(id, () => db.reviewAnswer.findUniqueOrThrow({ where: { reviewId: id }, select }));
    }
    case "talk": {
      const { id } = await db.talk.create({
        data: { gameId: game.id, userId: owner, title: "Level 2", body: "Where is the key?", ...dates, ...hidden },
      });
      return post(id, () => db.talk.findUniqueOrThrow({ where: { id }, select }));
    }
    case "reply": {
      const { id: talkId } = await db.talk.create({
        data: { gameId: game.id, userId: (await person()).id, title: "Level 3", ...dates },
      });
      const { id } = await db.talkReply.create({
        data: { talkId, userId: owner, words: "Under the mat.", ...dates, ...hidden },
      });
      return post(id, () => db.talkReply.findUniqueOrThrow({ where: { id }, select }));
    }
    case "message": {
      const { id: threadId } = await db.helpThread.create({
        data: { gameId: game.id, userId: owner, topic: "save", state: "open", madeAt: at, lastAt: at },
      });
      const { id } = await db.helpMessage.create({
        data: { threadId, userId: owner, fromMaker: false, words: "Where did my save go?", madeAt: at, ...hidden },
      });
      return post(id, () => db.helpMessage.findUniqueOrThrow({ where: { id }, select }));
    }
  }
}

it.each(APPEAL_KINDS.map(kind => ({ kind })))(
  "a person asks once about their $kind, and a different person puts it back",
  async ({ kind }) => {
    const { about, owner, subject, room: under, back, still, undone, reason = null } = await thing(kind);
    expect(await state(owner, about)).toBe("open");
    expect(await ask(owner, about)).toEqual([200, '{"state":"asked"}']);
    expect([await state(owner, about), await ask(owner, about)]).toEqual(["asked", [409, '{"state":"asked"}']]);
    const { id, ...row } = await lastAsk();
    expect(row).toMatchObject({
      userId: owner,
      subjectKind: kind,
      words: "You got this wrong.",
      firstCallById: staffer("theo"),
      decision: null,
    });
    expect(await room("sam")).toMatchObject([
      {
        id,
        kind,
        who: { id: owner, name: "Dana" },
        says: "You got this wrong.",
        first: { names: ["theo"] },
        seat: "second",
      },
    ]);
    // Theo made the first call, so Theo reads it and can't answer it. A Checker never lifts a suspension or a strike, so reads neither.
    expect(await room("theo")).toMatchObject(kind === "hold" || kind === "strike" ? [] : [{ id, seat: "first" }]);
    for (const act of ["change", "keep"]) expect(await answer("theo", id, { do: act, why: "Still right." })).toBe(404);
    expect([await back(), await told(owner), await lines(subject.id)]).toEqual([still, [], []] as never);

    expect(await answer("sam", id, { do: "change", why: "It was a mix-up. Call 312-555-0142." })).toBe(200);
    expect(await back()).toEqual(undone as never);
    expect(await told(owner)).toEqual([{ kind: "appeal_changed", reason, studio: false }]);
    expect(await lines(subject.id)).toEqual([
      {
        action: "appeal.change",
        actorId: staffer("sam"),
        room: under,
        subjectKind: subject.kind,
        why: "It was a mix-up. Call •••.",
        doneAlone: false,
        detail: null,
      },
    ]);
    expect(await lastAsk()).toMatchObject({
      decision: "changed",
      decidedById: staffer("sam"),
      why: "It was a mix-up. Call •••.",
      doneAlone: false,
    });
    expect([await room("sam"), await answer("ava", id)]).toEqual([[], 409]);
    // Nothing is left to ask about.
    expect([await state(owner, about), await ask(owner, about)]).toEqual([
      [404, ""],
      [404, ""],
    ]);
  },
);

it.each(APPEAL_KINDS.map(kind => ({ kind })))(
  "a call on their $kind that is kept stays, and they are told",
  async ({ kind }) => {
    const { about, owner, subject, back, still } = await thing(kind);
    await ask(owner, about);
    const { id } = await lastAsk();
    expect(await answer("sam", id, { do: "keep", why: "It breaks our rules." })).toBe(200);
    expect(await back()).toEqual(still as never);
    expect(await told(owner)).toEqual([{ kind: "appeal_kept", reason: null, studio: false }]);
    expect(await lines(subject.id)).toMatchObject([{ action: "appeal.keep", why: "It breaks our rules." }]);
    // Once for each decision, ever.
    expect([await state(owner, about), await ask(owner, about), await answer("ava", id)]).toEqual([
      "kept",
      [409, '{"state":"kept"}'],
      409,
    ]);
    expect(await asks()).toHaveLength(1);
  },
);

it("lets nobody ask about a private message until the Privacy page says so, and about the rest as before", async () => {
  const looks = root.looks as { postLockSince: string | null },
    message = await thing("message"),
    review = await thing("review");
  looks.postLockSince = null;
  try {
    expect([await state(message.owner, message.about), await ask(message.owner, message.about), await asks()]).toEqual([
      [404, ""],
      [404, ""],
      [],
    ]);
    expect([await state(review.owner, review.about), await ask(review.owner, review.about)]).toEqual([
      "open",
      [200, '{"state":"asked"}'],
    ]);
  } finally {
    looks.postLockSince = "2027-01-31";
  }
  expect(await state(message.owner, message.about)).toBe("open");
});

/**
 * What /held answers someone who is suspended. When it ends, and the day the account would go if they deleted it now, differ
 * by the moment they were made, so only whether they are there is kept.
 */
async function heldPage(userId: string) {
  const { load } = await import("../../../src/routes/held/+page.server.ts"),
    token = userId + "-in";
  await db.session.upsert({
    where: { id: token },
    update: {},
    create: { id: token, userId, token, expiresAt: new Date(Date.now() + DAY) },
  });
  const held = await repository(db as never, systemClock).identity(token, userId);
  const { held: page, ...rest } = (await inside(() =>
    load({ locals: { root, viewer: null, held }, setHeaders() {} } as never),
  )) as { held: { until: Date | null }; leaving: { date: Date } };
  return { ...rest, held: { ...page, until: !!page.until }, leaving: { ...rest.leaving, date: !!rest.leaving.date } };
}

it.each([7, null].flatMap(days => (["change", "keep"] as const).map(act => ({ days, act }))))(
  "answers a suspension for harming a child as it answers something else, from the first look to the last: $days days, $act",
  async ({ days, act }) => {
    const about = { kind: "hold" };
    /** Everything the person can see, in order. */
    async function story(reason: StrikeReason) {
      const { id } = await person(),
        seen: unknown[] = [];
      const look = async () => seen.push(await heldPage(id), await state(id, about));
      await hold(id, { reason, days });
      await look();
      seen.push(await ask(id, about, { words: " " }), await ask(id, about), await ask(id, about));
      await look();
      const { id: asked, userId, subjectKind, words, firstCallById } = await lastAsk();
      seen.push({ mine: userId === id, subjectKind, words, firstCallById });
      expect(await answer("ava", asked, { do: act, why: "I looked again." })).toBe(200);
      if (act === "keep") await look();
      seen.push(await state(id, about), await ask(id, about), await told(id));
      return seen;
    }
    const other = await story("other");
    expect(await story("child_safety")).toEqual(other);
    expect(JSON.stringify(other)).not.toContain("child");
    expect(other.slice(0, 7)).toMatchObject([
      { held: { reason: "other", look: "open" } },
      "open",
      [400, ""],
      [200, '{"state":"asked"}'],
      [409, '{"state":"asked"}'],
      { held: { look: "asked" } },
      "asked",
    ]);
    expect(other.slice(-3)).toEqual(
      act === "keep"
        ? ["kept", [409, '{"state":"kept"}'], [{ kind: "appeal_kept", reason: null, studio: false }]]
        : [[404, ""], [404, ""], [{ kind: "appeal_changed", reason: null, studio: false }]],
    );
  },
);

it.each(["review", "answer", "talk", "reply", "message"] as const)(
  "counts a %s that a second look put back as one where staff didn't agree with our AI",
  async kind => {
    const { about, owner, back } = await thing(kind),
      { hiddenAt } = (await back()) as { hiddenAt: Date },
      before = new Date(hiddenAt.getTime() - DAY);
    const card = { kind, thingId: about.id!, personId: owner, reason: "scam", wouldHide: true, decision: "taken_down" };
    await db.aiFlag.deleteMany();
    // The first is about an older decision, which this one doesn't touch.
    await db.aiFlag.createMany({
      data: [
        { ...card, at: before, decidedAt: before, decidedById: staffer("rae") },
        { ...card, at: hiddenAt, decidedAt: hiddenAt, decidedById: staffer("theo") },
      ],
    });
    const agreed = async () => {
      const { agreed, of } = await inside(() => firstPeriod(new Date()));
      return [agreed, of];
    };
    expect(await agreed()).toEqual([2, 2]);
    await ask(owner, about);
    expect(await answer("sam", (await lastAsk()).id)).toBe(200);
    expect(await agreed()).toEqual([1, 2]);
    expect(
      (await db.aiFlag.findMany({ orderBy: { at: "asc" } })).map(({ decision, decidedById }) => [
        decision,
        decidedById,
      ]),
    ).toEqual([
      ["taken_down", staffer("rae")],
      ["put_back", staffer("sam")],
    ]);
  },
);

it("offers the ask on the page of everyone who is suspended, whatever it was for", async () => {
  for (const reason of STRIKE_REASONS) {
    const { id } = await person();
    await hold(id, { reason });
    expect(await heldPage(id), reason).toMatchObject({
      held: { reason: reason === "child_safety" ? "other" : reason, until: true, look: "open" },
    });
  }
});

it.each(["hold", "strike"] as const)("shows an ask about harming a child to the Owner alone: a %s", async kind => {
  const { id } = await person(),
    strike = await strikeOn(id, { reason: "child_safety" });
  if (kind === "hold") await hold(id, { reason: "child_safety", strikeId: strike.id });
  const about = { kind, ...(kind === "strike" && { id: strike.id }) };
  expect((await ask(id, about))[0]).toBe(200);
  const { id: asked } = await lastAsk();
  expect([await room("ava"), await counted("ava")]).toMatchObject([
    [{ id: asked, reason: "child_safety", seat: "second" }],
    1,
  ]);
  // It is no different for a Lead from an ask that never was, before it is over and after.
  const never = "z".repeat(24);
  for (const over of [false, true]) {
    if (over) {
      const lifted = { where: { userId: id }, data: { liftedAt: new Date(), liftedById: staffer("ava") } };
      await db.accountHold.updateMany(lifted);
      await db.accountStrike.updateMany(lifted);
    }
    expect([await room("sam"), await counted("sam"), await counted("theo"), await counted("rae")]).toEqual([
      [],
      0,
      0,
      0,
    ]);
    for (const who of ["sam", "theo", "rae", "kai"] as const)
      expect([await answer(who, asked), await answer(who, never)], who).toEqual([404, 404]);
  }
  expect([await room("ava"), await counted("ava"), await answer("ava", asked), (await lastAsk()).decision]).toEqual([
    [],
    0,
    409,
    null,
  ]);
});

it("shows a Lead a lifted strike for harming a child as any other lifted strike", async () => {
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  const seen = async (reason: StrikeReason, lift: (strike: string, person: string) => Promise<unknown>) => {
    const { id } = await person(),
      strike = await strikeOn(id, { reason });
    await hold(id, { reason, strikeId: strike.id });
    await lift(strike.id, id);
    const { view } = await inside(async () => (await load(event("sam", { id }))) as { view: AccountView }),
      { strikes, holds, hold: now, next, ask: open } = view.standing;
    expect(JSON.stringify(view)).not.toMatch(/look again|look_|appeal/i);
    // Everything but whose it is, when it was, and that the reason is its own.
    const plain = (row: { reason: string }) => ({
      ...row,
      id: "",
      at: "",
      fades: "",
      until: "",
      reason: row.reason === reason,
    });
    return { strikes: strikes.map(plain), holds: holds.map(plain), now, next, open, happened: view.happened.length };
  };
  const asked = await seen("child_safety", async (_strike, id) => {
    await ask(id, { kind: "hold" });
    expect(await answer("ava", (await lastAsk()).id)).toBe(200);
  });
  // One that nobody asked about, lifted with its suspension.
  const plain = await seen("scam", async (strike, id) => {
    const lifted = { liftedAt: new Date(), liftedById: staffer("ava") };
    await db.accountStrike.update({ where: { id: strike }, data: lifted });
    await db.accountHold.updateMany({ where: { userId: id }, data: lifted });
  });
  expect(asked).toEqual(plain);
  expect(asked.strikes).toMatchObject([{ note: "Said it twice.", state: "lifted", reason: true }]);
  expect([asked.next, asked.happened]).toEqual(["warning", 0]);
});

it("lets the Owner look again at their own call about harm to a child, as nobody else could, and says so", async () => {
  const { id } = await person();
  await hold(id, { reason: "child_safety", by: "ava" });
  await ask(id, { kind: "hold" });
  const { id: asked } = await lastAsk();
  expect(await room("ava")).toMatchObject([{ id: asked, seat: "alone" }]);
  expect(await answer("ava", asked, { do: "keep", why: "It stands." })).toBe(200);
  expect(await lines(id)).toMatchObject([{ action: "child_safety.look_keep", doneAlone: true }]);
});

it.each(["change", "keep"] as const)(
  "keeps the line of a look again at harm to a child for the Owner's eyes: %s",
  async act => {
    const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts"),
      { load: record } = await import("../../../src/routes/staff/record/+page.server.ts");
    const { id } = await person(),
      why = "I looked again, " + act + ".";
    await hold(id, { reason: "child_safety" });
    await ask(id, { kind: "hold" });
    expect(await answer("ava", (await lastAsk()).id, { do: act, why })).toBe(200);
    expect(await lines(id)).toMatchObject([
      { action: "child_safety.look_" + act, actorId: staffer("ava"), room: "safety", subjectKind: "account", why },
    ]);
    for (const who of ["ava", "sam", "theo", "rae"] as const) {
      const page = await inside(async () => (await load(event(who, { id }))) as { view: AccountView }),
        room = await inside(async () => (await record(event(who, {}))) as { view: RecordView });
      expect(
        page.view.happened.map(({ action }) => action),
        who,
      ).toEqual(who === "ava" ? ["child_safety.look_" + act] : []);
      expect(room.view.lines.filter(line => line.why === why).length, who).toBe(who === "ava" ? 1 : 0);
    }
  },
);

it("answers about a locked picture as about one that never was", async () => {
  for (const kind of ["photo", "banner"] as const) {
    const { about, owner, subject } = await thing(kind),
      { id: nobody } = await person(),
      at = new Date();
    expect((await ask(owner, about))[0]).toBe(200);
    const { id: asked } = await lastAsk(),
      { key } = await db.mediaCheck.findUniqueOrThrow({ where: { id: subject.id } });
    // As the lock leaves it: the check is gone, and a case has it.
    await db.mediaCheck.delete({ where: { id: subject.id } });
    await db.childSafetyCase.create({
      data: {
        kind,
        subjectId: subject.id,
        key,
        lockedKey: `locked/${owner}.webp`,
        wasUp: false,
        uploaderId: owner,
        facts: {},
        lockedAt: at,
        lockedById: staffer("theo"),
        settledAt: at,
      },
    });
    expect([await state(owner, about), await ask(owner, about)], kind).toEqual([
      [404, ""],
      [404, ""],
    ]);
    expect([await state(owner, about), await ask(owner, about)], kind).toEqual([
      await state(nobody, about),
      await ask(nobody, about),
    ] as never);
    expect([await room("ava"), await answer("ava", asked), await told(owner)], kind).toEqual([[], 409, []]);
  }
});

const overNow = (id: string) =>
  db.accountHold.update({
    where: { id },
    data: { fromAt: new Date(Date.now() - 8 * DAY), until: new Date(Date.now() - DAY) },
  });

it("takes an ask about a strike once its suspension has ended, and lifts that strike alone", async () => {
  const { id } = await person(),
    strike = await strikeOn(id),
    before = await strikeOn(id, { reason: "scam" }),
    about = { kind: "strike", id: strike.id };
  const { id: holdId } = await hold(id, { reason: "hateful", strikeId: strike.id });
  // While it runs, the suspension is what they ask about.
  expect([await state(id, about), await ask(id, about)]).toEqual([
    [404, ""],
    [404, ""],
  ]);
  const { until } = await overNow(holdId);
  expect([await state(id, about), (await ask(id, about))[0]]).toEqual(["open", 200]);
  expect(await room("sam")).toMatchObject([
    {
      kind: "strike",
      reason: "hateful",
      note: "Said it twice.",
      shown: until!.toISOString(),
      first: { names: ["theo"] },
      seat: "second",
    },
  ]);
  // A Checker strikes and never lifts, so it waits for someone who may.
  const { id: asked } = await lastAsk();
  expect([await room("rae"), await counted("rae"), await answer("rae", asked)]).toEqual([[], 0, 404]);
  expect(await answer("sam", asked)).toBe(200);
  expect(await db.accountStrike.findUniqueOrThrow({ where: { id: strike.id } })).toMatchObject({
    liftedAt: expect.any(Date),
    liftedById: staffer("sam"),
  });
  expect(await db.accountStrike.findUniqueOrThrow({ where: { id: before.id } })).toMatchObject({ liftedAt: null });
  // The suspension ended by itself, so it was never lifted.
  expect(await db.accountHold.findUniqueOrThrow({ where: { id: holdId } })).toMatchObject({ liftedAt: null });
  expect(await state(id, { kind: "strike", id: before.id })).toBe("open");
});

it("says whether a strike goes with the suspension", async () => {
  for (const [days, struck] of [
    [7, true],
    [7, false],
    [null, true],
    [null, false],
  ] as const) {
    const { id } = await person(),
      strike = struck ? await strikeOn(id) : undefined;
    await hold(id, { days, strikeId: strike?.id });
    expect((await ask(id, { kind: "hold" }))[0]).toBe(200);
    expect((await room("ava")).find(({ who }) => who.id === id)).toMatchObject({ kind: "hold", strike: struck });
  }
});

it("says a warning was one", async () => {
  const { about, owner } = await thing("strike");
  await ask(owner, about);
  expect(await room("sam")).toMatchObject([{ kind: "strike", shown: null }]);
});

it("counts an answer about the suspension as the answer about its strike, and an ask nobody answered as none", async () => {
  for (const answered of [true, false]) {
    const { id } = await person(),
      strike = await strikeOn(id),
      { id: holdId } = await hold(id, { reason: "hateful", strikeId: strike.id }),
      about = { kind: "strike", id: strike.id };
    await ask(id, { kind: "hold" });
    if (answered) expect(await answer("sam", (await lastAsk()).id, { do: "keep", why: "It stands." })).toBe(200);
    await overNow(holdId);
    expect([await state(id, about), (await ask(id, about))[0]]).toEqual(answered ? ["kept", 409] : ["open", 200]);
  }
});

it("tells someone suspended for harming a child the plain reason", async () => {
  const { id } = await person(),
    { POST } = await import("../../../src/routes/api/staff/accounts/[id=id]/standing/+server.ts");
  const request = new Request(origin, {
    method: "POST",
    body: JSON.stringify({ do: "hold", reason: "child_safety", note: "", days: 30 }),
    headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
  });
  expect((await inside(() => POST(event("sam", { id }, request)))).status).toBe(200);
  expect(await told(id)).toEqual([{ kind: "hold", reason: "other", studio: false }]);
  // Staff still read the real one.
  expect(await db.accountHold.findFirstOrThrow({ where: { userId: id } })).toMatchObject({ reason: "child_safety" });
});

it("a suspended person asks about that and nothing else, and nobody asks about what isn't theirs", async () => {
  for (const kind of APPEAL_KINDS) {
    const { about, owner } = await thing(kind),
      other = (await person()).id;
    expect([await ask(other, about), await state(other, about)], kind).toEqual([
      [404, ""],
      [404, ""],
    ]);
    if (kind !== "hold")
      expect([await ask(owner, about, { as: "held" }), await state(owner, about, "held")], kind).toEqual([
        [404, ""],
        [404, ""],
      ]);
    else expect(await ask(owner, about, { as: "viewer" })).toEqual([404, ""]);
  }
  const { id } = await person();
  for (const about of [
    { kind: "game", id: game.id },
    { kind: "strike" },
    { kind: "strike", id: "nothing" },
    { kind: "constructor" },
    { kind: "link" },
    { kind: "page", id: "x" },
    { kind: "review", id: "no/such" },
    { kind: "talk", id: "nothing" },
  ])
    expect(await ask(id, about), JSON.stringify(about)).toEqual([404, ""]);
  expect(await ask(null, { kind: "page" })).toEqual([401, ""]);
  expect(await asks()).toEqual([]);
});

it("refuses an ask with no words, too many, or from elsewhere, and keeps none of it", async () => {
  const { about, owner } = await thing("page");
  for (const words of ["", "  ", "x".repeat(501), "a\0b", 7, null])
    expect((await ask(owner, about, { words }))[0], JSON.stringify(words)).toBe(400);
  expect((await ask(owner, about, { from: "https://elsewhere.test" }))[0]).toBe(403);
  expect(await asks()).toEqual([]);
  expect((await ask(owner, about, { words: "x".repeat(500) }))[0]).toBe(200);
});

it("takes five asks a day from each person, and one of two sent at once", async () => {
  const { id: owner } = await person(),
    at = new Date(),
    hidden = { hiddenAt: at, hiddenById: staffer("theo"), hiddenReason: "other" as const };
  const talks = await Promise.all(
    [1, 2, 3, 4, 5, 6].map(n =>
      db.talk.create({
        data: { gameId: game.id, userId: owner, title: "Talk " + n, madeAt: at, changedAt: at, ...hidden },
      }),
    ),
  );
  const both = await Promise.all([1, 2].map(() => ask(owner, { kind: "talk", id: talks[0]!.id })));
  expect(both.map(([status]) => status).sort()).toEqual([200, 409]);
  await db.rateLimit.deleteMany();
  for (const { id } of talks.slice(1)) expect((await ask(owner, { kind: "talk", id }))[0]).toBe(200);
  const more = await thing("page");
  await db.pageTakedown.updateMany({ where: { pageUserId: more.owner }, data: { pageUserId: owner } });
  expect((await ask(owner, { kind: "page" }))[0]).toBe(429);
  // Another person's day is their own.
  expect((await ask(await thing("page").then(({ owner }) => owner), { kind: "page" }))[0]).toBe(200);
});

it("waits for a person first when only the AI hid a post", async () => {
  const { about, owner } = await thing("talk");
  await db.talk.update({ where: { id: about.id! }, data: { hiddenById: null } });
  expect([await state(owner, about), await ask(owner, about)]).toEqual([
    [404, ""],
    [404, ""],
  ]);
});

it.each(["review", "answer", "talk", "reply", "message"] as const)(
  "shows nobody a %s that the Owner has a case about until they say it isn't harm, and its writer reads the same",
  async kind => {
    const { about, owner, back, still } = await thing(kind),
      postId = about.id!;
    await ask(owner, about);
    const { id } = await lastAsk();
    await db.$transaction(tx =>
      lockWords(
        tx,
        {
          kind,
          id: postId,
          lockedKey: `locked/words/${kind}/${postId}/1.txt`,
          sentAt: new Date(),
          writerId: owner,
          aiCallId: null,
        },
        new Date(),
      ),
    );
    for (const who of ["ava", "sam", "theo"] as const) expect(await room(who), who).toEqual([]);
    expect([await state(owner, about), await answer("sam", id), await back()]).toEqual(["asked", 409, still] as never);
    await db.childSafetyCase.updateMany({
      where: { subjectId: postId },
      data: { notHarmAt: new Date(), notHarmById: staffer("ava") },
    });
    expect(await room("sam")).toMatchObject([{ id, kind }]);
    expect(await answer("sam", id)).toBe(200);
  },
);

it.each(["name", "line"] as const)(
  "shows nobody a %s that the Owner has a case about until they say it isn't harm, and its owner reads the same",
  async kind => {
    const { about, owner, back, still } = await thing(kind),
      reads = async () => [
        await state(owner, about),
        (await inside(() => editorRepository(owner, db).read())).hid[kind],
      ];
    await ask(owner, about);
    const { id } = await lastAsk(),
      at = new Date();
    // As a lock leaves it, on top of the card that staff decided.
    await db.aiFlag.create({
      data: {
        kind,
        thingId: owner,
        personId: owner,
        reason: "other",
        wouldHide: false,
        kept: "Free Coins",
        at,
        decision: "locked",
        decidedAt: at,
      },
    });
    for (const who of ["ava", "sam", "theo"] as const) expect(await room(who), who).toEqual([]);
    expect([await reads(), await answer("sam", id), await back()]).toEqual([["asked", "down"], 409, still] as never);
    await db.$transaction(tx => endLock(tx, { kind, thingId: owner }));
    expect([await room("sam"), await reads()]).toMatchObject([
      [{ id, kind, reason: "hateful", shown: "Free Coins" }],
      ["asked", "down"],
    ]);
    expect(await answer("sam", id)).toBe(200);
  },
);

it("shows nobody a link that the Owner has a case about until they say it isn't harm, and a changed call counts on our AI's card", async () => {
  const { about, owner, back, still, undone } = await thing("link"),
    at = new Date(),
    card = { kind: "link", thingId: about.id!, personId: owner, at, decidedAt: at };
  const kept = await db.aiFlag.create({
    data: {
      ...card,
      reason: "scam",
      wouldHide: true,
      hid: true,
      decision: "kept_hidden",
      decidedById: staffer("theo"),
    },
  });
  await ask(owner, about);
  const { id } = await lastAsk();
  await db.aiFlag.create({ data: { ...card, reason: "other", wouldHide: false, decision: "locked" } });
  for (const who of ["ava", "sam", "theo"] as const) expect(await room(who), who).toEqual([]);
  expect([await state(owner, about), await answer("sam", id), await back()]).toEqual(["asked", 409, still] as never);
  await db.$transaction(tx => endLock(tx, { kind: "link", thingId: about.id! }));
  expect(await room("sam")).toMatchObject([
    { id, kind: "link", reason: "copied", shown: "My shop\nhttps://shop.example/" },
  ]);
  expect([await answer("sam", id), await back()]).toEqual([200, undone] as never);
  expect(await db.aiFlag.findUniqueOrThrow({ where: { id: kept.id } })).toMatchObject({
    decision: "put_back",
    decidedById: staffer("sam"),
  });
});

it.each(["photo", "banner"] as const)(
  "counts a changed call about a %s on our AI's card, so the same one is left alone when it is picked again",
  async kind => {
    const { about, owner, subject } = await thing(kind),
      at = new Date();
    const { id } = await db.aiFlag.create({
      data: {
        kind,
        thingId: subject.id,
        personId: owner,
        reason: "scam",
        wouldHide: true,
        hid: true,
        at,
        decision: "kept_hidden",
        decidedAt: at,
        decidedById: staffer("theo"),
      },
    });
    await ask(owner, about);
    expect(await answer("sam", (await lastAsk()).id)).toBe(200);
    expect(await db.aiFlag.findUniqueOrThrow({ where: { id } })).toMatchObject({
      decision: "put_back",
      decidedById: staffer("sam"),
    });
  },
);

it.each(["review", "answer", "talk", "reply"] as const)(
  "shows nobody a %s that somebody locked before the Owner has a case, and puts it back for nobody",
  async kind => {
    const { about, owner, back, still } = await thing(kind),
      thingId = about.id!;
    await ask(owner, about);
    const { id } = await lastAsk(),
      at = new Date();
    // As a lock leaves it while our store can't keep the words.
    await db.aiLook.create({
      data: {
        kind,
        thingId,
        personId: owner,
        state: "waiting",
        at,
        dueAt: at,
        scores: { harm: [{ words: "print", wrote: "Meet me", changedAt: at.toISOString() }] },
      },
    });
    for (const who of ["ava", "sam", "theo"] as const) expect(await room(who), who).toEqual([]);
    expect([await state(owner, about), await answer("sam", id), await back()]).toEqual(["asked", 409, still] as never);
    await db.aiLook.deleteMany({ where: { kind, thingId } });
    expect(await answer("sam", id)).toBe(200);
  },
);

it("lets a post that is taken down a second time be asked about a second time", async () => {
  const { about, owner } = await thing("review");
  await ask(owner, about);
  await answer("sam", (await lastAsk()).id);
  await db.playerReview.update({
    where: { id: about.id! },
    data: { hiddenAt: new Date(Date.now() + 5), hiddenById: staffer("rae"), hiddenReason: "scam" },
  });
  expect(await state(owner, about)).toBe("open");
  expect((await ask(owner, about))[0]).toBe(200);
  expect((await asks()).map(({ firstCallById, decision }) => [firstCallById, decision])).toEqual([
    [staffer("theo"), "changed"],
    [staffer("rae"), null],
  ]);
});

it("counts a reply again once it is back", async () => {
  const { about, owner } = await thing("reply"),
    { talkId } = await db.talkReply.findUniqueOrThrow({ where: { id: about.id! } });
  await ask(owner, about);
  await answer("sam", (await lastAsk()).id);
  expect(await db.talk.findUniqueOrThrow({ where: { id: talkId } })).toMatchObject({
    replyCount: 1,
    lastReplyAt: expect.any(Date),
  });
});

it("undoes the strike with the suspension it came from, and leaves another suspension running", async () => {
  const { id } = await person(),
    strike = await strikeOn(id);
  const wrong = await hold(id, { reason: "hateful", days: 30, strikeId: strike.id }),
    other = await hold(id, { days: 7 });
  await ask(id, { kind: "hold" });
  expect(await room("ava")).toMatchObject([
    { reason: "hateful", note: "Said it twice.", shown: wrong.until!.toISOString() },
  ]);
  // A Checker suspends and never lifts, so none of these wait for one.
  const { id: asked } = await lastAsk();
  expect([await room("rae"), await answer("rae", asked), await answer("kai", asked)]).toEqual([[], 404, 404]);
  expect(await answer("ava", asked)).toBe(200);
  const lifted = { liftedAt: expect.any(Date), liftedById: staffer("ava") };
  expect(await db.accountStrike.findUniqueOrThrow({ where: { id: strike.id } })).toMatchObject(lifted);
  expect(await db.accountHold.findUniqueOrThrow({ where: { id: wrong.id } })).toMatchObject(lifted);
  expect(await db.accountHold.findUniqueOrThrow({ where: { id: other.id } })).toMatchObject({ liftedAt: null });
  // The one that still runs is another decision.
  expect(await state(id, { kind: "hold" })).toBe("open");
});

it("opens an account that was gone for good, and neither of the two who closed it can say so", async () => {
  const { id, phoneNumber } = await person(),
    at = new Date();
  await hold(id, { reason: "fraud", days: null, by: "ava" });
  await db.staffAsk.create({
    data: {
      kind: "ban",
      subjectKind: "account",
      subjectId: id,
      why: "Three stolen cards.",
      payload: {},
      askedById: staffer("ava"),
      askedAt: at,
      answer: "yes",
      answeredById: staffer("sam"),
      answeredAt: at,
    },
  });
  await db.bannedPhone.create({
    data: { phoneHash: createHmac("sha256", phoneKey).update(phoneNumber).digest("hex"), at },
  });
  // A third person could say yes, so the two who did can't.
  here.rae = await atWork(db, staffer("rae"), "lead");
  await ask(id, { kind: "hold" });
  const { id: asked } = await lastAsk();
  for (const who of ["ava", "sam"] as const) {
    expect(await room(who)).toMatchObject([
      { seat: "first", note: "Three stolen cards.", shown: null, first: { names: ["ava", "sam"] } },
    ]);
    expect(await answer(who, asked)).toBe(404);
  }
  expect(await answer("rae", asked)).toBe(200);
  expect([
    await db.bannedPhone.count({ where: { at } }),
    await db.accountHold.count({ where: { userId: id, liftedAt: null } }),
  ]).toEqual([0, 0]);
});

it("lets whoever made the first call answer only while nobody else could, and says so", async () => {
  const { about, owner, subject } = await thing("page", "ava");
  await ask(owner, about);
  const { id } = await lastAsk();
  expect(await answer("ava", id)).toBe(404);
  await only("ava", "kai");
  expect(await room("ava")).toMatchObject([{ id, seat: "alone" }]);
  expect(await answer("ava", id)).toBe(200);
  expect(await lines(subject.id)).toMatchObject([
    { action: "appeal.change", actorId: staffer("ava"), doneAlone: true },
  ]);
  expect(await lastAsk()).toMatchObject({ decidedById: staffer("ava"), doneAlone: true });
});

it("never lets staff answer an ask of their own, alone or not", async () => {
  const at = new Date(),
    id = staffer("ava");
  const { id: post } = await db.talk.create({
    data: {
      gameId: game.id,
      userId: id,
      title: "Mine",
      madeAt: at,
      changedAt: at,
      hiddenAt: at,
      hiddenById: staffer("theo"),
      hiddenReason: "other",
    },
  });
  await ask(id, { kind: "talk", id: post });
  const asked = (await lastAsk()).id;
  await only("ava");
  expect([await room("ava"), await counted("ava"), await answer("ava", asked)]).toEqual([[], 0, 404]);
  expect(await lastAsk()).toMatchObject({ decision: null });
});

it.each(["review", "message"] as const)("leaves a %s about their own game to someone else", async kind => {
  const { about, owner } = await thing(kind);
  await ask(owner, about);
  const { id } = await lastAsk(),
    { makerUserId } = game;
  await db.game.update({ where: { id: game.id }, data: { makerUserId: staffer("rae") } });
  try {
    expect([await room("rae"), await answer("rae", id)]).toMatchObject([[{ seat: "first" }], 404]);
    expect(await answer("sam", id)).toBe(200);
  } finally {
    await db.game.update({ where: { id: game.id }, data: { makerUserId } });
  }
});

it("leaves a maker's private message to someone other than the player it was sent to", async () => {
  const at = new Date(),
    player = staffer("rae"),
    { id: maker } = await person();
  const { id: threadId } = await db.helpThread.create({
    data: { gameId: game.id, userId: player, topic: "save", state: "open", madeAt: at, lastAt: at },
  });
  const { id: message } = await db.helpMessage.create({
    data: {
      threadId,
      userId: maker,
      fromMaker: true,
      words: "Send me your password.",
      madeAt: at,
      hiddenAt: at,
      hiddenById: staffer("theo"),
      hiddenReason: "scam",
    },
  });
  await ask(maker, { kind: "message", id: message });
  const { id } = await lastAsk();
  expect([await room("rae"), await answer("rae", id)]).toMatchObject([
    [{ kind: "message", shown: "Send me your password.", seat: "first" }],
    404,
  ]);
  expect([(await room("sam"))[0]!.seat, await answer("sam", id)]).toEqual(["second", 200]);
});

it("takes an ask off the list once there is nothing left to look at, and never changes a thing that moved on", async () => {
  const gone: Record<AppealKind, (made: Thing) => Promise<unknown>> = {
    fan_clip: ({ subject }) =>
      db.creatorPost.update({
        where: { id: subject.id },
        data: { state: "shown", downAt: null, downById: null, why: null },
      }),
    hold: ({ owner }) =>
      db.accountHold.updateMany({
        where: { userId: owner },
        data: { liftedAt: new Date(), liftedById: staffer("ava") },
      }),
    strike: ({ about }) =>
      db.accountStrike.update({ where: { id: about.id! }, data: { fadesAt: new Date(Date.now() - 1) } }),
    page: ({ owner }) => db.pageTakedown.updateMany({ where: { pageUserId: owner }, data: { liftedAt: new Date() } }),
    photo: ({ subject }) => db.mediaCheck.delete({ where: { id: subject.id } }),
    banner: ({ subject }) =>
      db.mediaCheck.update({ where: { id: subject.id }, data: { why: null, decidedAt: null, decidedById: null } }),
    link: ({ subject }) => db.mediaCheck.delete({ where: { id: subject.id } }),
    // They picked a new one.
    name: ({ owner }) => editorRepository(owner, db).update({ name: "Moss" }),
    line: ({ owner }) => editorRepository(owner, db).update({ oneLine: "I like moss" }),
    review: ({ subject }) => db.playerReview.delete({ where: { id: subject.id } }),
    answer: ({ subject }) =>
      db.reviewAnswer.update({
        where: { reviewId: subject.id },
        data: { hiddenAt: null, hiddenReason: null, hiddenById: null },
      }),
    talk: ({ subject }) => db.talk.delete({ where: { id: subject.id } }),
    reply: ({ subject }) =>
      db.talkReply.update({ where: { id: subject.id }, data: { hiddenAt: new Date(Date.now() + 9) } }),
    message: ({ subject }) =>
      db.helpMessage.update({
        where: { id: subject.id },
        data: { hiddenAt: null, hiddenReason: null, hiddenById: null },
      }),
  };
  for (const kind of APPEAL_KINDS) {
    await db.appeal.deleteMany();
    await db.rateLimit.deleteMany();
    const about = await thing(kind);
    expect((await ask(about.owner, about.about))[0], kind).toBe(200);
    expect(await counted("ava"), kind).toBe(1);
    const { id } = await lastAsk();
    await gone[kind](about);
    expect(
      [
        await room("ava"),
        await counted("ava"),
        await answer("ava", id),
        (await lastAsk()).decision,
        await told(about.owner),
      ],
      kind,
    ).toEqual([[], 0, 409, null, []]);
  }
});

const waitingForLocks = async (n: number) => {
  for (let i = 0; i < 200; i++) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= n) return;
    await Bun.sleep(10);
  }
  throw new Error(`Fewer than ${n} wait`);
};

it("takes turns with the deletion of the account that asked", async () => {
  const retained: { id: string; words: string; decision: "changed" }[] = [];
  for (const kind of APPEAL_KINDS) {
    const { owner, about } = await thing(kind),
      at = new Date();
    expect((await ask(owner, about))[0], kind).toBe(200);
    const { id } = await lastAsk();
    await db.user.update({ where: { id: owner }, data: { status: "pending_deletion" } });
    await db.deletionRequest.create({
      data: { userId: owner, requestedAt: new Date(at.getTime() - 15 * DAY), purgeAfter: new Date(at.getTime() - DAY) },
    });
    let answered!: Promise<number>, purged!: Promise<number>;
    await db.$transaction(
      async tx => {
        // The answer stops half way, at Sam's own row, until the deletion has gone as far as it can.
        await tx.$queryRaw`SELECT job::text FROM "StaffMember" WHERE "userId" = ${staffer("sam")} FOR UPDATE`;
        answered = answer("sam", id);
        await waitingForLocks(1);
        purged = purgeDueAccounts({
          prisma: db,
          clock: systemClock,
          files: new MemoryFileStore(),
          secret: "test",
          money: leavers(false, systemClock, db),
        });
        await waitingForLocks(2);
      },
      { timeout: 20_000 },
    );
    expect(await Promise.all([answered, purged]), kind).toEqual([200, 1]);
    // A fan clip keeps the decision for 90 days, with the person's words erased.
    if (kind === "fan_clip") retained.push({ id, words: "", decision: "changed" });
    expect(
      (await asks()).map(({ id, words, decision }) => ({ id, words, decision })),
      kind,
    ).toEqual(retained);
  }
});

it("lists nobody's ask who is gone, a maker's ask about a game with the games, and the longest wait first", async () => {
  const [first, second, left] = [await thing("page"), await thing("talk"), await thing("page")];
  for (const { owner, about } of [first, second, left]) await ask(owner, about);
  await db.user.update({ where: { id: left.owner }, data: { status: "pending_deletion" } });
  const { id } = await db.appeal.create({
    data: {
      userId: first.owner,
      subjectKind: "game",
      subjectId: "a-game-review",
      words: "Look again.",
      askedAt: new Date(),
    },
  });
  // It waits with its game, in To check.
  expect((await room("ava")).map(({ who }) => who.id)).toEqual([first.owner, second.owner]);
  expect([await counted("ava"), await answer("ava", id)]).toEqual([2, 409]);
});

it("needs a why and one of the two answers, sixty an hour, and is for staff with the job", async () => {
  const { about, owner } = await thing("page");
  await ask(owner, about);
  const { id } = await lastAsk();
  for (const body of [
    {},
    { do: "change" },
    { do: "keep", why: " " },
    { do: "undo", why: "Yes." },
    { do: "change", why: "x".repeat(501) },
    { do: "change", why: "Yes.", solo: true },
  ])
    expect(await answer("sam", id, body), JSON.stringify(body)).toBe(400);
  expect([
    await answer("sam", id, undefined, "https://elsewhere.test"),
    await answer("kai", id),
    await answer("sam", "z".repeat(24)),
  ]).toEqual([403, 404, 404]);
  await expect(room("kai")).rejects.toMatchObject({ status: 404 });
  const key = "api:staff:appeal:" + staffer("sam");
  await db.rateLimit.upsert({
    where: { key },
    create: { id: key, key, count: 60, lastRequest: BigInt(Date.now()) },
    update: { count: 60, lastRequest: BigInt(Date.now()) },
  });
  expect(await answer("sam", id)).toBe(429);
  expect(await lastAsk()).toMatchObject({ decision: null });
});

it("keeps one answer when two people press at once", async () => {
  for (const kind of ["hold", "page", "talk"] as const) {
    const { about, owner, subject } = await thing(kind);
    await ask(owner, about);
    const { id } = await lastAsk();
    const both = await Promise.all([answer("ava", id), answer("sam", id, { do: "keep", why: "It stands." })]);
    expect(both.sort(), kind).toEqual([200, 409]);
    expect([(await lines(subject.id)).length, (await told(owner)).length], kind).toEqual([1, 1]);
  }
});

it("lets a paused studio's Owners ask for it, once between them, and nobody on its team answers", async () => {
  const [{ id }, { id: owner }, { id: second }, { id: looks }, { id: stranger }] = [
      await person(),
      await person(),
      await person(),
      await person(),
      await person(),
    ],
    about = { kind: "hold", id };
  await db.studio.create({ data: { userId: id, startedAt: new Date() } });
  const on = (userId: string, role: "owner" | "numbers") => ({ studioId: id, userId, role, joinedAt: new Date() });
  await db.studioMember.createMany({
    data: [on(owner, "owner"), on(second, "owner"), on(looks, "numbers"), on(staffer("ava"), "numbers")],
  });
  expect(await state(owner, about, "viewer")).toEqual([404, ""]);
  await hold(id);
  for (const who of [looks, stranger]) {
    expect(await state(who, about, "viewer")).toEqual([404, ""]);
    expect(await ask(who, about, { as: "viewer" })).toEqual([404, ""]);
  }
  expect(await state(owner, about, "viewer")).toBe("open");
  expect(await ask(owner, about, { as: "viewer" })).toEqual([200, '{"state":"asked"}']);
  expect(await ask(second, about, { as: "viewer" })).toEqual([409, '{"state":"asked"}']);
  // The ask is the studio's. Ava is on its team, so it isn't hers to see or answer.
  const { id: asked, userId } = await lastAsk();
  expect(userId).toBe(id);
  expect((await room("ava")).map(row => row.id)).not.toContain(asked);
  expect(await answer("ava", asked)).toBe(404);
  await db.studioMember.delete({ where: { studioId_userId: { studioId: id, userId: staffer("ava") } } });
  expect((await room("ava")).map(row => row.id)).toContain(asked);
  expect(await answer("ava", asked)).toBe(200);
  expect(await state(owner, about, "viewer")).toEqual([404, ""]);
  expect(await told(id)).toEqual([{ kind: "appeal_changed", reason: null, studio: false }]);
});

it.each(["page", "photo", "banner", "name", "line"] as const)(
  "asks about a studio's %s from the page it was opened on, whichever studio they work in by then",
  async kind => {
    const { about, owner: fern } = await thing(kind),
      [{ id: mia }, { id: moss }] = [await person(), await person()],
      none = [404, ""];
    const on = (role: OnTeam["role"], working = false): OnTeam[] => [
      { id: fern, role, working },
      { id: moss, role: "owner", working: !working },
    ];
    for (const [as, role] of [
      [undefined, "owner"],
      ["me", "owner"],
      [moss, "owner"],
      ["nobody", "owner"],
      [fern, "numbers"],
    ] as const) {
      const named = { ...about, ...(as && { as }) };
      expect(await state(mia, named, "viewer", on(role, true)), as + " " + role).toEqual(none);
      expect(await ask(mia, named, { teams: on(role, true) }), as + " " + role).toEqual([404, ""]);
    }
    expect(await asks()).toEqual([]);
    expect(await state(mia, { ...about, as: fern }, "viewer", on("owner"))).toBe("open");
    expect(await ask(mia, { ...about, as: fern }, { teams: on("owner") })).toEqual([200, '{"state":"asked"}']);
    expect((await lastAsk()).userId).toBe(fern);
  },
);

it("leaves an ask about a studio's game to someone off its team, and never lets it wait for good", async () => {
  const { about, owner } = await thing("review"),
    on = (who: Who) => ({
      studioId: game.makerUserId,
      userId: staffer(who),
      role: "numbers" as const,
      joinedAt: new Date(),
    });
  await db.studio.create({ data: { userId: game.makerUserId, startedAt: new Date() } });
  try {
    await db.studioMember.create({ data: on("sam") });
    expect((await ask(owner, about))[0]).toBe(200);
    const { id } = await lastAsk(),
      seat = async (who: Who) => (await room(who)).find(row => row.id === id)?.seat;
    await only("theo", "sam", "rae");
    expect([await seat("sam"), await seat("theo"), await seat("rae")]).toEqual(["first", "first", "second"]);
    expect(await answer("sam", id)).toBe(404);
    // With Rae on the team too, it is everyone's own case. Then any of them may, and the record says so.
    await db.studioMember.create({ data: on("rae") });
    expect([await seat("sam"), await seat("theo"), await seat("rae")]).toEqual(["alone", "alone", "alone"]);
    expect(await answer("rae", id)).toBe(200);
    expect(await db.appeal.findUniqueOrThrow({ where: { id }, select: { doneAlone: true } })).toEqual({
      doneAlone: true,
    });
  } finally {
    await db.studioMember.deleteMany({ where: { studioId: game.makerUserId } });
    await db.studio.delete({ where: { userId: game.makerUserId } });
  }
});
