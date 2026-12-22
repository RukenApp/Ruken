import { afterEach, beforeEach, expect, it } from "bun:test";
import {
  aiBudget, aiCalls, answerSpotCheck, appendRecord, disagreeRate, recordAiCall, recordLines, setAiLimit, spotChecks, tell,
  type NewAiCall, type NewLine, type Press,
} from "../../../src/features/record/record.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
let db: TestDatabase["prisma"];
const handle = databasePerRequest(() => db, () => {});
const inside = async (work: () => Promise<void>) => handle({
  event: {} as never, resolve: async () => { await work(); return new Response(); },
});
// A Tuesday. The Chicago week starts on Monday 21 December at 06:00 UTC.
const now = new Date("2026-12-22T12:00:00Z");
const minutes = (count: number) => new Date(now.getTime() + count * 60_000);
const press: Press = { actorId: "checker", job: "checker", why: "Copied", doneAlone: false };
const line = (over: Partial<NewLine> = {}) => ({
  actor: "person", ...press, at: now, action: "report.page.take_down", room: "reports", subjectKind: "page", subjectId: "member", ...over,
}) as NewLine;
const call = (over: object = {}) => ({
  at: now, port: "decisions", adapter: "fake", purpose: "report", costMicros: 0, verdict: "no", sure: 72,
  subjectKind: "page", subjectId: "member", ...over,
}) as NewAiCall;
const write = (...lines: NewLine[]) => db.$transaction(async tx => { for (const each of lines) await appendRecord(tx, each); });
const ask = (...calls: NewAiCall[]) => db.$transaction(async tx => {
  const ids: string[] = [];
  for (const each of calls) ids.push(await recordAiCall(tx, each));
  return ids;
});
const counts = async () => [await db.staffRecord.count(), await db.aiCall.count(), await db.moderationNotice.count(), await db.staffNote.count()];

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await db.user.createMany({ data: ["checker", "lead", "member"].map(id => ({ id, name: "Name of " + id, email: id + "@example.test" })) });
}, 60_000);
afterEach(async () => { await database?.stop(); });

it("commits a line, an AI call and a notice with the press, and leaves none when the press rolls back", async () => {
  const decide = (fail: boolean) => db.$transaction(async tx => {
    await tx.staffNote.create({ data: { subjectKind: "page", subjectId: "member", words: "Down", byId: "checker", at: now } });
    const aiCallId = await recordAiCall(tx, call());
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
    at: now, actor: "person", actorId: "checker", job: "checker", action: "report.page.take_down", room: "reports",
    subjectKind: "page", subjectId: "member", why: "Copied", doneAlone: false, aiCallId, detail: { reports: 3 },
  });
  expect(await db.moderationNotice.findFirst({ omit: { id: true } }))
    .toEqual({ userId: "member", kind: "page_taken_down", studio: false, reason: "copied", at: now });
});

it("rolls the press back when its line, its AI call or its notice is refused", async () => {
  const refused: [string, (tx: Parameters<Parameters<typeof db.$transaction>[0]>[0]) => Promise<unknown>][] = [
    ["a personal detail", tx => appendRecord(tx, line({ detail: { to: "+13125550101" } }))],
    ["an action of the wrong shape", tx => appendRecord(tx, line({ action: "Take down" }))],
    ["a why of 501", tx => appendRecord(tx, line({ why: "a".repeat(501) }))],
    ["a detail over 2,048 bytes", tx => appendRecord(tx, line({
      detail: Object.fromEntries(Array.from({ length: 40 }, (_, n) => ["k" + n, "a".repeat(60)])) }))],
    ["a person with no id", tx => appendRecord(tx, line({ actorId: undefined }))],
    ["a sure of 101", tx => recordAiCall(tx, call({ sure: 101 }))],
    ["a cost below 0", tx => recordAiCall(tx, call({ costMicros: -1 }))],
    ["a question of 2,001", tx => recordAiCall(tx, call({ port: "writer", question: "a".repeat(2001) }))],
    ["an answer of 8,001", tx => recordAiCall(tx, call({ answer: "a".repeat(8001) }))],
    ["a reason that is an id", tx => tell(tx, { userId: "member", kind: "strike", reason: "ck12345678901234567890ab", at: now })],
    ["a notice to nobody", tx => tell(tx, { userId: "nobody", kind: "strike", at: now })],
  ];
  for (const [what, writing] of refused) {
    await expect(db.$transaction(async tx => {
      await tx.staffNote.create({ data: { subjectKind: "page", subjectId: "member", words: "Down", byId: "checker", at: now } });
      await writing(tx);
    }), what).rejects.toThrow();
    expect(await counts(), what).toEqual([0, 0, 0, 0]);
  }
});

it("shows every line to one who may see them all, and only their own to anyone else", () => inside(async () => {
  await write(line(), line({ actorId: "lead", at: minutes(1), subjectKind: "account", subjectId: "checker" }),
    { actor: "system", at: minutes(2), action: "switch.off", room: "set_up", subjectKind: "switch", subjectId: "ai_auto_hide" });
  await ask(call(), call({ port: "writer", purpose: "ask", askedById: "checker", question: "Who?", answer: "Nobody", at: minutes(1) }));
  const every = await recordLines({ see: "every" });
  expect(every!.lines.map(({ actor, actorId, actorName, subjectName }) => [actor, actorId, actorName, subjectName])).toEqual([
    ["system", null, null, null], ["person", "lead", "Name of lead", "Name of checker"], ["person", "checker", "Name of checker", "Name of member"],
  ]);
  for (const ask of [{}, { show: "presses" }, { search: "checker" }, { search: "report" }] as const) {
    const own = (await recordLines({ see: { own: "checker" }, ...ask }))!.lines;
    expect(own.every(({ actorId }) => actorId === "checker"), JSON.stringify(ask)).toBe(true);
  }
  expect((await recordLines({ see: { own: "checker" } }))!.lines).toHaveLength(1);
  expect((await recordLines({ see: { own: "member" } }))!.lines).toEqual([]);
  expect((await aiCalls({ see: "every" }))!.calls).toHaveLength(2);
  expect((await aiCalls({ see: { own: "checker" } }))!.calls).toMatchObject([
    { purpose: "ask", askedByName: "Name of checker", question: "Who?", answer: "Nobody", costMicros: 0 },
  ]);
}));

it("names nobody who has left, and still shows their lines", () => inside(async () => {
  await write(line());
  await db.user.update({ where: { id: "checker" }, data: { status: "deleted", name: "Deleted" } });
  await db.user.update({ where: { id: "member" }, data: { status: "pending_deletion" } });
  expect((await recordLines({ see: "every" }))!.lines).toMatchObject([
    { actorId: "checker", actorName: null, subjectId: "member", subjectName: "Name of member" },
  ]);
}));

it("sorts lines into the four chips and finds them by action and subject", () => inside(async () => {
  const actions = ["report.page.take_down", "account.open", "account.details", "account.strike", "sign_in", "sign_in.wrong_code", "signing.other"];
  await write(...actions.map((action, n) => line({ action, at: minutes(n) })),
    { actor: "ai", at: minutes(8), action: "post.hide", room: "held", subjectKind: "review", subjectId: "seed_review" });
  const found = async (ask: object) => (await recordLines({ see: "every", ...ask }))!.lines.map(({ action }) => action).reverse();
  expect(await found({ show: "presses" })).toEqual(["report.page.take_down", "account.strike", "signing.other"]);
  expect(await found({ show: "look_ups" })).toEqual(["account.open", "account.details"]);
  expect(await found({ show: "sign_ins" })).toEqual(["sign_in", "sign_in.wrong_code"]);
  expect(await found({ show: "ai" })).toEqual(["post.hide"]);
  expect(await found({ search: " ACCOUNT. " })).toEqual(["account.open", "account.details", "account.strike"]);
  expect(await found({ search: "seed_review" })).toEqual(["post.hide"]);
  expect(await found({ search: "review" })).toEqual(["post.hide"]);
  expect(await found({ show: "look_ups", search: "strike" })).toEqual([]);
  // LIKE's own signs are only characters.
  for (const search of ["%", "seed%", "sign_n", "\\"]) expect(await found({ search }), search).toEqual([]);
  expect(await found({ search: "  " })).toHaveLength(8);
}));

it("answers 50 at a time, newest first, with no line lost or repeated on a shared moment", () => inside(async () => {
  await write(...Array.from({ length: 120 }, (_, n) => line({ at: minutes(Math.floor(n / 40)) })));
  await ask(...Array.from({ length: 51 }, () => call()));
  const seen: string[] = [], sizes: number[] = [], times: string[] = [];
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
  const first = (await aiCalls({ see: "every" }))!;
  expect([first.calls.length, (await aiCalls({ see: "every", cursor: first.next }))!.calls.length]).toEqual([50, 1]);
  for (const bad of ["", "x", "!", first.next + "A", btoa("nope/id")]) {
    expect(await recordLines({ see: "every", cursor: bad }), bad).toBeNull();
    expect(await aiCalls({ see: "every", cursor: bad }), bad).toBeNull();
  }
}));

it("picks five of the week's quick calls by the seed, and keeps the checked ones", () => inside(async () => {
  const sunday = new Date("2026-12-21T05:59:59Z"), monday = new Date("2026-12-21T06:00:00Z");
  await ask(call({ at: sunday }), call({ port: "pictures" }), call({ port: "writer", purpose: "ask" }), call({ at: minutes(1) }));
  expect(await spotChecks("seed", now)).toEqual([]);
  const ids = await ask(...Array.from({ length: 12 }, () => call({ at: monday })));
  const five = await spotChecks("seed", now);
  expect(five).toHaveLength(5);
  expect(five.every(({ id, agreed }) => ids.includes(id) && agreed === null)).toBe(true);
  expect(await spotChecks("seed", now)).toEqual(five);
  expect((await spotChecks("another", now)).map(({ id }) => id)).not.toEqual(five.map(({ id }) => id));

  const answer = (aiCallId: string, agreed = false) => db.$transaction(tx =>
    answerSpotCheck(tx, { aiCallId, checkedById: "lead", agreed, seed: "seed", now }));
  const left = ids.find(id => !five.some(each => each.id === id))!;
  expect(await answer(left)).toBe(404);
  expect(await answer("missing")).toBe(404);
  const both = await Promise.all([answer(five[4]!.id), answer(five[4]!.id)]);
  expect(both).toContainEqual({ agreed: false });
  expect(both).toContain(409);
  expect(await answer(five[4]!.id, true)).toBe(409);
  expect(await db.aiSpotCheck.findMany()).toEqual([
    { aiCallId: five[4]!.id, week: new Date("2026-12-21"), checkedById: "lead", agreed: false, at: now },
  ]);
  await ask(...Array.from({ length: 20 }, () => call()));
  const after = await spotChecks("seed", now);
  expect(after).toHaveLength(5);
  expect(after[0]).toMatchObject({ id: five[4]!.id, agreed: false });
  expect(await disagreeRate()).toEqual({ checked: 1, disagreed: 1 });
  await expect(db.$transaction(async tx => {
    await answerSpotCheck(tx, { aiCallId: after[1]!.id, checkedById: "lead", agreed: true, seed: "seed", now });
    throw new Error("the press failed");
  })).rejects.toThrow("the press failed");
  expect(await disagreeRate()).toEqual({ checked: 1, disagreed: 1 });
}));

it("counts how often people disagreed over the last 60 checks", () => inside(async () => {
  const ids = await ask(...Array.from({ length: 61 }, () => call()));
  await db.aiSpotCheck.createMany({ data: ids.map((aiCallId, n) =>
    ({ aiCallId, week: new Date("2026-12-21"), checkedById: "lead", agreed: n > 1, at: minutes(n) })) });
  expect(await disagreeRate()).toEqual({ checked: 60, disagreed: 1 });
}));

it("holds each Chicago month to its own limit, which is 0 until it is set", () => inside(async () => {
  expect(await aiBudget(now)).toEqual({ limitMicros: 0, spentMicros: 0, reached: true });
  const set = (limitMicros: number) => db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "lead", now }));
  await set(100);
  await Promise.all([ask(call({ costMicros: 60 })), ask(call({ costMicros: 30 }))]);
  expect(await aiBudget(now)).toEqual({ limitMicros: 100, spentMicros: 90, reached: false });
  await expect(db.$transaction(async tx => {
    await recordAiCall(tx, call({ costMicros: 10 }));
    throw new Error("the call failed");
  })).rejects.toThrow("the call failed");
  expect((await aiBudget(now)).spentMicros).toBe(90);
  await ask(call({ costMicros: 10 }));
  expect((await aiBudget(now)).reached).toBe(true);
  await set(500);
  expect(await aiBudget(now)).toEqual({ limitMicros: 500, spentMicros: 100, reached: false });
  // Midnight in Chicago is 06:00 UTC.
  expect((await aiBudget(new Date("2027-01-01T05:59:59Z"))).limitMicros).toBe(500);
  expect(await aiBudget(new Date("2027-01-01T06:00:00Z"))).toEqual({ limitMicros: 0, spentMicros: 0, reached: true });
}));
