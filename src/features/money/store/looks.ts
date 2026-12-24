import { createHash } from "node:crypto";
import { systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { monthOf } from "../calendar.ts";
import { movesTo, notFound, type Asked } from "../looks.ts";
import type { Found } from "../ports.ts";
import { inLedger, openMonth, postEntry } from "./ledger.ts";
import { callsOf, dropWays, holdPayout, movePayout, noteCall } from "./payday.ts";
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
 */
export const keepLook = (id: string, found: Found, clock: Clock = systemClock): Promise<Looked> => inLedger(async tx => {
  const payout = await holdPayout(tx, id), { state, userId, wayId, providerId } = payout, now = new Date(clock.epochMs());
  if (!isAsked(state) || !userId) return "same";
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
  if ("none" in found) {
    const { lost } = notFound(await callsOf(tx, id), now);
    await note("none");
    if (state !== "sending") return "same";
    if (!lost) return stays("none");
    // The reason is the last one heard. It was about a second try, so it marks no bank or wallet.
    await movePayout(tx, payout, ["failed"], { providerId: null, reason: lost, now });
    return "moved";
  }
  if (await tx.payout.count({ where: { providerId: found.id, id: { not: id } } })) {
    await note("another:" + found.id);
    console.error(`Payout ${id} was found with the number of another one`);
    return stays("odd");
  }
  // Its own number is written once. Another one for the same key is kept here, before the answer, so that the answer is the last row.
  if (providerId && providerId !== found.id && !await tx.payoutCall.count({ where: { payoutId: id, answer: "number:" + found.id } })) await note("number:" + found.id);
  await note(found.status);

  const cost = `payout:${id}:cost` as const;
  // A fee that is another one later is for two people to put right with a fix.
  if (found.feeCents && !await tx.journalEntry.count({ where: { idempotencyKey: cost } })) {
    await postEntry(tx, { key: cost, period: await openMonth(tx, monthOf(now.getTime())), kind: "payout_cost", lines: [["platform:costs", BigInt(found.feeCents)], ["coinflow:held", -BigInt(found.feeCents)]] });
  }
  const moves = movesTo(state, found.status);
  const reason = found.reason ?? "other", ended = moves.at(-1);
  await movePayout(tx, payout, moves, { providerId: found.id, reason, now });
  // A bank or a wallet that is to blame isn't used again. A way that is gone was deleted with its account.
  if ((ended === "failed" || ended === "returned") && (reason === "bank" || reason === "wallet")) await markWay(tx, wayId, { refusedAt: now });
  return moves.length ? "moved" : "same";
});
