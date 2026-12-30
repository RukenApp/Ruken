import { systemClock, type Clock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  addMonths,
  anyPaid,
  canGiveBack,
  daysOf,
  disputeCase,
  disputeCases,
  disputeFee,
  disputesToAnswer,
  disputesWaiting,
  fightDispute,
  GIVE_BACK_ASK,
  lossNow,
  lossOf,
  monthOf,
  playedFrom,
  refundsIn,
  settleFight,
  type DisputeCase,
  type DisputeReply,
} from "../../money/money.ts";
import { appendRecord, namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { aloneWith, askAboutMoney, linesSince, openAsks, stillHere, takeStanding } from "../repository.ts";
import { ASK_WHY_LONGEST } from "./asks.browser.ts";
import { giveBackAsks, refundAsks, yesTo } from "./asks.ts";
import { isCodeProblem, noCode, typedCode } from "./codes.ts";
import {
  FIGHT_LONGEST,
  type DisputeRow,
  type DisputesRow,
  type DisputesView,
  type DisputeView,
} from "./disputes.browser.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./fields.ts";
import type { Access, PressRun } from "./shell.ts";
import { giveBackOver, placesOf, tellToGiveBack, whoseIs } from "./disputes-yes.ts";

const { shell, secondYes } = pickStaffWords("en"),
  { disputes: w } = pickMoneyDeskWords("en");
const MOVE = ["money_move"] as const;
/** `alone`: nobody else could say yes. `own`: it is this person's money, and somebody else can answer. */
async function standsFor(access: Access, found: DisputeCase, now: Date) {
  const whose = await whoseIs(found, now),
    alone = await aloneWith(MOVE, { writer: "", reporters: [...whose, access.userId] }),
    theirs = whose.includes(access.userId);
  return { alone, theirs, own: theirs && !alone };
}

/** What the asks that wait mean to this person. */
const seatIn = (asks: Awaited<ReturnType<typeof giveBackAsks>>): DisputeRow["ask"] =>
  asks.some(({ seat }) => seat === "second" || seat === "alone") ? "yours" : asks.length ? "asked" : null;

/** Refunds and disputes. */
export async function disputesRoom(access: Access, root: AppRoot, clock: Clock = systemClock): Promise<DisputesView> {
  const now = new Date(clock.epochMs()),
    month = monthOf(now.getTime()),
    months = [month, addMonths(month, -1)];
  const cases = await disputeCases(now),
    asks = await giveBackAsks(access),
    name = await namesOf(cases.flatMap(({ buyerId }) => buyerId ?? []));
  const given = await linesSince(["refund.done"], daysOf(months[1]!).from),
    refunds = await Promise.all(
      months.map(async month => {
        const { from, until } = daysOf(month),
          lines = given.filter(({ at }) => at >= from.toISOString() && at < until.toISOString());
        return { month, ...(await refundsIn(month)), by: [...new Set(lines.map(({ actorName }) => actorName))] };
      }),
    );
  const { rows, sure } = await disputesWaiting(root, now);
  return {
    rows: cases.map(({ id, buyerId, cents, thing, state, respondBy, answer, endedAt }) => ({
      id,
      name: buyerId && name(buyerId),
      cents,
      thing,
      state,
      by: respondBy.toISOString(),
      ask: seatIn(asks.filter(({ dispute }) => dispute === id)),
      giving: answer === "give_back",
      endedAt: endedAt?.toISOString() ?? null,
    })),
    coming: rows.map(({ cents, respondBy }) => ({ cents, by: respondBy.toISOString() })),
    sure,
    refunds,
    asks: (await refundAsks(access)).filter(({ seat }) => seat === "second" || seat === "alone"),
  };
}

/** What the list of money rooms says of them, or null while nobody ever paid. */
export async function disputesRow(access: Access): Promise<DisputesRow | null> {
  if (!(await anyPaid())) return null;
  const asks = await giveBackAsks(access);
  return {
    n: (await disputesToAnswer()).filter(id => !asks.some(({ dispute }) => dispute === id)).length,
    ask: seatIn(asks),
  };
}

/** One dispute. */
export async function disputeRoom(access: Access, id: string, clock: Clock = systemClock): Promise<DisputeView> {
  const found = await disputeCase(id),
    now = new Date(clock.epochMs());
  if (!found) throw new GameError(shell.changed, 404);
  const { buyerId, cents, thing, game, gameId, state, respondBy, reason, paidAt, until, answer, answeredAt, turn } =
      found,
    open = state === "open",
    can = may(access.staff.job, access.staff.ticks, "money_move");
  const name = await namesOf(buyerId ? [buyerId] : []),
    line =
      answer && answeredAt
        ? (await linesSince(["dispute.fight", "dispute.give_back"], answeredAt)).find(
            ({ subjectId }) => subjectId === id,
          )
        : undefined;
  const loss = state === "won" ? null : state === "lost" ? await lossOf(id) : await lossNow(id, now),
    stands = open && can ? await standsFor(access, found, now) : { own: false, alone: false };
  return {
    now: now.getTime(),
    id,
    payment: found.moneyInId,
    name: buyerId && name(buyerId),
    cents,
    thing,
    game,
    state,
    by: respondBy.toISOString(),
    reason,
    paidAt: paidAt.toISOString(),
    played: buyerId ? await playedFrom(buyerId, gameId, paidAt, until) : null,
    answer,
    answered: answer &&
      answeredAt && {
        at: answeredAt.toISOString(),
        who: line?.actorName ?? null,
        words: answer === "fight" ? (line?.why ?? null) : null,
      },
    losing: loss && (await placesOf(loss)),
    fee: await disputeFee(id),
    turned: turn > (state === "lost" ? 1 : 0),
    can,
    own: stands.own,
    alone: stands.alone,
    ask: (await giveBackAsks(access, id))[0] ?? null,
  };
}

/** The page as it is after a press. One that was refused gets it too, with why. */
async function disputeNow(access: Access, id: string, says?: string | null) {
  const now = await disputeRoom(access, id);
  return says ? Response.json({ says, now }, { status: 409 }) : Response.json(now);
}

/**
 * Answers a dispute: `{ fight }` with the words for the bank, by one person, or `{ giveBack, why, code, alone }`, which asks for a second yes. `alone` is what
 * their page said: that nobody else can say yes. Then the one press asks and says yes.
 */
export const answerDispute: PressRun = async (access, fields, { params: { dispute: id = "" }, locals: { root } }) => {
  const fight = Object.hasOwn(fields, "fight"),
    words = typedIn(fight ? fields.fight : fields.why, fight ? FIGHT_LONGEST : ASK_WHY_LONGEST),
    code = fight ? null : typedCode(fields.code, root),
    { alone } = fields;
  if (
    !words ||
    (fight
      ? !only(fields, "fight")
      : !only(fields, "giveBack", "why", "code", "alone") ||
        fields.giveBack !== true ||
        !code ||
        typeof alone !== "boolean")
  )
    return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  const found = await disputeCase(id);
  if (!found || !(await stillHere(access.staff))) return empty(404);
  if (found.state !== "open") return disputeNow(access, id, w.over);
  if ((await openAsks([GIVE_BACK_ASK], id)).length) return disputeNow(access, id, secondYes.already);
  if (!code) return sendFight(access, found, words, root);
  // Coinflow may have an answer that nobody is sure of. It says so first, because it can't take that one back.
  const sent = await settleFight(root, id);
  if (sent) return disputeNow(access, id, NOT_SENT[sent]);
  try {
    const made = await askAboutMoney(
      { staff: access.staff, press: { ...pressOf(access), why: words } },
      {
        kind: GIVE_BACK_ASK,
        subject: { kind: "dispute", id },
        why: words,
        room: "money",
        detail: { cents: found.cents },
      },
      async (tx, at) => {
        await canGiveBack(tx, id).catch(giveBackOver);
        return { cents: found.cents, first: await whoseIs(found, at, tx) };
      },
      { code, ...(alone === true && { alone: ask => yesTo(access, ask, GIVE_BACK_ASK, root) }) },
    );
    if (made.no !== null)
      return made.no === "missing"
        ? empty(404)
        : isCodeProblem(made.no)
          ? noCode(made.no)
          : disputeNow(access, id, secondYes.already);
    return disputeNow(access, id, made.done ? await tellToGiveBack(root, id) : null);
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    return disputeNow(access, id, cause.message);
  }
};
/** Why an answer isn't Coinflow's now, or why the page isn't as it was. */
const NOT_SENT = {
  "too-late": w.late,
  unsure: w.unsureFight,
  over: w.over,
  moved: w.moved,
  sending: w.sending,
  unknown: w.unknown,
  asked: secondYes.already,
} satisfies Partial<Record<DisputeReply, string>>;

async function sendFight(access: Access, found: DisputeCase, words: string, root: AppRoot) {
  const { id } = found,
    { own, theirs } = await standsFor(access, found, new Date(systemClock.epochMs()));
  if (own) return disputeNow(access, id, w.yours);
  // The line is kept before Coinflow is asked, so the record has all that was ever sent, whatever becomes of it.
  const said = await fightDispute(root, id, words, undefined, undefined, async (tx, at) => {
    await appendRecord(tx, {
      actor: "person",
      actorId: access.userId,
      job: access.staff.job,
      doneAlone: theirs,
      why: words,
      at,
      action: "dispute.fight",
      room: "money",
      subjectKind: "dispute",
      subjectId: id,
      detail: { cents: found.cents },
    });
  });
  return said === "missing" ? empty(404) : disputeNow(access, id, said === "done" ? null : NOT_SENT[said]);
}
