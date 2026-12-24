import { createHash } from "node:crypto";
import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { monthOf } from "../calendar.ts";
import { lastSearch, movesTo, movesWritten, notFound, stillWritten, type Asked, type Written } from "../looks.ts";
import type { Found } from "../ports.ts";
import { inLedger, openMonth, postEntry, type LedgerTx } from "./ledger.ts";
import { callsOf, holdPayout, movePayout, noteCall } from "./payday.ts";
import { markWay } from "./ways.ts";

// What the provider says became of a payout after it was sent, and what that changes. It is asked between transactions, in `payday.ts`
// and `daily.ts`, and nobody here asks it.

/** Another order each time, so that the same few it never answers about don't hold up all the others for good. */
const inTurn = (ids: readonly { id: string }[], now: number) =>
  ids.map(({ id }) => ({ id, turn: createHash("sha256").update(id + " " + now).digest("hex") })).sort((a, b) => a.turn < b.turn ? -1 : 1).map(({ id }) => ({ id }));

const MINUTE_MS = 60_000, DAY_MS = 24 * 60 * MINUTE_MS;
/** One that was only just sent has its answer written down first. */
const YOUNG_MS = 2 * MINUTE_MS;
/** What to ask about each hour: first every payout nobody knows about, and then those the provider has and hasn't handed over. A cash-out by Ruken isn't one. */
export async function payoutsOut(clock: Clock = systemClock): Promise<{ id: string }[]> {
  const now = clock.epochMs(), old = { lte: new Date(now - YOUNG_MS) }, of = { kind: "makers" } as const;
  const sending = await prisma().payout.findMany({ where: { state: "sending", sendingAt: old, run: of }, select: { id: true } });
  const sent = await prisma().payout.findMany({ where: { state: "sent", sentAt: old, run: of }, select: { id: true } });
  return [...inTurn(sending, now), ...inTurn(sent, now)];
}

/** For how long one that ended is asked about each day. A bank can send money back days later, and one that failed can turn out to have gone. */
const LOOK_MS = 30 * DAY_MS;
/** Every payout that ended in the last 30 days. */
export async function payoutsEnded(clock: Clock = systemClock): Promise<{ id: string }[]> {
  const since = { gte: new Date(clock.epochMs() - LOOK_MS) };
  return inTurn(await prisma().payout.findMany({
    where: { run: { kind: "makers" }, OR: [{ state: "paid", paidAt: since }, { state: { in: ["failed", "returned"] }, endedAt: since }] }, select: { id: true },
  }), clock.epochMs());
}

const ASKED: readonly string[] = ["sending", "sent", "paid", "failed", "returned"] satisfies Asked[];
const isAsked = (state: string): state is Asked => ASKED.includes(state);

/**
 * `moved`: it stands somewhere else now, with every entry on the way. `same`: that was known, or changes nothing. `none`: the provider
 * doesn't find one we are still unsure about, and it is too early to believe that. `down`: no answer. `odd`: it answered with the number of another payout, so nothing was changed.
 */
export type Looked = "moved" | "same" | "none" | "down" | "odd";
/**
 * Writes down what the provider said about a payout, and moves it there, one drawn move after another. All of it is kept or none. The
 * provider's fee is posted once, the first time it names one. What it says of a payout that has ended is believed too, as often as it changes.
 * After two people entered its written answer, the search changes nothing until it says something else than it did then.
 */
export const keepLook = (id: string, found: Found, clock: Clock = systemClock): Promise<Looked> => inLedger(async tx => {
  const payout = await holdPayout(tx, id), { state, userId, wayId, providerId } = payout, now = new Date(clock.epochMs());
  if (!isAsked(state) || !userId) return "same";
  const note = (answer: string) => noteCall(tx, id, "find", answer, now);
  /** A bank or a wallet that is to blame isn't used again. A way that is gone was deleted with its account. */
  const move = async (to: readonly Asked[], number: string | null, reason: string) => {
    await movePayout(tx, payout, to, { providerId: number, reason, now });
    if ((to.at(-1) === "failed" || to.at(-1) === "returned") && (reason === "bank" || reason === "wallet")) await markWay(tx, wayId, { refusedAt: now });
  };

  if ("down" in found) {
    await note("down");
    return "down";
  }
  const calls = await callsOf(tx, id);
  if ("none" in found) {
    const { lost } = notFound(calls, now);
    await note("none");
    if (state !== "sending") return "same";
    if (!lost) return "none";
    await move(["failed"], null, lost);
    return "moved";
  }
  if (await tx.payout.count({ where: { providerId: found.id, id: { not: id } } })) {
    await note("another:" + found.id);
    console.error(`Payout ${id} was found with the number of another one`);
    return "odd";
  }
  // Its own number is written once. Another one for the same key is kept here, before the answer, so that the answer is the last row.
  if (providerId && providerId !== found.id && !calls.some(({ answer }) => answer === "number:" + found.id)) await note("number:" + found.id);
  await note(found.status);
  if (stillWritten(calls, found.status)) return "same";

  const cost = `payout:${id}:cost` as const;
  // A fee that is another one later is for two people to put right with a fix.
  if (found.feeCents && !await tx.journalEntry.count({ where: { idempotencyKey: cost } })) {
    await postEntry(tx, { key: cost, period: await openMonth(tx, monthOf(now.getTime())), kind: "payout_cost", lines: [["platform:costs", BigInt(found.feeCents)], ["coinflow:held", -BigInt(found.feeCents)]] });
  }
  const moves = movesTo(state, found.status);
  await move(moves, found.id, found.reason ?? "other");
  return moves.length ? "moved" : "same";
});

/** After this long nobody can explain a payout that is `sending`, and after this long one that is `sent`, or `paid` and `stuck` ever since. */
const SENDING_MS = DAY_MS, SENT_MS = 14 * DAY_MS;
export interface Unexplained { id: string; userId: string; cents: number; state: Asked; sendingAt: Date; month: string }
/** Every payout nobody can explain, the oldest first. Someone writes to the provider about each, and two people enter its answer with `coinflowSaid()`. */
export async function unexplained(clock: Clock = systemClock): Promise<Unexplained[]> {
  const now = clock.epochMs(), sent = new Date(now - SENT_MS);
  return prisma().$queryRaw<Unexplained[]>`
    SELECT p."id", p."userId", p."sentCents" AS "cents", p."state"::text AS "state", p."sendingAt", r."period" AS "month" FROM "Payout" p JOIN "PayRun" r ON r."id" = p."runId"
    WHERE r."kind" = 'makers' AND (p."state" = 'sending' AND p."sendingAt" < ${new Date(now - SENDING_MS)} OR p."state" = 'sent' AND p."sentAt" < ${sent}
      OR p."state" = 'paid' AND NOT EXISTS (SELECT 1 FROM "PayoutCall" w WHERE w."payoutId" = p."id" AND w."what" = 'written') AND (
        SELECT min(c."at") FROM "PayoutCall" c WHERE c."payoutId" = p."id" AND c."what" = 'find' AND c."answer" = 'stuck' AND NOT EXISTS (
          SELECT 1 FROM "PayoutCall" l WHERE l."payoutId" = p."id" AND l."what" = 'find' AND l."answer" NOT IN ('stuck', 'down') AND l."answer" NOT LIKE 'number:%' AND l."at" > c."at")) < ${sent})
    ORDER BY p."sendingAt", p."id"`;
}

/**
 * `off`: there is no provider. `down`: the search doesn't answer, so nothing is entered. `state`: this answer can't be entered for a payout that stands there.
 * `early`: it can still explain itself. `number`: the provider's number is missing, or is another payout's. `old`: the search was asked
 * too long ago. `changed`: the payout moved, or the search says something else, since the first of the two asked. Then their ask is over.
 */
export type WrittenProblem = "off" | "down" | "state" | "early" | "number" | "old" | "changed";
export class WrittenRefused extends Error {
  override readonly name = "WrittenRefused";
  constructor(readonly problem: WrittenProblem) { super(problem); }
}

/** Where a payout stands, and what the search said of it last. The first press keeps this with its ask, and the second compares. */
export interface Stands { state: Asked; turn: number; search: string }
/** Null for a payout the provider was never asked to send. */
export async function standsAt(id: string, tx: LedgerTx = prisma()): Promise<Stands | null> {
  const payout = await tx.payout.findUnique({ where: { id }, select: { state: true, turn: true, userId: true } });
  return payout?.userId && isAsked(payout.state) ? { state: payout.state, turn: payout.turn, search: lastSearch(await callsOf(tx, id))?.answer ?? "none" } : null;
}

/** What the provider wrote: its own number for the payout comes with all but `never-sent`. */
export interface WrittenAnswer { payoutId: string; said: Written; number: string | null }
/** Why it can't be entered now, or null. For the one who asks, and again with the yes. A return can be entered for a `paid` one at any time, because the search may never show it. */
export async function writtenProblem(tx: LedgerTx, { payoutId, said, number }: WrittenAnswer, clock: Clock = systemClock): Promise<WrittenProblem | null> {
  const payout = await tx.payout.findUnique({ where: { id: payoutId }, select: { state: true, userId: true, sendingAt: true, sentAt: true } }), now = clock.epochMs();
  if (!payout?.userId || !isAsked(payout.state) || !movesWritten(payout.state, said)) return "state";
  const { state, sendingAt, sentAt } = payout, over = (at: Date | null, ms: number) => !!at && now - at.getTime() > ms;
  if (state === "sending" ? !over(sendingAt, SENDING_MS) : state === "sent" && !over(sentAt, SENT_MS)) return "early";
  if (said === "never-sent") return null;
  return !number || !/^\S{1,200}$/.test(number) || await tx.payout.count({ where: { providerId: number, id: { not: payoutId } } }) ? "number" : null;
}

/** The search has to be asked right before each press, so this is how old its answer may be. */
const HEARD_MS = 2 * MINUTE_MS;
/**
 * Enters what the provider answered in writing, which two people agreed on, and moves the payout there. It belongs in the transaction of the second yes,
 * under the ledger's lock, which is taken before the ask's row, and right after `askAbout()`. `asked` is what `askAbout()` answered before the first press. It throws
 * `WrittenRefused` when it can't be entered any more, and then no yes is kept either. It counts until the search says something else than now.
 */
export async function coinflowSaid(tx: LedgerTx, answer: WrittenAnswer, asked: Stands, clock: Clock = systemClock): Promise<Asked> {
  const { payoutId: id, said, number } = answer, payout = await holdPayout(tx, id), now = new Date(clock.epochMs());
  const search = lastSearch(await callsOf(tx, id));
  if (!search || search.answer !== asked.search || payout.state !== asked.state || payout.turn !== asked.turn) throw new WrittenRefused("changed");
  if (now.getTime() - search.at.getTime() > HEARD_MS) throw new WrittenRefused("old");
  const problem = await writtenProblem(tx, answer, clock), moves = movesWritten(asked.state, said);
  if (problem || !moves) throw new WrittenRefused(problem ?? "state");

  await noteCall(tx, id, "written", [said, asked.search, ...(said === "never-sent" ? [] : [number])].join(" "), now);
  // One that came back did so because of where it went. A way that is gone was deleted with its account.
  const way = said === "came-back" ? await tx.payoutWay.findUnique({ where: { id: payout.wayId }, select: { kind: true } }) : null;
  await movePayout(tx, payout, moves, { providerId: number, reason: way ? way.kind === "bank" ? "bank" : "wallet" : said === "never-sent" ? "not-sent" : "other", now });
  if (way) await markWay(tx, payout.wayId, { refusedAt: now });
  return moves.at(-1)!;
}
