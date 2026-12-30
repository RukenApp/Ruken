import { systemClock, type Clock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  addMonths,
  anyPaid,
  broughtBy,
  canGiveBack,
  daysOf,
  disputeCase,
  disputeCases,
  disputeFee,
  DisputeOver,
  disputesToAnswer,
  disputesWaiting,
  fightDispute,
  GIVE_BACK_ASK,
  giveDisputeBack,
  lossNow,
  lossOf,
  monthOf,
  playedFrom,
  refundsIn,
  settleFight,
  splitsOf,
  type DisputeCase,
  type DisputeReply,
  type LedgerTx,
  type Loss,
} from "../../money/money.ts";
import { appendRecord, namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { aloneWith, askAboutMoney, linesSince, openAsks, stillHere, takeStanding } from "../repository.ts";
import { ASK_WHY_LONGEST } from "./asks.browser.ts";
import { giveBackAsks, isCodeProblem, noCode, refundAsks, typedCode, yesTo } from "./asks.ts";
import {
  FIGHT_LONGEST,
  type DisputeRow,
  type DisputesRow,
  type DisputesView,
  type DisputeView,
  type Losing,
} from "./disputes.browser.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell, secondYes } = pickStaffWords("en"),
  { disputes: w } = pickMoneyDeskWords("en");
const MOVE = ["money_move"] as const;

async function placesOf({ month, lines, makerUserId, again }: Loss): Promise<Losing> {
  const from = (...accounts: string[]) =>
    Number(
      lines.reduce(
        (all, [account, cents]) =>
          accounts.some(one => (one.endsWith(":") ? account.startsWith(one) : account === one)) ? all + cents : all,
        0n,
      ),
    );
  const cents = from("studios:"),
    name = await namesOf(makerUserId ? [makerUserId] : []);
  return {
    month,
    maker: cents ? { name: makerUserId && name(makerUserId), cents } : null,
    pool: from("pool:"),
    later: from("membership:later"),
    tax: from("tax:owed"),
    ruken: from("platform:revenue:"),
    costs: from("platform:costs"),
    again,
  };
}
/** What losing it now would take, by the books' own sums. */
export async function losingNow(id: string, now: Date): Promise<Losing | null> {
  const loss = await lossNow(id, now);
  return loss && placesOf(loss);
}

/** Whose money a dispute is about: whoever paid, and everyone who shares the studio it was paid to, or the one that brought the member. */
async function whoseIs(
  { id, buyerId, makerUserId, moneyInId }: DisputeCase,
  now: Date,
  tx?: LedgerTx,
): Promise<string[]> {
  const maker = makerUserId ?? (await broughtBy(moneyInId, tx)),
    sharers: string[] = [];
  if (maker) {
    const loss = await lossNow(id, now, tx),
      shares = await splitsOf([maker], tx);
    sharers.push(maker, ...(loss ? shares(maker, loss.month).map(({ userId }) => userId) : []));
  }
  return [...new Set([...(buyerId ? [buyerId] : []), ...sharers])];
}
/** The same for an ask to give one back, as it is now. */
export async function whoseDispute(id: string, now: Date, tx?: LedgerTx): Promise<string[]> {
  const found = await disputeCase(id, tx);
  return found ? whoseIs(found, now, tx) : [];
}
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

/** Tells Coinflow to give it back, once that is agreed. It says why when that isn't done. The daily job asks again when nobody knows. */
export async function tellToGiveBack(root: AppRoot, id: string): Promise<string | null> {
  const said = await giveDisputeBack(root, id);
  return said === "too-late" ? w.late : said === "unsure" ? w.unsure : said === "over" ? w.ended : null;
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
/** Says why it can't be given back any more. */
export function giveBackOver(cause: unknown): never {
  throw cause instanceof DisputeOver ? new GameError(cause.sending ? w.sending : w.over, 409) : cause;
}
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
