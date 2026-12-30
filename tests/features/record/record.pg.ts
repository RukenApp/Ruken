import { afterEach, beforeEach, expect, it } from "bun:test";
import pg from "pg";
import {
  aiBudget,
  answerSpotCheck,
  appendRecord,
  disagreeRate,
  findingsOf,
  findingsOn,
  recordAiCall,
  recordLines,
  setAiLimit,
  spotChecks,
  tell,
  unanswered,
  type FreeAiCall,
  type NewAiCall,
  type NewLine,
  type Press,
  type See,
} from "../../../src/features/record/record.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { spendOn } from "../../support/ai-spend.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
let db: TestDatabase["prisma"];
const handle = databasePerRequest(
  () => db,
  () => {},
);
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
// A Tuesday. The last full Chicago week is Monday 14 to Monday 21 December, each at 06:00 UTC.
const now = new Date("2026-12-22T12:00:00Z");
const minutes = (count: number) => new Date(now.getTime() + count * 60_000);
const press: Press = { actorId: "checker", job: "checker", why: "Copied", doneAlone: false };
const line = (over: Partial<NewLine> = {}) =>
  ({
    actor: "person",
    ...press,
    at: now,
    action: "report.page.take_down",
    room: "reports",
    subjectKind: "page",
    subjectId: "member",
    ...over,
  }) as NewLine;
const free = (over: object = {}) =>
  ({
    at: now,
    port: "decisions",
    adapter: "fake",
    purpose: "report",
    verdict: "no",
    sure: 72,
    subjectKind: "page",
    subjectId: "member",
    ...over,
  }) as FreeAiCall;
const call = (over: object = {}) => ({ ...free(), costMicros: 0, ...over }) as NewAiCall;
const write = (...lines: NewLine[]) =>
  db.$transaction(async tx => {
    for (const each of lines) await appendRecord(tx, each);
  });
const ask = (...calls: NewAiCall[]) =>
  db.$transaction(async tx => {
    const ids: string[] = [];
    for (const each of calls) ids.push(await spendOn(tx, each));
    return ids;
  });
const counts = async () => [
  await db.staffRecord.count(),
  await db.aiCall.count(),
  await db.moderationNotice.count(),
  await db.staffNote.count(),
];

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await db.user.createMany({
    data: ["checker", "lead", "member"].map(id => ({ id, name: "Name of " + id, email: id + "@example.test" })),
  });
}, 60_000);
afterEach(async () => {
  await database?.stop();
});

it("commits a line, an AI call and a notice with the press, and leaves none when the press rolls back", async () => {
  const decide = (fail: boolean) =>
    db.$transaction(async tx => {
      await tx.staffNote.create({
        data: { subjectKind: "page", subjectId: "member", words: "Down", byId: "checker", at: now },
      });
      const aiCallId = await recordAiCall(tx, free());
      await appendRecord(tx, line({ aiCallId, detail: { reports: 3 } }));
      await tell(tx, { userId: "member", kind: "page_taken_down", reason: "copied", at: now });
      if (fail) throw new Error("the press failed");
    });
  await expect(decide(true)).rejects.toThrow("the press failed");
  expect(await counts()).toEqual([0, 0, 0, 0]);
  await decide(false);
  expect(await counts()).toEqual([1, 1, 1, 1]);
  const { id: aiCallId } = await db.aiCall.findFirstOrThrow();
  expect(await db.staffRecord.findFirst({ omit: { id: true } })).toEqual({
    at: now,
    actor: "person",
    actorId: "checker",
    job: "checker",
    action: "report.page.take_down",
    room: "reports",
    subjectKind: "page",
    subjectId: "member",
    why: "Copied",
    doneAlone: false,
    aiCallId,
    detail: { reports: 3 },
  });
  expect(await db.moderationNotice.findFirst({ omit: { id: true } })).toEqual({
    userId: "member",
    kind: "page_taken_down",
    studio: false,
    reason: "copied",
    at: now,
  });
});

it("rolls the press back when its line, its AI call or its notice is refused", async () => {
  const refused: [string, (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<unknown>][] = [
    ["a personal detail", tx => appendRecord(tx, line({ detail: { to: "+13125550101" } }))],
    ["an action of the wrong shape", tx => appendRecord(tx, line({ action: "Take down" }))],
    ["a why of 501", tx => appendRecord(tx, line({ why: "a".repeat(501) }))],
    [
      "a detail over 2,048 bytes",
      tx =>
        appendRecord(
          tx,
          line({
            detail: Object.fromEntries(Array.from({ length: 40 }, (_, n) => ["k" + n, "a".repeat(60)])),
          }),
        ),
    ],
    ["a person with no id", tx => appendRecord(tx, line({ actorId: undefined }))],
    ["a sure of 101", tx => recordAiCall(tx, free({ sure: 101 }))],
    ["a cost below 0", tx => spendOn(tx, call({ costMicros: -1 }))],
    ["a question of 2,001", tx => recordAiCall(tx, free({ port: "writer", question: "a".repeat(2001) }))],
    ["an answer of 8,001", tx => recordAiCall(tx, free({ answer: "a".repeat(8001) }))],
    [
      "a reason that is an id",
      tx => tell(tx, { userId: "member", kind: "strike", reason: "ck12345678901234567890ab", at: now }),
    ],
    ["a notice to nobody", tx => tell(tx, { userId: "nobody", kind: "strike", at: now })],
  ];
  for (const [what, writing] of refused) {
    await expect(
      db.$transaction(async tx => {
        await tx.staffNote.create({
          data: { subjectKind: "page", subjectId: "member", words: "Down", byId: "checker", at: now },
        });
        await writing(tx);
      }),
      what,
    ).rejects.toThrow();
    expect(await counts(), what).toEqual([0, 0, 0, 0]);
  }
});

it("shows every line to one who may see them all, and only their own to anyone else", () =>
  inside(async () => {
    await write(line(), line({ actorId: "lead", at: minutes(1), subjectKind: "account", subjectId: "checker" }), {
      actor: "system",
      at: minutes(2),
      action: "switch.off",
      room: "set_up",
      subjectKind: "switch",
      subjectId: "ai_auto_hide",
    });
    const every = await recordLines({ see: "every" });
    expect(
      every!.lines.map(({ actor, actorId, actorName, subjectName }) => [actor, actorId, actorName, subjectName]),
    ).toEqual([
      ["system", null, null, null],
      ["person", "lead", "Name of lead", "Name of checker"],
      ["person", "checker", "Name of checker", "Name of member"],
    ]);
    for (const ask of [{}, { show: "presses" }, { search: "checker" }, { search: "report" }] as const) {
      const own = (await recordLines({ see: { own: "checker" }, ...ask }))!.lines;
      expect(
        own.every(({ actorId }) => actorId === "checker"),
        JSON.stringify(ask),
      ).toBe(true);
    }
    expect((await recordLines({ see: { own: "checker" } }))!.lines).toHaveLength(1);
    expect((await recordLines({ see: { own: "member" } }))!.lines).toEqual([]);
  }));

it("names nobody who has left, and still shows their lines", () =>
  inside(async () => {
    await write(line());
    await db.user.update({ where: { id: "checker" }, data: { status: "deleted", name: "Deleted" } });
    await db.user.update({ where: { id: "member" }, data: { status: "pending_deletion" } });
    expect((await recordLines({ see: "every" }))!.lines).toMatchObject([
      { actorId: "checker", actorName: null, subjectId: "member", subjectName: "Name of member" },
    ]);
  }));

it("sorts lines into the four chips and finds them by action, person and subject", () =>
  inside(async () => {
    const actions = [
      "report.page.take_down",
      "account.open",
      "account.miss",
      "account.details",
      "account.whose",
      "report.post.open",
      "account.strike",
      "sign_in",
      "sign_in.wrong_code",
      "signing.other",
    ];
    await write(...actions.map((action, n) => line({ action, at: minutes(n) })), {
      actor: "ai",
      at: minutes(actions.length),
      action: "post.hide",
      room: "held",
      subjectKind: "review",
      subjectId: "seed_review",
    });
    const found = async (ask: object) =>
      (await recordLines({ see: "every", ...ask }))!.lines.map(({ action }) => action).reverse();
    expect(await found({ show: "presses" })).toEqual(["report.page.take_down", "account.strike", "signing.other"]);
    expect(await found({ show: "look_ups" })).toEqual([
      "account.open",
      "account.miss",
      "account.details",
      "account.whose",
      "report.post.open",
    ]);
    expect(await found({ show: "sign_ins" })).toEqual(["sign_in", "sign_in.wrong_code"]);
    expect(await found({ show: "ai" })).toEqual(["post.hide"]);
    const any = (sought: object) => ({ any: sought });
    expect(await found(any({ actions: ["account.open", "account.strike"] }))).toEqual([
      "account.open",
      "account.strike",
    ]);
    expect(await found(any({ kinds: ["review"] }))).toEqual(["post.hide"]);
    expect(await found(any({ subjects: [{ kind: "review", id: "seed_review" }], actions: ["sign_in"] }))).toEqual([
      "sign_in",
      "post.hide",
    ]);
    expect(await found(any({ subjects: [{ kind: "talk", id: "seed_review" }] }))).toEqual([]);
    expect(await found(any({ actors: ["checker"] }))).toEqual(actions);
    expect(await found({ show: "look_ups", ...any({ actions: ["account.strike"] }) })).toEqual([]);
    // A search that came to nothing finds nothing, and never everything.
    expect(await found(any({}))).toEqual([]);
  }));

it("answers 50 at a time, newest first, with no line lost or repeated on a shared moment", () =>
  inside(async () => {
    await write(...Array.from({ length: 120 }, (_, n) => line({ at: minutes(Math.floor(n / 40)) })));
    const seen: string[] = [],
      sizes: number[] = [],
      times: string[] = [];
    let cursor: string | null = null;
    do {
      const page: NonNullable<Awaited<ReturnType<typeof recordLines>>> = (await recordLines({ see: "every", cursor }))!;
      seen.push(...page.lines.map(({ id }) => id));
      times.push(...page.lines.map(({ at }) => at));
      sizes.push(page.lines.length);
      cursor = page.next;
    } while (cursor);
    expect(sizes).toEqual([50, 50, 20]);
    expect(new Set(seen).size).toBe(120);
    expect(times).toEqual([...times].sort().reverse());
    const { next } = (await recordLines({ see: "every" }))!;
    for (const bad of ["", "x", "!", next + "A", btoa("nope/id")])
      expect(await recordLines({ see: "every", cursor: bad }), bad).toBeNull();
  }));

const answer = (aiCallId: string, at: Date, agreed = false) =>
  db.$transaction(tx => answerSpotCheck(tx, { aiCallId, checkedById: "lead", agreed, seed: "seed", now: at }));

it("picks five of last week's quick calls by the seed, and new calls change nothing", () =>
  inside(async () => {
    const from = new Date("2026-12-14T06:00:00Z"),
      last = new Date("2026-12-21T05:59:59.999Z");
    await ask(
      call({ at: new Date(from.getTime() - 1) }),
      call({ at: new Date(last.getTime() + 1) }),
      call(),
      call({ at: from, port: "pictures" }),
      call({ at: from, port: "writer", purpose: "ask" }),
      call({ at: from, verdict: undefined, sure: undefined }),
    );
    expect(await spotChecks("seed", now)).toEqual([]);
    const ids = await ask(call({ at: from }), call({ at: last }));
    expect((await spotChecks("seed", now)).map(({ id }) => id).sort()).toEqual([...ids].sort());
    ids.push(...(await ask(...Array.from({ length: 10 }, () => call({ at: from })))));
    const five = await spotChecks("seed", now);
    const order = five.map(({ id }) => id);
    expect(new Set(order).size).toBe(5);
    expect(five.every(({ id, agreed }) => ids.includes(id) && agreed === null)).toBe(true);
    expect((await spotChecks("another", now)).map(({ id }) => id)).not.toEqual(order);

    expect(
      await answer(
        ids.find(id => !order.includes(id))!,
        now,
      ),
    ).toBe(404);
    expect(await answer("missing", now)).toBe(404);
    // One a day from the week's first moment to its last, with new calls before each.
    const days = [
      "2026-12-21T06:00:00Z",
      "2026-12-22T12:00:00Z",
      "2026-12-24T12:00:00Z",
      "2026-12-26T12:00:00Z",
      "2026-12-28T05:59:59Z",
    ];
    for (const [n, day] of days.entries()) {
      const at = new Date(day);
      await ask(...Array.from({ length: 40 }, () => call({ at })));
      expect(await spotChecks("seed", at)).toMatchObject(
        order.map((id, place) => ({ id, agreed: place < n ? true : null })),
      );
      expect(await answer(order[n]!, at, true)).toEqual({ agreed: true });
    }
    expect(await disagreeRate()).toEqual({ checked: 5, disagreed: 0 });
    // The next week has its own five.
    const next = await spotChecks("seed", new Date("2026-12-28T06:00:00Z"));
    expect(next).toHaveLength(5);
    expect(next.some(({ id }) => ids.includes(id))).toBe(false);
  }));

it("keeps one answer for a call, and none when the press rolls back", () =>
  inside(async () => {
    const [id] = await ask(call({ at: new Date("2026-12-16T12:00:00Z") }));
    await expect(
      db.$transaction(async tx => {
        await answerSpotCheck(tx, { aiCallId: id!, checkedById: "lead", agreed: true, seed: "seed", now });
        throw new Error("the press failed");
      }),
    ).rejects.toThrow("the press failed");
    expect(await db.aiSpotCheck.count()).toBe(0);
    const both = await Promise.all([answer(id!, now), answer(id!, now)]);
    expect(both).toContainEqual({ agreed: false });
    expect(both).toContain(409);
    expect(await answer(id!, now, true)).toBe(409);
    expect(await db.aiSpotCheck.findMany()).toEqual([
      { aiCallId: id!, week: new Date("2026-12-14"), checkedById: "lead", agreed: false, at: now },
    ]);
  }));

it("starts and ends the week at Chicago midnight when the clocks change", () =>
  inside(async () => {
    // Summer time ends on Sunday 1 November 2026, so that week starts at 05:00 UTC and ends at 06:00.
    const inWeek = ["2026-10-26T05:00:00Z", "2026-11-02T05:59:59Z"],
      outside = ["2026-10-26T04:59:59Z", "2026-11-02T06:00:00Z"];
    const ids = await ask(...inWeek.map(at => call({ at: new Date(at) })));
    await ask(...outside.map(at => call({ at: new Date(at) })));
    expect((await spotChecks("seed", new Date("2026-11-04T12:00:00Z"))).map(({ id }) => id).sort()).toEqual(ids.sort());
  }));

it("counts how often people disagreed over the last 60 checks", () =>
  inside(async () => {
    const ids = await ask(...Array.from({ length: 61 }, () => call()));
    await db.aiSpotCheck.createMany({
      data: ids.map((aiCallId, n) => ({
        aiCallId,
        week: new Date("2026-12-21"),
        checkedById: "lead",
        agreed: n > 1,
        at: minutes(n),
      })),
    });
    expect(await disagreeRate()).toEqual({ checked: 60, disagreed: 1 });
  }));

const setLimit = (limitMicros: number, at = now) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "lead", now: at }));

it("holds each Chicago month to its own spend, and is 0 until a limit is set", () =>
  inside(async () => {
    expect(await aiBudget(now)).toEqual({ limitMicros: 0, spentMicros: 0 });
    await setLimit(100);
    await Promise.all([ask(call({ costMicros: 60 })), ask(call({ costMicros: 30 }))]);
    expect(await aiBudget(now)).toEqual({ limitMicros: 100, spentMicros: 90 });
    await expect(
      db.$transaction(async tx => {
        await spendOn(tx, call({ costMicros: 10 }));
        throw new Error("the call failed");
      }),
    ).rejects.toThrow("the call failed");
    expect((await aiBudget(now)).spentMicros).toBe(90);
    await ask(call({ costMicros: 10 }));
    expect((await aiBudget(now)).spentMicros).toBe(100);
    await setLimit(500);
    expect(await aiBudget(now)).toEqual({ limitMicros: 500, spentMicros: 100 });
    expect((await aiBudget(new Date("2026-11-30T12:00:00Z"))).limitMicros).toBe(0);
  }));

it("carries the limit into a new month, where the first costs make its row", () =>
  inside(async () => {
    await setLimit(500, new Date("2026-10-10T12:00:00Z"));
    await ask(call({ at: new Date("2026-10-10T12:00:00Z"), costMicros: 500 }));
    // Midnight in Chicago is 06:00 UTC in winter. A month was skipped.
    const before = new Date("2027-01-01T05:59:59Z"),
      after = new Date("2027-01-01T06:00:00Z");
    expect(await aiBudget(after)).toEqual({ limitMicros: 500, spentMicros: 0 });
    await Promise.all(Array.from({ length: 6 }, () => ask(call({ at: after, costMicros: 7 }))));
    expect(await aiBudget(after)).toEqual({ limitMicros: 500, spentMicros: 42 });
    expect((await aiBudget(before)).spentMicros).toBe(0);
    expect(await db.aiBudget.findUnique({ where: { month: new Date("2027-01-01") } })).toMatchObject({
      changedById: "lead",
      changedAt: new Date("2026-10-10T12:00:00Z"),
    });
    await setLimit(40, after);
    expect(await aiBudget(after)).toEqual({ limitMicros: 40, spentMicros: 42 });
    // Setting a limit in a month whose first cost comes at the same moment keeps both.
    const february = new Date("2027-02-02T12:00:00Z");
    await Promise.all([setLimit(900, february), ask(call({ at: february, costMicros: 5 }))]);
    expect(await aiBudget(february)).toEqual({ limitMicros: 900, spentMicros: 5 });
  }));

it("counts a cost even when no limit was ever set", () =>
  inside(async () => {
    await ask(call({ costMicros: 5 }));
    expect(await aiBudget(now)).toEqual({ limitMicros: 0, spentMicros: 5 });
  }));

it("shows one subject's lines, and still only a person's own to them", () =>
  inside(async () => {
    await write(
      line(),
      line({ actorId: "lead", at: minutes(1) }),
      line({ subjectId: "member2" }),
      line({ subjectKind: "account" }),
    );
    const about = { kind: "page", id: "member" };
    const found = async (ask: object) =>
      (await recordLines({ see: "every", about, ...ask }))!.lines.map(({ actorId }) => actorId);
    expect(await found({})).toEqual(["lead", "checker"]);
    expect(await found({ see: { own: "checker" } })).toEqual(["checker"]);
    expect(await found({ see: { own: "member" } })).toEqual([]);
    expect(await found({ show: "look_ups" })).toEqual([]);
    for (const bad of [{ kind: "page" }, { id: "member" }, { kind: "", id: "member" }, { kind: "page", id: "" }])
      await expect(recordLines({ see: "every", about: bad as typeof about }), JSON.stringify(bad)).rejects.toThrow(
        "missing",
      );
  }));

it("shows nobody's lines when whose to show is missing", () =>
  inside(async () => {
    await write(line());
    for (const see of [{ own: undefined }, { own: null }, { own: "" }, {}, undefined, null] as unknown as See[]) {
      await expect(recordLines({ see }), JSON.stringify(see)).rejects.toThrow();
    }
  }));

it("reads a deep page and one subject from their indexes, not every newer line", async () => {
  await db.$executeRaw`INSERT INTO "StaffRecord" (id, at, actor, "actorId", action, room, "subjectKind", "subjectId")
    SELECT 'line' || n, ${now}::timestamptz - n * interval '1 minute', 'person', 'checker', 'account.open', 'find', 'account', 'member' || n % 500
    FROM generate_series(1, 20000) n`;
  await db.$executeRaw`ANALYZE`;
  const seen: { query: string; params: string }[] = [];
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const logged = new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.url }),
    log: [{ emit: "event", level: "query" }],
  });
  logged.$on("query", event => {
    seen.push(event);
  });
  const place = { at: minutes(-19_000), id: "zzz" };
  const cursor = btoa(place.at.toISOString() + "/" + place.id).replace(/=+$/, "");
  try {
    await databasePerRequest(
      () => logged as unknown as typeof db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        expect((await recordLines({ see: "every", cursor }))!.lines[0]!.id).toBe("line19000");
        expect((await recordLines({ see: "every", about: { kind: "account", id: "member7" } }))!.lines).toHaveLength(
          40,
        );
        expect(
          (await recordLines({
            see: "every",
            any: { actions: ["game.let_in"], actors: ["nobody"], subjects: [{ kind: "account", id: "member7" }] },
          }))!.lines,
        ).toHaveLength(40);
        // Nothing to look for asks the database nothing.
        expect((await recordLines({ see: "every", any: {} }))!.lines).toEqual([]);
        return new Response();
      },
    });
  } finally {
    await logged.$disconnect();
  }
  const reads = seen.filter(({ query }) => /FROM "public"\."StaffRecord"/.test(query));
  expect(reads).toHaveLength(3);
  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  try {
    for (const { query, params } of reads) {
      const { rows } = await client.query("EXPLAIN (ANALYZE, FORMAT JSON) " + query, JSON.parse(params));
      const plan = JSON.stringify(rows[0]["QUERY PLAN"]);
      expect(plan).toContain("Index");
      const dropped = [...plan.matchAll(/"Rows Removed by [^"]+":(\d+)/g)].reduce(
        (sum, [, count]) => sum + Number(count),
        0,
      );
      expect(dropped, plan).toBeLessThan(100);
    }
  } finally {
    await client.end();
  }
}, 30_000);

it("answers the newest quick call on each thing, for each purpose, and what any call answered by its id", () =>
  inside(async () => {
    const [old, last, other] = await ask(
      call({ at: minutes(-9), sure: 10 }),
      call({ sure: 97, answer: "scam" }),
      call({ purpose: "game", verdict: "fine" }),
    );
    const [picture, off] = await ask(
      call({ port: "pictures", purpose: "photo", at: minutes(5) }),
      call({ port: "pictures", adapter: "off", verdict: "unsure", sure: 0 }),
    );
    const on = (over: object = {}) => ({ kind: "page", id: "member", purpose: "report", ...over });
    const found = await findingsOn([on(), on({ id: "nobody" })]);
    expect(found.find(({ purpose }) => purpose === "report")).toEqual({
      callId: last!,
      at: now,
      ...on(),
      verdict: "no",
      sure: 97,
      saw: "scam",
    });
    expect(found.map(({ callId }) => callId).filter(id => [old, picture, off].includes(id))).toEqual([]);
    expect((await findingsOn([on({ purpose: "game" })])).find(({ purpose }) => purpose === "game")?.callId).toBe(
      other!,
    );
    expect((await findingsOf([picture!, off!])).map(({ callId }) => callId)).toEqual([picture!]);
    expect([await findingsOn([]), await findingsOf([]), await unanswered([])]).toEqual([[], [], []]);
    // A later call that got no answer hides none of them.
    const late = await ask(call({ at: minutes(7), verdict: undefined, sure: undefined }));
    expect(await findingsOn([on()])).toEqual(found);
    expect(await findingsOf(late)).toEqual([]);
    expect(await unanswered([on()])).toEqual([{ at: minutes(7), ...on() }]);
  }));
