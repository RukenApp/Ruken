import { chicagoDayOf } from "../../lib/clock.ts";
import { seededNumber } from "../../lib/random.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { aiCallRow, lineRow, noticeRow } from "./lines.ts";
import type { AiBudget, AiCallLine, Detail, NewAiCall, NewLine, NewNotice, RecordAsk, RecordLine, RecordShow, SpotCheck } from "./ports.ts";

type Tx = Prisma.TransactionClient;

/** Writes one line in the transaction of its press, so neither can commit without the other. */
export async function appendRecord(tx: Tx, line: NewLine): Promise<void> {
  await tx.staffRecord.create({ data: lineRow(line) });
}

/** Writes one AI call, counts its cost against the month, and answers its id. */
export async function recordAiCall(tx: Tx, call: NewAiCall): Promise<string> {
  const { id } = await tx.aiCall.create({ data: aiCallRow(call), select: { id: true } });
  // With no row the limit is 0, so nothing that costs was asked and there is nothing to count.
  if (call.costMicros) await tx.aiBudget.updateMany({
    where: { month: monthOf(call.at) }, data: { spentMicros: { increment: call.costMicros } },
  });
  return id;
}

/** Tells one person one thing, in the transaction of the press it is about. */
export async function tell(tx: Tx, notice: NewNotice): Promise<void> {
  await tx.moderationNotice.create({ data: noticeRow(notice) });
}

const PAGE = 50;
type Place = { at: Date; id: string };

function encode({ at, id }: Place) {
  return btoa(at.toISOString() + "/" + id).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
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
const older = (place: Place | null) => place
  ? { OR: [{ at: { lt: place.at } }, { at: place.at, id: { lt: place.id } }] } : {};

/** Matches what was typed as it is: Prisma leaves LIKE's own signs in it. */
function holding(search: string | undefined) {
  const typed = search?.trim().replace(/[\\%_]/g, "\\$&");
  return typed ? { contains: typed, mode: "insensitive" as const } : null;
}

/** The names of the members among these ids. Someone who left has none. */
async function namesOf(ids: (string | null)[]) {
  const people = await prisma().user.findMany({
    where: { id: { in: [...new Set(ids.filter(id => id !== null))] }, status: { not: "deleted" } }, select: { id: true, name: true },
  });
  const names = new Map(people.map(({ id, name }) => [id, name]));
  return (id: string | null) => id === null ? null : names.get(id) ?? null;
}

const signIns = { OR: [{ action: "sign_in" }, { action: { startsWith: "sign_in." } }] };
const lookUps = { action: { in: ["account.open", "account.details"] } };
const shown: Record<RecordShow, Prisma.StaffRecordWhereInput> = {
  presses: { actor: { not: "ai" }, NOT: [signIns, lookUps] }, ai: { actor: "ai" }, look_ups: lookUps, sign_ins: signIns,
};

/** Lines, newest first, 50 at a time. Null for a cursor this did not make. */
export async function recordLines({ see, show, search, cursor = null }: RecordAsk & { show?: RecordShow }) {
  const place = cursor === null ? null : decode(cursor);
  if (cursor !== null && !place) return null;
  const held = holding(search);
  const rows = await prisma().staffRecord.findMany({
    where: { AND: [
      see === "every" ? {} : { actorId: see.own }, show ? shown[show] : {}, older(place),
      held ? { OR: [{ action: held }, { subjectKind: held }, { subjectId: held }] } : {},
    ] },
    orderBy: newest, take: PAGE + 1,
  });
  const page = rows.slice(0, PAGE);
  const name = await namesOf(page.flatMap(row => [row.actorId, row.subjectId]));
  const lines = page.map((row): RecordLine => ({ ...row, at: row.at.toISOString(), detail: row.detail as Detail | null,
    actorName: name(row.actorId), subjectName: name(row.subjectId) }));
  return { lines, next: rows.length > PAGE ? encode(page.at(-1)!) : null };
}

async function callLines(rows: Prisma.AiCallGetPayload<object>[]) {
  const name = await namesOf(rows.flatMap(row => [row.askedById, row.subjectId]));
  return rows.map((row): AiCallLine => ({
    id: row.id, at: row.at.toISOString(), port: row.port, adapter: row.adapter, purpose: row.purpose,
    subjectKind: row.subjectKind, subjectId: row.subjectId, subjectName: name(row.subjectId),
    verdict: row.verdict, sure: row.sure, costMicros: Number(row.costMicros),
    askedById: row.askedById, askedByName: name(row.askedById), question: row.question, answer: row.answer,
  }));
}

/** AI calls, newest first, 50 at a time. A person's own are the ones they asked for. */
export async function aiCalls({ see, search, cursor = null }: RecordAsk) {
  const place = cursor === null ? null : decode(cursor);
  if (cursor !== null && !place) return null;
  const held = holding(search);
  const rows = await prisma().aiCall.findMany({
    where: { AND: [
      see === "every" ? {} : { askedById: see.own }, older(place),
      held ? { OR: [{ purpose: held }, { subjectKind: held }, { subjectId: held }] } : {},
    ] },
    orderBy: newest, take: PAGE + 1,
  });
  const page = rows.slice(0, PAGE);
  return { calls: await callLines(page), next: rows.length > PAGE ? encode(page.at(-1)!) : null };
}

const A_WEEK = 5;
const LAST_CHECKED = 60;
const day = (at: Date) => new Date(chicagoDayOf(at.getTime()) + "T00:00:00Z");

/** The Monday of the Chicago week. */
function weekOf(at: Date) {
  const monday = day(at);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return monday;
}

function monthOf(at: Date) {
  const first = day(at);
  first.setUTCDate(1);
  return first;
}

/** This week's five: those already checked, then the rest in an order the seed decides. */
async function picked(db: Tx, seed: string, now: Date) {
  const week = weekOf(now);
  // A Chicago Monday starts after midnight UTC, so this reads a few hours too many and the filter drops them.
  const calls = await db.aiCall.findMany({
    where: { port: "decisions", at: { gte: week, lte: now } }, select: { id: true, at: true, spotCheck: { select: { agreed: true } } },
  });
  return calls.filter(({ at }) => weekOf(at).getTime() === week.getTime())
    .map(({ id, spotCheck }) => ({ id, agreed: spotCheck?.agreed ?? null, place: seededNumber(seed, id) }))
    .sort((a, b) => Number(a.agreed === null) - Number(b.agreed === null) || a.place - b.place || (a.id < b.id ? -1 : 1))
    .slice(0, A_WEEK);
}

/** The week's five `Decisions` calls to check again, or as many as there are. Keep one seed for the whole week. */
export async function spotChecks(seed: string, now: Date): Promise<SpotCheck[]> {
  const five = await picked(prisma(), seed, now);
  const rows = await prisma().aiCall.findMany({ where: { id: { in: five.map(({ id }) => id) } } });
  const lines = new Map((await callLines(rows)).map(line => [line.id, line]));
  return five.map(({ id, agreed }) => ({ ...lines.get(id)!, agreed }));
}

/** Answers one of the week's five. 404 for any other call, 409 for one that has an answer. */
export async function answerSpotCheck(tx: Tx, input: { aiCallId: string; checkedById: string; agreed: boolean; seed: string; now: Date }) {
  const { aiCallId, checkedById, agreed, seed, now } = input;
  const call = (await picked(tx, seed, now)).find(({ id }) => id === aiCallId);
  if (!call) return 404;
  // The key decides between two people answering at once.
  const { count } = await tx.aiSpotCheck.createMany({
    data: { aiCallId, week: weekOf(now), checkedById, agreed, at: now }, skipDuplicates: true,
  });
  return count ? { agreed } : 409;
}

/** How often people disagreed, over the last 60 calls they checked. */
export async function disagreeRate() {
  const last = await prisma().aiSpotCheck.findMany({
    orderBy: [{ at: "desc" }, { aiCallId: "desc" }], take: LAST_CHECKED, select: { agreed: true },
  });
  return { checked: last.length, disagreed: last.filter(({ agreed }) => !agreed).length };
}

/** This month's AI limit. No row is a limit of 0, and at the limit every port answers as `off` does. */
export async function aiBudget(now: Date): Promise<AiBudget> {
  const row = await prisma().aiBudget.findUnique({ where: { month: monthOf(now) } });
  const limitMicros = Number(row?.limitMicros ?? 0), spentMicros = Number(row?.spentMicros ?? 0);
  return { limitMicros, spentMicros, reached: spentMicros >= limitMicros };
}

/** Sets this month's limit, and leaves what is spent. */
export async function setAiLimit(tx: Tx, input: { limitMicros: number; changedById: string; now: Date }): Promise<void> {
  const { limitMicros, changedById, now } = input;
  const month = monthOf(now), update = { limitMicros, changedById, changedAt: now };
  await tx.aiBudget.upsert({ where: { month }, create: { month, ...update }, update });
}
