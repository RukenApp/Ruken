import { Temporal } from "@js-temporal/polyfill";
import { CALENDAR_ZONE, chicagoDayOf } from "../../lib/clock.ts";
import { seededNumber } from "../../lib/random.ts";
import { prisma } from "../../lib/server/db.ts";
import { fileIdOf } from "../../lib/files/file-id.ts";
import { LATER } from "../../lib/files/removals.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../lib/server/looker.ts";
import { pickStaffWords } from "../../lib/words/staff/index.ts";
import { aiCallRow, lineRow, noticeRow } from "./lines.ts";
import { gatesOf, LOOK_SWITCHES, type LookSwitch } from "./look-gates.ts";
import type {
  AiAbout,
  AiBudget,
  AiCallLine,
  AiFinding,
  AiHold,
  AiLane,
  AiStop,
  Detail,
  FreeAiCall,
  GameFrom,
  GamePlace,
  LineAsk,
  NewAiCall,
  NewLine,
  NewNotice,
  RecordLine,
  RecordShow,
  See,
  Sought,
  SpotCheck,
  Stopped,
} from "./ports.ts";
import { stopFor } from "./stops.ts";

type Tx = Prisma.TransactionClient;

/** The verdict alone, for the report beside a fan clip. */
export const callVerdict = async (id: string) =>
  (await prisma().aiCall.findUnique({ where: { id }, select: { verdict: true } }))?.verdict ?? null;

/** Writes one line in the transaction of its press, so neither can commit without the other. */
export async function appendRecord(tx: Tx, line: NewLine): Promise<void> {
  await tx.staffRecord.create({ data: lineRow(line) });
}

/** When this was last done, to one subject or at all, or null. It reads in the press's own transaction. */
export async function lastDone(tx: Tx, action: string, about?: { kind: string; id: string }): Promise<Date | null> {
  const where = { action, ...(about && { subjectKind: about.kind, subjectId: about.id }) };
  return (await tx.staffRecord.findFirst({ where, orderBy: { at: "desc" }, select: { at: true } }))?.at ?? null;
}
/** Which lines about these actions these people have, and when: enough to count them without reading what they say. */
export const linesBy = (people: string[], actions: readonly string[]) =>
  prisma().staffRecord.findMany({
    where: { actor: "person", actorId: { in: people }, action: { in: [...actions] } },
    select: { id: true, at: true, actorId: true },
  });
/** What was written down as why each of these things had this done to it. The newest counts. */
export const whysOf = async (action: string, subjectKind: string, ids: string[]) =>
  new Map(
    (!ids.length
      ? []
      : await prisma().staffRecord.findMany({
          where: { action, subjectKind, subjectId: { in: ids } },
          orderBy: { at: "asc" },
          select: { subjectId: true, why: true },
        })
    ).map(({ subjectId, why }) => [subjectId!, why]),
  );
/** Who wrote the newest of these lines about a thing, or null when there is none. */
export const newestActor = async (db: Tx, subject: { subjectKind: string; subjectId: string }, actions: string[]) =>
  (
    await db.staffRecord.findFirst({
      where: { ...subject, action: { in: actions } },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { actor: true },
    })
  )?.actor ?? null;

/** The newest calls made for this, the newest first: when each was, what it came to, and what it was about. `but` leaves out those that came to one of these. */
export const lastCalls = (db: Tx, purpose: string, take: number, but?: string[]) =>
  db.aiCall.findMany({
    where: { purpose, ...(but && { answer: { notIn: but } }) },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    take,
    select: { at: true, answer: true, subjectKind: true, subjectId: true },
  });
/** The newest of these calls that came after `since`, or null. */
export const newestCall = async (ids: string[], since: Date): Promise<string | null> =>
  (
    await prisma().aiCall.findFirst({
      where: { id: { in: ids }, at: { gt: since } },
      orderBy: { at: "desc" },
      select: { id: true },
    })
  )?.id ?? null;

/** How many calls made for this since then came to something other than these. */
export const otherSince = (db: Tx, purpose: string, since: { gt: Date } | { gte: Date }, answers: string[]) =>
  db.aiCall.count({ where: { purpose, at: since, answer: { notIn: answers } } });

/** Which of these calls came to one of these answers. */
export const cameTo = async (db: Tx, ids: string[], answers: string[]): Promise<Set<string>> =>
  new Set(
    (await db.aiCall.findMany({ where: { id: { in: ids }, answer: { in: answers } }, select: { id: true } })).map(
      ({ id }) => id,
    ),
  );

/** Writes one AI call that cost nothing, and answers its id. One that can cost money starts at `setAside` and ends in `settle`. */
export const recordAiCall = (tx: Tx, call: FreeAiCall): Promise<string> =>
  countCall(tx, { ...call, costMicros: 0 }, monthDay(call.at));

/** What an account's id can be the `subjectId` of. A page has no id of its own there. Each index starts with the kind, so name them. */
export const aboutAccount = (subjectId: string) => ({ subjectKind: { in: ["account", "page"] }, subjectId });
/** Whether any line or AI call was ever about this account. It reads in the caller's own transaction. */
export const everNamed = async (tx: Tx, userId: string) =>
  (await tx.staffRecord.count({ where: aboutAccount(userId) })) > 0 ||
  (await tx.aiCall.count({ where: aboutAccount(userId) })) > 0;

/** Writes one AI call, counts its cost against the month, and answers its id. */
async function countCall(tx: Tx, call: NewAiCall, month: string): Promise<string> {
  const { id } = await tx.aiCall.create({ data: aiCallRow(call), select: { id: true } });
  if (call.costMicros) {
    // The month's first cost makes its row, with the limit carried over. One statement, so two calls at once both count.
    await tx.$executeRaw`
      INSERT INTO "AiBudget" ("month", "limitMicros", "spentMicros", "changedById", "changedAt")
      SELECT ${month}::date, coalesce(last."limitMicros", 0), ${call.costMicros}::bigint,
        coalesce(last."changedById", 'system'), coalesce(last."changedAt", ${call.at}::timestamptz)
      FROM (SELECT) one LEFT JOIN (
        SELECT * FROM "AiBudget" WHERE "month" <= ${month}::date ORDER BY "month" DESC LIMIT 1
      ) last ON true
      ON CONFLICT ("month") DO UPDATE SET "spentMicros" = "AiBudget"."spentMicros" + EXCLUDED."spentMicros"`;
  }
  return id;
}

/** Whether somebody opened a game to play it since then, so it is theirs to decide. */
export const openedSince = async (db: Tx, gameId: string, since: Date) =>
  !!(await db.staffRecord.count({
    where: { action: "game.look", subjectKind: "game", subjectId: gameId, at: { gte: since } },
  }));

/** Whether this person was shown what this child safety case holds. */
export const wasShown = async (db: Tx, caseId: string, actorId: string) =>
  !!(await db.staffRecord.count({
    where: { action: "child_safety.show", subjectKind: "child_safety", subjectId: caseId, actorId },
  }));

/**
 * Whether this person opened a game to play it since then, or opened it from one `listing` that waits in it. A game that isn't
 * out is played in the version that waits, so that line is about the game and names the listing.
 */
export const playedBy = async (db: Tx, actorId: string, since: Date, gameId: string, listing?: string) => {
  const game = { action: "game.look", subjectKind: "game", subjectId: gameId };
  return !!(await db.staffRecord.count({
    where: {
      actorId,
      at: { gte: since },
      ...(listing
        ? {
            OR: [
              { action: "listing.look", subjectId: listing },
              { ...game, detail: { path: ["listing"], equals: listing } },
            ],
          }
        : game),
    },
  }));
};

/** How many times our AI was called for one purpose about one game since a moment. */
export const aiCallsAbout = (gameId: string, purpose: string, since: Date) =>
  prisma().aiCall.count({ where: { subjectKind: "game", subjectId: gameId, purpose, at: { gt: since } } });

/** What the AI's calls for one purpose have cost since the month began in Chicago, in micros. One that broke off is in it too, and one that ran over midnight is in the month it ended in. */
export async function aiSpentOn(purpose: string, at: Date) {
  const from = startOf(Temporal.PlainDate.from(monthDay(at)));
  const { _sum } = await prisma().aiCall.aggregate({
    where: { purpose, at: { gte: from } },
    _sum: { costMicros: true },
  });
  return Number(_sum.costMicros ?? 0);
}

/** Whether the send-back made at this moment was Ruken AI's own. */
export const sentBackByAi = async (db: Tx, gameId: string, at: Date) =>
  !!(await db.staffRecord.count({
    where: { action: "game.send_back", subjectKind: "game", subjectId: gameId, at, aiCallId: { not: null } },
  }));

/** Tells one person one thing, in the transaction of the press it is about. */
export async function tell(tx: Tx, notice: NewNotice): Promise<void> {
  await tx.moderationNotice.create({ data: noticeRow(notice) });
}

const PAGE = 50;
type Place = { at: Date; id: string };

function encode({ at, id }: Place) {
  return btoa(at.toISOString() + "/" + id)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decode(cursor: string): Place | null {
  if (!/^[\w-]{1,256}$/.test(cursor)) return null;
  try {
    const [date, id] = atob(cursor.replaceAll("-", "+").replaceAll("_", "/")).split("/");
    if (!date || !id || !/^\d{4}-/.test(date) || date.startsWith("0000") || !/^[\w-]+$/.test(id)) return null;
    const place = { at: new Date(date), id };
    return encode(place) === cursor ? place : null;
  } catch {
    return null;
  }
}

const newest = [{ at: "desc" as const }, { id: "desc" as const }];
const older = (place: Place | null) =>
  place
    ? // The bound lets the index start at the place. An OR alone reads every newer line first.
      { at: { lte: place.at }, OR: [{ at: { lt: place.at } }, { at: place.at, id: { lt: place.id } }] }
    : {};

/** Whose lines to keep to, or null for everyone's. Prisma drops an undefined filter, so a missing id is an error. */
function ownerOf(see: See) {
  if (see === "every" || see === "owner") return null;
  if (!see.own) throw new Error("Whose lines to show is missing");
  return see.own;
}

/** The names of the members among these ids. Someone who left has none. */
export async function namesOf(ids: (string | null)[]) {
  const people = await prisma().user.findMany({
    where: { id: { in: [...new Set(ids.filter(id => id !== null))] }, status: { not: "deleted" } },
    select: { id: true, name: true },
  });
  const names = new Map(people.map(({ id, name }) => [id, name]));
  return (id: string | null) => (id === null ? null : (names.get(id) ?? null));
}

const signIns = { OR: [{ action: "sign_in" }, { action: { startsWith: "sign_in." } }] };
const lookUps = {
  action: { in: ["account.open", "account.miss", "account.details", "account.whose", "report.post.open"] },
};
const shown: Record<RecordShow, Prisma.StaffRecordWhereInput> = {
  presses: { actor: { not: "ai" }, NOT: [signIns, lookUps] },
  ai: { actor: "ai" },
  look_ups: lookUps,
  sign_ins: signIns,
};

/**
 * What only the Owner reads: that someone asked us to look again at a call about harm to a child (staff spec, section 4.3), and that
 * our AI locked something for it, or the newer words that a late report took along. Which post that was stays with the Owner too.
 */
const OWNERS_ALONE: Prisma.StaffRecordWhereInput[] = [
  { action: { in: ["child_safety.look_change", "child_safety.look_keep"] } },
  { action: "child_safety.lock", actor: { not: "person" } },
];

const matching = ({ actions = [], kinds = [], actors = [], subjects = [] }: Sought): Prisma.StaffRecordWhereInput[] => [
  ...(actions.length ? [{ action: { in: actions } }] : []),
  ...(kinds.length ? [{ subjectKind: { in: kinds } }] : []),
  ...(actors.length ? [{ actorId: { in: actors } }] : []),
  ...subjects.map(({ kind, id }) => ({ subjectKind: kind, subjectId: id })),
];

/** Lines, newest first, 50 at a time. Null for a cursor this did not make. */
export async function recordLines({ see, show, about, any, ids, cursor = null }: LineAsk) {
  const own = ownerOf(see);
  if (about && !(about.kind && about.id)) throw new Error("What the lines are about is missing");
  const place = cursor === null ? null : decode(cursor);
  if (cursor !== null && !place) return null;
  const either = any && matching(any);
  if (either && !either.length) return { lines: [], next: null };
  const rows = await prisma().staffRecord.findMany({
    where: {
      AND: [
        own === null ? {} : { actorId: own },
        see === "owner" ? {} : { NOT: OWNERS_ALONE },
        show ? shown[show] : {},
        older(place),
        about ? { subjectKind: about.kind, subjectId: about.id } : {},
        either ? { OR: either } : {},
        ids ? { id: { in: ids } } : {},
      ],
    },
    orderBy: newest,
    take: PAGE + 1,
  });
  const page = rows.slice(0, PAGE);
  const name = await namesOf(page.flatMap(row => [row.actorId, row.subjectId]));
  const lines = page.map((row): RecordLine => ({
    ...row,
    at: row.at.toISOString(),
    detail: row.detail as Detail | null,
    actorName: name(row.actorId),
    subjectName: name(row.subjectId),
  }));
  return { lines, next: rows.length > PAGE ? encode(page.at(-1)!) : null };
}

async function callLines(rows: Prisma.AiCallGetPayload<object>[]) {
  const name = await namesOf(rows.flatMap(row => [row.askedById, row.subjectId]));
  return rows.map((row): AiCallLine => ({
    id: row.id,
    at: row.at.toISOString(),
    port: row.port,
    adapter: row.adapter,
    purpose: row.purpose,
    subjectKind: row.subjectKind,
    subjectId: row.subjectId,
    subjectName: name(row.subjectId),
    verdict: row.verdict,
    sure: row.sure,
    costMicros: Number(row.costMicros),
    askedById: row.askedById,
    askedByName: name(row.askedById),
    question: row.question,
    answer: row.answer,
  }));
}

const VERDICTS: readonly string[] = ["fine", "no", "unsure"] satisfies AiFinding["verdict"][];
const found = {
  id: true,
  at: true,
  subjectKind: true,
  subjectId: true,
  purpose: true,
  verdict: true,
  sure: true,
  answer: true,
} as const;
/** The calls that gave an answer about one thing, as every one but the writer's does. */
const findingsIn = (rows: Prisma.AiCallGetPayload<{ select: typeof found }>[]) =>
  rows.flatMap(({ id, at, subjectKind, subjectId, purpose, verdict, sure, answer }): AiFinding[] =>
    subjectKind === null || subjectId === null || verdict === null || !VERDICTS.includes(verdict)
      ? []
      : [
          {
            callId: id,
            at,
            kind: subjectKind,
            id: subjectId,
            purpose,
            verdict: verdict as AiFinding["verdict"],
            sure: sure ?? 0,
            saw: answer ?? "",
          },
        ],
  );

const quickOn = (abouts: AiAbout[]) => ({
  port: "decisions" as const,
  OR: [...new Set(abouts.map(({ kind }) => kind))].map(subjectKind => ({
    subjectKind,
    subjectId: { in: abouts.filter(({ kind }) => kind === subjectKind).map(({ id }) => id) },
  })),
});

/** What the AI's last quick call on each of these answered. One it was never asked about, or never answered, has none. */
export async function findingsOn(abouts: AiAbout[]): Promise<AiFinding[]> {
  if (!abouts.length) return [];
  const rows = await prisma().aiCall.findMany({
    where: { ...quickOn(abouts), verdict: { not: null } },
    orderBy: newest,
    distinct: ["subjectKind", "subjectId", "purpose"],
    select: found,
  });
  return findingsIn(rows);
}

/** The quick calls on each of these that gave no answer we could use. */
export async function unanswered(abouts: AiAbout[]): Promise<(AiAbout & { at: Date })[]> {
  if (!abouts.length) return [];
  const rows = await prisma().aiCall.findMany({
    where: { ...quickOn(abouts), verdict: null },
    select: { at: true, subjectKind: true, subjectId: true, purpose: true },
  });
  return rows.map(({ at, subjectKind, subjectId, purpose }) => ({ at, kind: subjectKind!, id: subjectId!, purpose }));
}

/** What these calls answered, by their ids. One that asked nobody answered nothing. */
export async function findingsOf(callIds: string[]): Promise<AiFinding[]> {
  return callIds.length
    ? findingsIn(
        await prisma().aiCall.findMany({ where: { id: { in: callIds }, adapter: { not: "off" } }, select: found }),
      )
    : [];
}

/** Whether this call was a full look since then that found nothing. The free checker knows too little to say so. */
export const wasFine = async (id: string, since: Date) =>
  !!(await prisma().aiCall.count({ where: { id, purpose: "look", answer: "fine", at: { gte: since } } }));

const A_WEEK = 5;
const LAST_CHECKED = 60;
const dateOf = (day: string) => new Date(day + "T00:00:00Z");
/** The first of the Chicago month. */
const monthDay = (at: Date) => chicagoDayOf(at.getTime()).slice(0, 8) + "01";
const monthOf = (at: Date) => dateOf(monthDay(at));
/** When a day starts in Chicago. */
const startOf = (day: Temporal.PlainDate) => new Date(day.toZonedDateTime(CALENDAR_ZONE).epochMilliseconds);
/** The Chicago day that this is in, when it starts, and when the next one does. */
export function chicagoDay(at: Date) {
  const day = Temporal.PlainDate.from(chicagoDayOf(at.getTime()));
  return { day: day.toString(), from: startOf(day), to: startOf(day.add({ days: 1 })) };
}

/** The last full Chicago week, Monday to Monday. It is over, so no new call can join it. */
function lastWeek(now: Date) {
  const today = Temporal.PlainDate.from(chicagoDayOf(now.getTime()));
  const monday = today.subtract({ days: today.dayOfWeek + 6 });
  return { week: dateOf(monday.toString()), from: startOf(monday), to: startOf(monday.add({ days: 7 })) };
}

/** The ids of the five, in the order the seed gives them. */
async function picked(db: Tx, seed: string, { from, to }: ReturnType<typeof lastWeek>) {
  const calls = await db.aiCall.findMany({
    where: { port: "decisions", verdict: { not: null }, at: { gte: from, lt: to } },
    select: { id: true },
  });
  return calls
    .map(({ id }) => ({ id, place: seededNumber(seed, id) }))
    .sort((a, b) => a.place - b.place || (a.id < b.id ? -1 : 1))
    .slice(0, A_WEEK)
    .map(({ id }) => id);
}

/** Five of last week's answered `Decisions` calls to check again, or as many as there are. One seed gives the same five all week. */
export async function spotChecks(seed: string, now: Date): Promise<SpotCheck[]> {
  const five = await picked(prisma(), seed, lastWeek(now));
  const rows = await prisma().aiCall.findMany({ where: { id: { in: five } }, include: { spotCheck: true } });
  const lines = new Map((await callLines(rows)).map(line => [line.id, line]));
  const agreed = new Map(rows.map(({ id, spotCheck }) => [id, spotCheck?.agreed ?? null]));
  return five.map(id => ({ ...lines.get(id)!, agreed: agreed.get(id)! }));
}

/** Answers one of the five. 404 for any other call, 409 for one that has an answer. */
export async function answerSpotCheck(
  tx: Tx,
  input: { aiCallId: string; checkedById: string; agreed: boolean; seed: string; now: Date },
) {
  const { aiCallId, checkedById, agreed, seed, now } = input;
  const last = lastWeek(now);
  if (!(await picked(tx, seed, last)).includes(aiCallId)) return 404;
  // The key decides between two people answering at once.
  const { count } = await tx.aiSpotCheck.createMany({
    data: { aiCallId, week: last.week, checkedById, agreed, at: now },
    skipDuplicates: true,
  });
  return count ? { agreed } : 409;
}

/** How often people disagreed, over the last 60 calls they checked. */
export async function disagreeRate() {
  const last = await prisma().aiSpotCheck.findMany({
    orderBy: [{ at: "desc" }, { aiCallId: "desc" }],
    take: LAST_CHECKED,
    select: { agreed: true },
  });
  return { checked: last.length, disagreed: last.filter(({ agreed }) => !agreed).length };
}

/** The newest limit set, this month or before, and what this month has spent. */
export async function aiBudget(now: Date, db: Tx = prisma()): Promise<AiBudget> {
  const month = monthOf(now);
  const row = await db.aiBudget.findFirst({ where: { month: { lte: month } }, orderBy: { month: "desc" } });
  return {
    limitMicros: Number(row?.limitMicros ?? 0),
    spentMicros: row?.month.getTime() === month.getTime() ? Number(row.spentMicros) : 0,
  };
}

/** Sets the limit from this month on, and leaves what is spent. What stopped itself stays so: more money doesn't make a wrong price right. */
export async function setAiLimit(
  tx: Tx,
  input: { limitMicros: number; changedById: string; now: Date },
): Promise<void> {
  const { limitMicros, changedById, now } = input;
  const month = monthOf(now),
    update = { limitMicros, changedById, changedAt: now };
  await tx.aiBudget.upsert({ where: { month }, create: { month, ...update }, update });
}

/** Takes a turn at the month's money, so a change to the limit and a call that starts never see half of each other. */
export const lockAiLimit = (tx: Tx) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('staff:ai-limit', 0))`;

export const STOPS: readonly Stopped[] = ["words", "pictures", "staff", "help", "languages", "rest_money", "rest_key"];
/** The switch each turns off by itself, and why. They aren't in Set up: only `startAgain` turns one on again. */
const switchOf = (what: Stopped): { name: string; why?: string } =>
  what === "rest_money"
    ? { name: LOOKS_REST, why: "money" }
    : what === "rest_key"
      ? { name: LOOKS_REST, why: "key" }
      : { name: "ai_over_" + what };
/** What stopped itself. A lane did because a call cost more than was set aside for it. */
export async function stoppedNow(db: Tx = prisma()): Promise<Stopped[]> {
  const off = await db.staffSwitch.findMany({
    where: { off: true, name: { in: STOPS.map(what => switchOf(what).name) } },
    select: { name: true, why: true },
  });
  return STOPS.filter(what => {
    const { name, why } = switchOf(what);
    return off.some(row => row.name === name && (!why || row.why === why));
  });
}
/** Lets what stopped itself go on, and answers whether it had stopped for that. */
export const startAgain = async (tx: Tx, what: Stopped): Promise<boolean> =>
  (await tx.staffSwitch.deleteMany({ where: switchOf(what) })).count > 0;
async function turnOff(tx: Tx, name: string, why: string, at: Date) {
  const row = { off: true, why, byId: "system", at };
  await tx.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
}
/** Stops a lane whose call cost more than was set aside, with a line for each such call. What it says it can cost is wrong, so the limit no longer holds. */
async function stopLane(tx: Tx, lane: AiLane, aiCallId: string, at: Date) {
  await turnOff(tx, switchOf(lane).name, "A call cost more than was set aside for it", at);
  await appendRecord(tx, { actor: "ai", at, action: "ai.over", room: "ai", aiCallId, detail: { lane } });
}

/** Every call is over long before this. One that is still held then broke off, and nobody will say what it cost. */
const LOST_MS = 15 * 60_000;
/** Counts all that was set aside for each call that broke off, in the month it began in. */
async function countLost(tx: Tx, now: Date) {
  const lost = await tx.$queryRaw<{ month: string; micros: bigint; lane: string; at: Date }[]>`
    DELETE FROM "AiHold" WHERE "at" < ${new Date(now.getTime() - LOST_MS)}::timestamptz RETURNING "month"::text AS "month", "micros", "lane", "at"`;
  for (const { month, micros, lane, at } of lost)
    await countCall(tx, { at, port: "decisions", adapter: "lost", purpose: lane, costMicros: Number(micros) }, month);
}

/** The limit, what the month has spent, what is set aside for calls that aren't over, and what the day has used of both. In micros. */
async function moneyAt(db: Tx, at: Date) {
  const month = monthDay(at),
    today = chicagoDay(at).from;
  // One statement, so a call that ends in this moment is seen as held or as spent, and never as neither.
  const [used] = await db.$queryRaw<Record<"limit" | "spent" | "held" | "day", bigint>[]>`
    SELECT coalesce((SELECT "limitMicros" FROM "AiBudget" WHERE "month" <= ${month}::date ORDER BY "month" DESC LIMIT 1), 0)::bigint AS "limit",
      coalesce((SELECT "spentMicros" FROM "AiBudget" WHERE "month" = ${month}::date), 0)::bigint AS "spent",
      coalesce((SELECT sum("micros") FROM "AiHold" WHERE "month" = ${month}::date), 0)::bigint AS "held",
      coalesce((SELECT sum("micros") FROM "AiHold" WHERE "at" >= ${today}::timestamptz), 0)::bigint AS "day"`;
  // Read after the holds, so here one that ends in between counts twice, and never not at all.
  const { _sum } = await db.aiCall.aggregate({ where: { at: { gte: today } }, _sum: { costMicros: true } });
  return {
    limit: Number(used!.limit),
    spent: Number(used!.spent),
    held: Number(used!.held),
    day: Number(used!.day) + Number(_sum.costMicros ?? 0),
  };
}
/**
 * What stops each kind of call at this moment, and the money behind it. `short` is about the money alone, and `stopOf` knows of a
 * lane that stopped itself too. Neither sets anything aside, so `setAside` can still say no to a call that costs more than is left.
 */
export async function aiStops(at: Date, db: Tx = prisma()) {
  const { limit, spent, held, day } = await moneyAt(db, at),
    stopped = await stoppedNow(db);
  const short = (lane: AiLane, micros = 0) => stopFor({ limit, month: spent + held, day }, lane, micros);
  return {
    limit,
    spent,
    held,
    stopped,
    short,
    stopOf: (lane: AiLane, micros = 0): AiStop | null => (stopped.includes(lane) ? "over" : short(lane, micros)),
  };
}

/**
 * Sets aside the most one call can cost, before it is made, or answers what stops it. Every call that costs money starts here
 * and ends in `settle`, so any number at once stay within the limit. It is a transaction of its own: never call it inside another.
 */
export const setAside = ({ lane, micros, at }: { lane: AiLane; micros: number; at: Date }): Promise<AiHold | AiStop> =>
  prisma().$transaction(async tx => {
    await lockAiLimit(tx);
    await countLost(tx, at);
    const month = monthDay(at),
      stop = (await aiStops(at, tx)).stopOf(lane, micros);
    if (stop) return stop;
    const { id } = await tx.aiHold.create({ data: { month: dateOf(month), micros, lane, at }, select: { id: true } });
    return { id, micros, lane, month };
  });

/**
 * Writes one AI call in place of what was set aside for it, and answers its id. Its cost counts in the month the money was set
 * aside in. Give all of `hold.micros` as the cost of a call that failed or never answered: nobody says that those are free.
 * One that cost more than was set aside counts in full and stops its lane.
 */
export async function settle(tx: Tx, hold: AiHold, call: NewAiCall): Promise<string> {
  const { count } = await tx.aiHold.deleteMany({ where: { id: hold.id } });
  // One so late that it was counted as lost has cost all that was set aside already, so only what is over that is added.
  const id = await countCall(
    tx,
    { ...call, costMicros: count ? call.costMicros : Math.max(0, call.costMicros - hold.micros) },
    hold.month,
  );
  if (call.costMicros > hold.micros) await stopLane(tx, hold.lane, id, call.at);
  return id;
}

const [LOOKS, LOOK_MESSAGES, LOOK_HIDE, LOOK_CARE] = LOOK_SWITCHES,
  LOOKS_REST = "ai_looks_rest";
/**
 * What the AI may do with what people post. All of it starts off: no row means off here, and Slice 8's switches are on with none.
 * One that still waits for something (`gatesOf`) is off too. With no checker nothing can be sent, so there only the switch counts: one
 * that is on then does nothing, and the Owner has to read that. `rests` stops what costs money until a person ends it.
 */
export async function looksOn(looker: Pick<Looker, "name">, db: Tx = prisma()) {
  const rows = await db.staffSwitch.findMany({
    where: { name: { in: [...LOOK_SWITCHES, LOOKS_REST] } },
    select: { name: true, off: true },
  });
  const on = (name: LookSwitch) =>
      (looker.name === "off" || !gatesOf(name, looker.name).length) && rows.some(row => row.name === name && !row.off),
    looks = on(LOOKS);
  return {
    looks,
    messages: looks && on(LOOK_MESSAGES),
    hide: looks && on(LOOK_HIDE),
    care: looks && on(LOOK_CARE),
    rests: rows.some(row => row.name === LOOKS_REST && row.off),
  };
}
/** Stops the paid looks: the company's credit is used up, or it turns our key away. Only `startAgain` ends it. */
export const restLooks = (tx: Tx, why: "money" | "key", at: Date) => turnOff(tx, LOOKS_REST, why, at);

/**
 * Writes down that a post has new words to look at, in the transaction that saves them. An edit starts the row again: its `round`
 * goes up, so an answer about the old words is thrown away, and what staff had to decide about those closes. Possible harm to a
 * child that is still to be handed to the Owner stays on the row. Nothing is written with no checker or while the looks are off, and
 * then what staff had to decide still waits for them. The post is locked before this, and never after. A private message (`message`)
 * needs the switch of its own too, so with that off nothing is written down about one.
 */
export async function wantLook(
  tx: Tx,
  looker: Pick<Looker, "name">,
  post: { kind: string; thingId: string; personId: string; at: Date },
): Promise<void> {
  const { kind, thingId, personId, at } = post,
    needs: LookSwitch[] = kind === "message" ? [LOOKS, LOOK_MESSAGES] : [LOOKS];
  if (looker.name === "off" || needs.some(name => gatesOf(name, looker.name).length)) return;
  const queued = await tx.$executeRaw`
    INSERT INTO "AiLook" ("kind", "thingId", "personId", "state", "dueAt", "at")
    SELECT ${kind}::text, ${thingId}::text, ${personId}::text, 'waiting', ${at}::timestamptz, ${at}::timestamptz
    WHERE (SELECT count(*) FROM "StaffSwitch" WHERE "name" = ANY(${needs}::text[]) AND NOT "off") = ${needs.length}::int
    ON CONFLICT ("kind", "thingId") DO UPDATE SET "personId" = EXCLUDED."personId", "state" = 'waiting', "round" = "AiLook"."round" + 1, "tries" = 0,
      "dueAt" = EXCLUDED."dueAt", "at" = EXCLUDED."at", "leaseUntil" = NULL, "doneAt" = NULL`;
  if (queued)
    await tx.aiFlag.updateMany({
      where: { kind, thingId, decidedAt: null },
      data: { decision: "changed", decidedAt: at },
    });
}

/**
 * Ends all that was asked, hidden or locked about short words that their writer changed or took away, while the looks are off too. The
 * words of a hidden name or line are kept on its card, as others stand in for them, so that ends as well. The row's own time moves, so
 * nobody can lock words they never read. The page is held before this.
 */
export async function endCards(tx: Tx, about: { kind: string; thingId: string }, at: Date): Promise<void> {
  await tx.aiLook.updateMany({ where: about, data: { at } });
  await tx.aiFlag.updateMany({ where: { ...about, decidedAt: null }, data: { decision: "changed", decidedAt: at } });
  await tx.aiFlag.updateMany({ where: { ...about, kept: { not: null } }, data: { kept: null } });
  await endLock(tx, about);
}
/**
 * Gives the open card about a link another id, once its title changed and its address didn't. What was asked still stands, and a list from
 * before that can't decide on a title that nobody read. The page is held before this.
 */
export async function renewCard(tx: Tx, about: { kind: string; thingId: string }, id: string, at: Date): Promise<void> {
  await tx.aiLook.updateMany({ where: about, data: { at } });
  await tx.aiFlag.updateMany({ where: { ...about, decidedAt: null }, data: { id } });
}
/**
 * The same as `wantLook` for the short words on somebody's page: their name, their line, its address. Those are one each, so the person's
 * own id says whose. Call it only when they really changed, with the page held. New ones end every card about the old ones.
 */
export async function wantLabelLook(
  tx: Tx,
  looker: Pick<Looker, "name"> | undefined,
  { kind, personId, at }: { kind: "name" | "line" | "handle"; personId: string; at: Date },
): Promise<void> {
  const about = { kind, thingId: personId };
  if (looker) await wantLook(tx, looker, { ...about, personId, at });
  await endCards(tx, about, at);
}
/**
 * What hides a person's name or line now, the newest first, each with the words it keeps. `locked` is one that the Owner has a case about.
 * With none of a kind, that one is up.
 */
export const hiddenLabels = (personId: string, db: Tx = prisma()) =>
  db.aiFlag.findMany({
    where: { personId, kept: { not: null } },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: { kind: true, kept: true, at: true, decision: true, decidedById: true },
  });
/**
 * Whether somebody types the name or the line again that is hidden now. It then stays hidden, with what stands in for it and all that was
 * decided, so nobody undoes a take-down by saving the same words. Other words end the hide (`endCards`). The page is held before this.
 */
export async function staysHid(tx: Tx, personId: string, kind: "name" | "line", typed: string): Promise<boolean> {
  const plain = (words: string) =>
    words
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
      .trim()
      .toLowerCase();
  return (await hiddenLabels(personId, tx)).some(
    ({ kind: of, kept }) => of === kind && kept !== null && plain(kept) === plain(typed),
  );
}
/** Ends what a lock left on a name, a line or a link: the mark that only the Owner decides on it, and the words it kept. */
export const endLock = (tx: Tx, about: { kind: string; thingId: string }) =>
  tx.aiFlag.updateMany({ where: { ...about, decision: "locked" }, data: { decision: "changed", kept: null } });

/**
 * This person's things of these kinds that our AI looks at right now, or that hold possible harm to a child with no case yet, by their ids.
 * The file of one must stay until that is over. Their rows are held until the transaction ends, in the order the hourly job takes them in,
 * so no look begins meanwhile. The page is held before this.
 */
export async function lookedAtNow(tx: Tx, personId: string, kinds: readonly string[], now: Date): Promise<Set<string>> {
  const rows = await tx.$queryRaw<{ thingId: string; busy: boolean | null }[]>`
    SELECT "thingId", ("scores" -> 'harm') IS NOT NULL OR "leaseUntil" > ${now}::timestamptz AS busy FROM "AiLook"
    WHERE "personId" = ${personId} AND "state" = 'waiting' AND "kind" = ANY(${[...kinds]}::text[]) ORDER BY "kind", "thingId" FOR UPDATE`;
  return new Set(rows.flatMap(({ thingId, busy }) => (busy ? thingId : [])));
}
/** Whether that is so of anything of theirs. Nothing holds the rows, as nothing of someone who is leaving is sent any more. */
export async function lookGoesOn(tx: Tx, personId: string, now: Date): Promise<boolean> {
  const [row] = await tx.$queryRaw<
    { n: number }[]
  >`SELECT count(*)::int AS n FROM "AiLook" WHERE "personId" = ${personId} AND "state" = 'waiting'
    AND (("scores" -> 'harm') IS NOT NULL OR "leaseUntil" > ${now}::timestamptz)`;
  return row!.n > 0;
}
/** A clip or a picture of a game, or the folder that all of either are in. A clip's sizes are deeper. */
const OF_A_GAME = /^(?:clips|pictures)\/[^/]+\/[^/]*$/;
/**
 * Which clips and pictures among these files and folders must stay, though they left their game: one that our AI looks at now, one that
 * holds possible harm to a child with no case yet, and a locked one whose move isn't over. Each can be the only copy the Owner will get.
 * Call it once they are out of their game, as no look or lock begins then. A case is written before its harm comes off the look, so the
 * looks are read first.
 */
export async function mustStay(
  files: Pick<FileStore, "list">,
  names: readonly string[],
  now: Date,
  db: Tx = prisma(),
): Promise<Set<string>> {
  const keys: string[] = [];
  for (const name of names)
    if (OF_A_GAME.test(name))
      keys.push(...(name.endsWith("/") ? (await files.list(name)).filter(key => OF_A_GAME.test(key)) : [name]));
  if (!keys.length) return new Set();
  const looks = await db.$queryRaw<{ thingId: string }[]>`
    SELECT "thingId" FROM "AiLook" WHERE "kind" IN ('clip', 'game_picture') AND "thingId" = ANY(${keys.map(fileIdOf)}::text[]) AND "state" = 'waiting'
      AND (("scores" -> 'harm') IS NOT NULL OR "leaseUntil" > ${now}::timestamptz)`;
  const moves = await db.childSafetyCase.findMany({
    where: { key: { in: keys }, settledAt: null, notHarmAt: null },
    select: { key: true },
  });
  return new Set(
    keys.filter(key => looks.some(({ thingId }) => thingId === fileIdOf(key)) || moves.some(move => move.key === key)),
  );
}
/** Deletes a file, or all that is in a folder, but for what stays. */
async function deleteBut(
  files: Pick<FileStore, "delete" | "deleteAll" | "list">,
  name: string,
  stays: ReadonlySet<string>,
): Promise<void> {
  const isFolder = name.endsWith("/");
  if (isFolder && ![...stays].some(key => key.startsWith(name))) {
    await files.deleteAll(name);
    return;
  }
  // The sizes of a game's clips, and the pieces older ones were cut into, are many files. None of those ever stays.
  if (isFolder) for (const made of ["mp4", "hls"]) await files.deleteAll(`${name}${made}/`);
  for (const key of isFolder ? await files.list(name) : [name]) if (!stays.has(key)) await files.delete(key);
}
export { LATER };
/**
 * Deletes files and whole folders that a game has no more. What must stay for now (`mustStay`) is written down first, so the hourly job
 * deletes it once nothing needs it (`finishRemovals`), and a clip among it gets no new sizes.
 */
export async function deleteOrNote(
  files: Pick<FileStore, "delete" | "deleteAll" | "list" | "put">,
  names: readonly string[],
  now: Date,
  db: Tx = prisma(),
): Promise<void> {
  const stays = await mustStay(files, names, now, db);
  if (stays.size) await files.put(LATER + crypto.randomUUID(), new TextEncoder().encode(JSON.stringify([...stays])));
  for (const name of names) await deleteBut(files, name, stays);
}
/**
 * Takes a clip or a picture out of its held game, from every place it is in, and answers what is needed to put it back. The file
 * itself stays where it is. What waits for a check still waits, as nothing is there that nobody has seen. An extra stays in the store
 * with no picture, and whoever bought it keeps it.
 */
export async function takeFile(tx: Tx, key: string, gameId: string) {
  const one = { where: { key } },
    inUpdate = { OR: [{ pictureKey: key }, { heldPictureKey: key }] },
    inStore = { gameId, pictureKey: key };
  const game = await tx.game.findUniqueOrThrow({
    where: { id: gameId },
    select: {
      name: true,
      slug: true,
      state: true,
      bannerKey: true,
      heldBannerKey: true,
      clips: one,
      heldClips: one,
      pictures: one,
      heldPictures: one,
      updates: { where: inUpdate, select: { id: true, pictureKey: true, waiting: true } },
      extras: { where: inStore, select: { id: true } },
      extraDrafts: { where: inStore, select: { id: true } },
    },
  });
  const live = game.state === "live",
    { clips, heldClips, pictures, heldPictures, updates } = game;
  const clip = clips[0] ?? heldClips[0],
    picture = pictures[0] ?? heldPictures[0],
    places: GamePlace[] = [];
  if (clip)
    places.push({
      as: "clip",
      up: live && !!clips[0],
      shape: clip.shape,
      position: clip.position,
      contentType: clip.contentType,
      bytes: clip.bytes,
    });
  if (picture)
    places.push({
      as: "picture",
      up: live && !!pictures[0],
      position: picture.position,
      contentType: picture.contentType,
      bytes: picture.bytes,
      width: picture.width,
      height: picture.height,
      alt: picture.alt,
    });
  if (game.bannerKey === key || game.heldBannerKey === key)
    places.push({ as: "banner", up: live && game.bannerKey === key });
  for (const { id, pictureKey, waiting } of updates)
    places.push({ as: "update", up: live && !waiting && pictureKey === key, id });
  for (const { id } of game.extras) places.push({ as: "extra", up: live, id });
  for (const { id } of game.extraDrafts) places.push({ as: "extra_draft", up: false, id });
  await tx.gameClip.deleteMany(one);
  await tx.gameHeldClip.deleteMany(one);
  await tx.gamePicture.deleteMany(one);
  await tx.gameHeldPicture.deleteMany(one);
  await tx.gameUpdate.updateMany({ where: { gameId, pictureKey: key }, data: { pictureKey: null } });
  await tx.gameUpdate.updateMany({ where: { gameId, heldPictureKey: key }, data: { heldPictureKey: null } });
  await tx.gameExtra.updateMany({ where: inStore, data: { pictureKey: null } });
  await tx.extraDraft.updateMany({ where: inStore, data: { pictureKey: null } });
  await tx.game.update({
    where: { id: gameId },
    data: {
      ...(game.bannerKey === key && { bannerKey: null }),
      ...(game.heldBannerKey === key && { heldBannerKey: null }),
    },
  });
  return {
    name: game.name,
    slug: game.slug,
    isUp: places.some(({ up }) => up),
    sentAt: (clip ?? picture)?.createdAt ?? null,
    from: { gameId, places } satisfies GameFrom,
  };
}

/** How long the posts our AI hid by itself count, and how many a person must have decided before they say anything. */
const HID_MS = 30 * 86_400_000,
  HID_LEAST = 20;
/** The posts our AI hid by itself since then, how many of those a person decided, and how many they put back. */
async function hidSince(db: Tx, from: Date) {
  const rows = await db.aiFlag.groupBy({ by: ["decision"], where: { hid: true, at: { gte: from } }, _count: true });
  const n = (...decisions: (string | null)[]) =>
    rows.reduce((sum, row) => (decisions.includes(row.decision) ? sum + row._count : sum), 0);
  return {
    hid: rows.reduce((sum, row) => sum + row._count, 0),
    decided: n("kept_hidden", "put_back"),
    back: n("put_back"),
  };
}
/** What our AI hid by itself in the last 30 days, and since when hiding is off because it stopped itself, or null when it didn't. */
export async function hidLately(
  now: Date,
  db: Tx = prisma(),
): Promise<{ hid: number; back: number; stoppedAt: Date | null }> {
  const { hid, back } = await hidSince(db, new Date(now.getTime() - HID_MS));
  const row = await db.staffSwitch.findUnique({
    where: { name: LOOK_HIDE },
    select: { off: true, byId: true, at: true },
  });
  return { hid, back, stoppedAt: row?.off && row.byId === "system" ? row.at : null };
}
/**
 * Turns hiding off by itself, with its line, once staff put back more than 1 in 10 of what our AI hid in the last 30 days and decided on
 * at least 20. Only what it hid since the switch last went on counts, so the Owner can turn it on again. Two decisions at once take
 * turns at the switch, so the second counts the first. Every other lock is taken before that one.
 */
async function checkHides(tx: Tx, at: Date) {
  const [on] = await tx.$queryRaw<
    { at: Date }[]
  >`SELECT "at" FROM "StaffSwitch" WHERE "name" = ${LOOK_HIDE} AND NOT "off" FOR UPDATE`;
  if (!on) return;
  const { decided, back } = await hidSince(tx, new Date(Math.max(on.at.getTime(), at.getTime() - HID_MS)));
  if (decided < HID_LEAST || back * 10 <= decided) return;
  const why = pickStaffWords("en").setUp.looks.putBack;
  await turnOff(tx, LOOK_HIDE, why, at);
  await appendRecord(tx, {
    actor: "system",
    at,
    action: "switch.off",
    room: "set_up",
    subjectKind: "switch",
    subjectId: LOOK_HIDE,
    why,
  });
}

/**
 * Closes what our AI asked staff about a post, in the transaction of their decision on it, so one decision ends its reports and this.
 * A card from before the post's `changedAt` was about other words, which nobody decided on, so it only closes as `changed`. Answers
 * whether anything was asked. The post is locked before this, and never after. What they say of a hidden one can end the hiding.
 */
export async function closeFlag(
  tx: Tx,
  { changedAt, ...about }: { kind: string; thingId: string; changedAt: Date },
  decision: "taken_down" | "left_up" | "kept_hidden" | "put_back",
  decidedById: string,
  at: Date,
) {
  const open = { ...about, decidedAt: null };
  const old = await tx.aiFlag.updateMany({
    where: { ...open, at: { lt: changedAt } },
    data: { decision: "changed", decidedAt: at },
  });
  const now = await tx.aiFlag.updateMany({ where: open, data: { decision, decidedAt: at, decidedById } });
  if (now.count && (decision === "kept_hidden" || decision === "put_back")) await checkHides(tx, at);
  return old.count + now.count > 0;
}
/**
 * Turns round what staff said on the card of a post that was hidden at `hiddenAt`, in the transaction of the second look that shows
 * it again. So it counts as one where staff didn't agree with our AI, and the same words are left alone. The words that the card of a
 * name or a line kept are up again, so they go. The post is locked before this.
 */
export async function undoFlag(
  tx: Tx,
  about: { kind: string; thingId: string },
  hiddenAt: Date,
  decidedById: string,
  at: Date,
): Promise<void> {
  const { count } = await tx.aiFlag.updateMany({
    where: { ...about, decision: { in: ["taken_down", "kept_hidden"] }, decidedAt: { gte: hiddenAt } },
    data: { decision: "put_back", decidedAt: at, decidedById, kept: null },
  });
  if (count) await checkHides(tx, at);
}

/**
 * Someone who was leaving stays, so what was skipped meanwhile waits for a look again. One being skipped right now is read again.
 * The rows are taken in the order the hourly job takes them in to close them, so neither can hold one that the other waits for.
 */
export const wakeLooks = (tx: Pick<Tx, "$executeRaw">, personId: string, at: Date) => tx.$executeRaw`
  WITH theirs AS (
    SELECT "kind", "thingId" FROM "AiLook" WHERE "personId" = ${personId} AND "state" IN ('skipped', 'waiting')
    ORDER BY "kind", "thingId" FOR UPDATE)
  UPDATE "AiLook" look SET "state" = 'waiting', "round" = look."round" + 1, "tries" = 0, "dueAt" = ${at}::timestamptz, "at" = ${at}::timestamptz,
    "leaseUntil" = NULL, "doneAt" = NULL
  FROM theirs WHERE look."kind" = theirs."kind" AND look."thingId" = theirs."thingId"`;
