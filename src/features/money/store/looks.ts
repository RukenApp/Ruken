import { createHash } from "node:crypto";
import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { monthOf } from "../calendar.ts";
import {
  DOUBT_MS,
  doubtsPaid,
  isAnother,
  isBack,
  lastSearch,
  LOOK_DAYS,
  mayHaveArrived,
  movesTo,
  movesWritten,
  notFound,
  stillWritten,
  type Asked,
  type Written,
} from "../looks.ts";
import type { Found } from "../ports.ts";
import { oddOnes, silentOnes } from "./cash-out.ts";
import { inLedger, openMonth, postEntry, type LedgerTx } from "./ledger.ts";
import { callsOf, dropWays, holdPayout, movePayout, noteCall } from "./payday.ts";
import { markWay } from "./ways.ts";
import { alarm } from "../../../lib/server/alarm.ts";

// What the provider says became of a payout after it was sent, and what that changes. It is asked between transactions, in `payday.ts`
// and `daily.ts`, and nobody here asks it.

/** Another order each time, so that the same few it never answers about don't hold up all the others for good. */
const inTurn = <One extends { id: string }>(ones: readonly One[], now: number): One[] =>
  ones
    .map(one => ({
      one,
      turn: createHash("sha256")
        .update(one.id + " " + now)
        .digest("hex"),
    }))
    .sort((a, b) => (a.turn < b.turn ? -1 : 1))
    .map(({ one }) => one);

const MINUTE_MS = 60_000,
  DAY_MS = 24 * 60 * MINUTE_MS;
/** One that was only just sent has its answer written down first. */
const YOUNG_MS = 2 * MINUTE_MS;
/** What to ask about each hour: first every payout nobody knows about, and then those the provider has and hasn't handed over. A cash-out by Ruken is one like any other, and `own` says which that is. */
export async function payoutsOut(clock: Clock = systemClock): Promise<{ id: string; own: boolean }[]> {
  const now = clock.epochMs(),
    old = { lte: new Date(now - YOUNG_MS) },
    select = { id: true, userId: true } as const;
  const sending = await prisma().payout.findMany({ where: { state: "sending", sendingAt: old }, select });
  const sent = await prisma().payout.findMany({ where: { state: "sent", sentAt: old }, select });
  return [...inTurn(sending, now), ...inTurn(sent, now)].map(({ id, userId }) => ({ id, own: userId === null }));
}

/** Every payout that ended, for as many days as `LOOK_DAYS` says. One that is back is asked about after that too while nobody answers, because its person or the next cash-out waits for that. Those that are back come first: there are few, and a day without a look at one can hold up its person's pay. */
export async function payoutsEnded(clock: Clock = systemClock): Promise<{ id: string }[]> {
  const since = (days: number) => ({ gte: new Date(clock.epochMs() - days * DAY_MS) }),
    silent = [...(await silentOnes("makers")), ...(await silentOnes("ruken"))];
  const ended = await prisma().payout.findMany({
      where: {
        OR: [
          { state: "paid", paidAt: since(LOOK_DAYS.paid) },
          { state: { in: ["failed", "returned"] }, endedAt: since(LOOK_DAYS.back) },
          {
            state: { in: ["paid", "failed", "returned"] },
            calls: { some: { what: "written", at: since(LOOK_DAYS.back) } },
          },
          { id: { in: silent.map(({ id }) => id) } },
        ],
      },
      select: { id: true, state: true },
    }),
    turns = (paid: boolean) =>
      inTurn(
        ended.filter(({ state }) => (state === "paid") === paid),
        clock.epochMs(),
      );
  return [...turns(false), ...turns(true)];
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
export const keepLook = (id: string, found: Found, clock: Clock = systemClock): Promise<Looked> =>
  inLedger(async tx => {
    const payout = await holdPayout(tx, id),
      { state, userId, wayId, providerId } = payout,
      now = new Date(clock.epochMs());
    if (!isAsked(state)) return "same";
    const note = (answer: string) => noteCall(tx, id, "find", answer, now);
    /** It stays where it is, and that may be all there is to know: then a bank or wallet nobody needs any more goes. */
    const stays = async (looked: Looked) => {
      await dropWays(tx, userId, now);
      return looked;
    };

    if ("down" in found) {
      await note("down");
      return stays("down");
    }
    const calls = await callsOf(tx, id);
    if ("none" in found) {
      const { lost } = notFound(calls, now);
      await note("none");
      if (state !== "sending") return "same";
      if (!lost) return stays("none");
      // The reason is the last one heard. It was about a second try, so it marks no bank or wallet.
      await movePayout(tx, payout, ["failed"], { providerId: null, reason: lost, now });
      return "moved";
    }
    if (await tx.payout.count({ where: { providerId: found.id, id: { not: id } } })) {
      const other = "another:" + found.id;
      await note(other);
      // Two people entered what the provider wrote about this very answer, so it is nothing new.
      if (stillWritten(calls, other)) return stays("same");
      alarm(`Payout ${id} was found with the number of another one`);
      return stays("odd");
    }
    // Its own number is written once. Another one for the same key is kept here, before the answer, so that the answer is the last row.
    if (providerId && providerId !== found.id && !calls.some(({ answer }) => answer === "number:" + found.id))
      await note("number:" + found.id);
    await note(found.status);
    if (stillWritten(calls, found.status)) return "same";

    const cost = `payout:${id}:cost` as const;
    // A fee that is another one later is for two people to put right with a fix.
    if (found.feeCents && !(await tx.journalEntry.count({ where: { idempotencyKey: cost } }))) {
      await postEntry(tx, {
        key: cost,
        period: await openMonth(tx, monthOf(now.getTime())),
        kind: "payout_cost",
        lines: [
          ["platform:costs", BigInt(found.feeCents)],
          ["coinflow:held", -BigInt(found.feeCents)],
        ],
      });
    }
    const moves = movesTo(state, found.status);
    const reason = found.reason ?? "other",
      ended = moves.at(-1);
    await movePayout(tx, payout, moves, { providerId: found.id, reason, now });
    // A bank or a wallet that is to blame isn't used again. A way that is gone was deleted with its account.
    if ((ended === "failed" || ended === "returned") && (reason === "bank" || reason === "wallet"))
      await markWay(tx, wayId, { refusedAt: now });
    return moves.length ? "moved" : "same";
  });

/** After this long nobody can explain a payout that is `sending`. */
const SENDING_MS = DAY_MS;
/** `userId` is null for a cash-out by Ruken. */
export interface Unexplained {
  id: string;
  userId: string | null;
  cents: number;
  state: Asked;
  sendingAt: Date;
  month: string;
  /** The provider answers about another payout. */ odd: boolean;
}
/**
 * Every payout nobody can explain, the oldest first, or `only` this one if it is such a payout. Someone writes to the provider about each, and two people enter its answer
 * with `coinflowSaid()`. One that is `paid` can only be in doubt once the search said `stuck` or something was written about it.
 * One the search answers about with another payout's number is here at once, also when it failed or came back: no later look has to explain that. Only one that is `sending` has its day first.
 */
export async function unexplained(
  clock: Clock = systemClock,
  only?: string,
  tx: LedgerTx = prisma(),
): Promise<Unexplained[]> {
  const now = clock.epochMs(),
    odd = new Set((await oddOnes(tx, { id: only })).map(({ id }) => id)),
    rows = await tx.payout.findMany({
      where: {
        ...(only !== undefined && { id: only }),
        OR: [
          { state: "sending", sendingAt: { lt: new Date(now - SENDING_MS) } },
          { state: "sent", sentAt: { lt: new Date(now - DOUBT_MS) } },
          { state: "paid", calls: { some: { OR: [{ what: "written" }, { what: "find", answer: "stuck" }] } } },
          { state: { in: ["sent", "paid", "failed", "returned"] }, id: { in: [...odd] } },
        ],
      },
      orderBy: [{ sendingAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        userId: true,
        sentCents: true,
        state: true,
        sendingAt: true,
        run: { select: { period: true } },
        calls: { orderBy: { at: "asc" }, select: { what: true, answer: true, at: true } },
      },
    });
  return rows.flatMap(({ id, userId, sentCents, state, sendingAt, run, calls }) =>
    !isAsked(state) ||
    sentCents === null ||
    !sendingAt ||
    (state === "paid" && !odd.has(id) && !doubtsPaid(calls, new Date(now)))
      ? []
      : [{ id, userId, cents: sentCents, state, sendingAt, month: run.period, odd: odd.has(id) }],
  );
}

/**
 * `off`: there is no provider. `down`: the search doesn't answer, so nothing is entered. `state`: this answer can't be entered for a payout that stands there.
 * `early`: it can still explain itself. `number`: the provider's number is missing, or is another payout's. `old`: the search was asked
 * too long ago. `changed`: the payout moved, or the search says something else, since the first of the two asked. Then their ask is over.
 */
export type WrittenProblem = "off" | "down" | "state" | "early" | "number" | "old" | "changed";
export class WrittenRefused extends Error {
  override readonly name = "WrittenRefused";
  readonly problem: WrittenProblem;
  constructor(problem: WrittenProblem) {
    super(problem);
    this.problem = problem;
  }
}

/** Where a payout stands, and what the search said of it last. The first press keeps this with its ask, and the second compares. */
export interface Stands {
  state: Asked;
  turn: number;
  search: string;
}
/** Null for a payout the provider was never asked to send. */
export async function standsAt(id: string, tx: LedgerTx = prisma()): Promise<Stands | null> {
  const payout = await tx.payout.findUnique({ where: { id }, select: { state: true, turn: true } });
  return payout && isAsked(payout.state)
    ? { state: payout.state, turn: payout.turn, search: lastSearch(await callsOf(tx, id))?.answer ?? "none" }
    : null;
}

/**
 * What the provider wrote: its own number for the payout comes with all but `never-sent`, and with that too for a payout that has one. Then it is that number or another one the search gave
 * for it, so nobody enters what was written about something else.
 */
export interface WrittenAnswer {
  payoutId: string;
  said: Written;
  number: string | null;
}
/** Why it can't be entered now, or null. For the one who asks, and again with the yes. A return can be entered for a `paid` one at any time, because the search may never show it, and `arrived` as `mayHaveArrived()` has it. */
export async function writtenProblem(
  tx: LedgerTx,
  { payoutId, said, number }: WrittenAnswer,
  clock: Clock = systemClock,
): Promise<WrittenProblem | null> {
  const payout = await tx.payout.findUnique({ where: { id: payoutId }, select: { state: true, providerId: true } });
  if (!payout || !isAsked(payout.state)) return "state";
  const [lost] = await unexplained(clock, payoutId, tx),
    calls = await callsOf(tx, payoutId),
    after = said === "arrived" && mayHaveArrived(payout.state, calls);
  if (!movesWritten(payout.state, said, lost?.odd || after)) return "state";
  if (!lost && !after && !(payout.state === "paid" && said === "came-back")) return "early";
  if (said === "never-sent" && !payout.providerId) return number === null ? null : "number";
  if (
    !number ||
    !/^\S{1,200}$/.test(number) ||
    (await tx.payout.count({ where: { providerId: number, id: { not: payoutId } } }))
  )
    return "number";
  // An answer about a number we never saw for this payout is about something else.
  return payout.providerId && payout.providerId !== number && !calls.some(({ answer }) => answer === "number:" + number)
    ? "number"
    : null;
}

/** The search has to be asked right before each press, so this is how old its answer may be. */
const HEARD_MS = 2 * MINUTE_MS;
/**
 * Enters what the provider answered in writing, which two people agreed on, and moves the payout there. It belongs in the transaction of the second yes,
 * under the ledger's lock, which is taken before the ask's row, and right after `askAbout()`. `asked` is what `askAbout()` answered before the first press. It throws
 * `WrittenRefused` when it can't be entered any more, and then no yes is kept either. It counts until the search says something else than now, also when that is another payout's number.
 */
export async function coinflowSaid(
  tx: LedgerTx,
  answer: WrittenAnswer,
  asked: Stands,
  clock: Clock = systemClock,
): Promise<Asked> {
  const { payoutId: id, said, number } = answer,
    payout = await holdPayout(tx, id),
    now = new Date(clock.epochMs());
  const search = lastSearch(await callsOf(tx, id));
  // The hour can have asked since the second look. Then nothing new is known of this one, and the ask still waits.
  if (search?.answer === "down") throw new WrittenRefused("down");
  if (!search || search.answer !== asked.search || payout.state !== asked.state || payout.turn !== asked.turn)
    throw new WrittenRefused("changed");
  if (now.getTime() - search.at.getTime() > HEARD_MS) throw new WrittenRefused("old");
  const problem = await writtenProblem(tx, answer, clock),
    moves = movesWritten(asked.state, said, isAnother(asked.search));
  if (problem || !moves) throw new WrittenRefused(problem ?? "state");

  await noteCall(tx, id, "written", [said, asked.search, ...(number === null ? [] : [number])].join(" "), now);
  // One that came back did so because of where it went. A way that is gone was deleted with its account.
  const where = { id: payout.wayId };
  const way =
    said !== "came-back"
      ? null
      : payout.userId
        ? await tx.payoutWay.findUnique({ where, select: { kind: true } })
        : await tx.rukenWay.findUnique({ where, select: { kind: true } });
  await movePayout(tx, payout, moves, {
    providerId: number,
    reason: way ? (way.kind === "bank" ? "bank" : "wallet") : said === "never-sent" ? "not-sent" : "other",
    now,
  });
  // One that was back already says nothing about a bank or wallet that was saved again since.
  if (way)
    await markWay(
      tx,
      payout.wayId,
      { refusedAt: now },
      isBack(asked.state) ? (payout.endedAt ?? undefined) : undefined,
    );
  return moves.at(-1) ?? asked.state;
}
