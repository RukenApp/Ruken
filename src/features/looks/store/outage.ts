// How the AI is doing: what was paid for, when it fails, and telling the owner.
import { prisma } from "../../../lib/server/db.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import {
  type AiHold,
  aiStops,
  appendRecord,
  cameTo,
  chicagoDay,
  type FreeAiCall,
  lastCalls,
  lastDone,
  lockAiLimit,
  looksOn,
  otherSince,
  recordAiCall,
  settle,
} from "../../record/record.ts";
import type { Shut } from "../ports.ts";
import { write } from "./claim.ts";
import { type Answered, before, DAY, type Kept, type Row, still, type Tx } from "./rows.ts";

/** What a paid look and a free one are called in the AI's calls, and writing down what is said in a clip. */
export const PAID = "look",
  FREE = "look_free",
  HEARD = "look_hear";
/** The answers of a checker that is broken, or that changed, and of one that turns us away. `SILENT` say nothing about our key or our credit. */
const SILENT = ["later", "mistake"];
const FAILED = ["later", "refused", "unread", "mistake"],
  SHUT = ["key", "money"],
  IN_A_ROW = 5,
  REST_MS = 10 * 60_000;

type Paid = { at: Date; answer: string | null; personId: string | null };
/** The newest paid looks, the newest first, and whose post each was about. */
async function lastPaid(db: Tx, take: number): Promise<Paid[]> {
  const calls = await lastCalls(db, PAID, take);
  const looks = await db.aiLook.findMany({
    where: { OR: calls.map(({ subjectKind, subjectId }) => ({ kind: subjectKind ?? "", thingId: subjectId ?? "" })) },
    select: { kind: true, thingId: true, personId: true },
  });
  return calls.map(({ at, answer, subjectKind, subjectId }) => ({
    at,
    answer,
    personId: looks.find(({ kind, thingId }) => kind === subjectKind && thingId === subjectId)?.personId ?? null,
  }));
}
/** What the checker said about a post, and not that it was slow or down. */
const abouts = (calls: Paid[]) => calls.filter(({ answer }) => answer !== "later");
/** Five in a row that gave us nothing. */
const useless = (calls: Paid[]) =>
  calls.length === IN_A_ROW && calls.every(({ answer }) => answer && FAILED.includes(answer));
/** The same, when it is enough to rest. What was said about posts counts only for posts by more than one person, so nobody stops the looks alone. */
const failing = (calls: Paid[]) => useless(calls) && new Set(abouts(calls).map(({ personId }) => personId)).size !== 1;
/** Whether the paid looks rest: for 10 minutes after the last of five that failed. */
export async function isResting(now: Date) {
  const last = await lastPaid(prisma(), IN_A_ROW);
  return failing(last) && now.getTime() - last[0]!.at.getTime() < REST_MS;
}

/** How many looks since then came to nothing. One that is over can have done so too: the checker refused, or we couldn't read what it said. */
async function lookedInVain(since: Date) {
  const over = await prisma().aiLook.findMany({
    where: { doneAt: { gte: since }, state: { in: ["gave_up", "skipped", "done"] } },
    select: { state: true, aiCallId: true },
  });
  const nothing = await cameTo(
    prisma(),
    over.flatMap(({ state, aiCallId }) => (state === "done" && aiCallId ? aiCallId : [])),
    ["refused", "unread"],
  );
  return over.filter(({ state, aiCallId }) => state !== "done" || (aiCallId && nothing.has(aiCallId))).length;
}

/** The looks since this day began in Chicago that gave an answer, in full or by the free checker, and the posts that nothing looked at. */
export async function looksToday(now: Date) {
  const { from } = chicagoDay(now),
    looks = (purpose: string) => otherSince(prisma(), purpose, { gte: from }, [...FAILED, ...SHUT]);
  const [paid, free, missed] = await Promise.all([looks(PAID), looks(FREE), lookedInVain(from)]);
  return { paid, free, missed };
}

/**
 * Why nothing looks at new posts, though the looks are on, or null while something does. There is no checker. Or the full check can't
 * run, and the free one was turned away for the same key or credit when it last said anything of those. Once a day goes by with no post
 * to look at, nobody knows, so it answers null. While the full check rests until a person ends that, it stays so.
 */
export async function shutOut(looker: Pick<Looker, "name">, now: Date): Promise<Shut | null> {
  const db = prisma(),
    { looks, rests } = await looksOn(looker);
  if (!looks) return null;
  if (looker.name === "off") return "none";
  const [last] = await lastCalls(db, FREE, 1, SILENT),
    why = (["key", "money"] as const).find(one => one === last?.answer);
  if (
    !last ||
    !why ||
    (!rests && last.at <= before(now, DAY)) ||
    (await otherSince(db, PAID, { gt: last.at }, [...FAILED, ...SHUT]))
  )
    return null;
  return rests || (await aiStops(now)).stopOf("words") || (await isResting(now)) ? why : null;
}

/** Ends a look that found nothing to act on. */
export const close = (row: Row, state: "done" | "gave_up" | "skipped", now: Date) =>
  prisma().aiLook.updateMany({ where: still(row), data: { state, doneAt: now, leaseUntil: null } });

/**
 * Tells the Owner, whose Desk shows it for a day, and again a day later while it goes on. Five useless answers count once they are
 * about more than one person's posts. After that anyone's do, until the checker gives a useful one.
 */
async function tellOwner(tx: Tx, { at, answer }: FreeAiCall, aiCallId: string, paid: boolean) {
  const action = paid ? "ai.refused" : "ai.stopped",
    last = await lastDone(tx, action);
  if (last && last > before(at, DAY)) return;
  if (paid) {
    const five = await lastPaid(tx, IN_A_ROW);
    const goesOn = last && !(await otherSince(tx, PAID, { gt: last }, [...FAILED, ...SHUT]));
    if (!useless(five) || !abouts(five).length || (!failing(five) && !goesOn)) return;
  }
  await appendRecord(tx, { actor: "ai", at, action, room: "ai", aiCallId, ...(!paid && { detail: { why: answer! } }) });
}

/** Counts a call, and keeps its answer on the row until it is acted on, so a Worker that stops between the two asks nothing twice and loses no harm. */
export const count = (
  row: Row,
  hold: AiHold | null,
  call: FreeAiCall,
  costMicros: number,
  answer?: Omit<Answered, "kept"> & { kept: Omit<Kept, "aiCallId"> },
) =>
  prisma().$transaction(async tx => {
    // With the free checker turned away too, by the same key or for the same credit, nothing new is looked at.
    const failed = call.answer && (hold ? FAILED : SHUT).includes(call.answer);
    // Two that fail at once are counted one after the other, so the fifth is always seen as the fifth.
    if (failed) await lockAiLimit(tx);
    const aiCallId = hold ? await settle(tx, hold, { ...call, costMicros }) : await recordAiCall(tx, call);
    if (answer) await write(tx, row, { ...answer, kept: { ...answer.kept, aiCallId } }, call.at);
    if (failed) await tellOwner(tx, call, aiCallId, !!hold);
    return aiCallId;
  });
