import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import {
  closable,
  closeForGood,
  lockComputers,
  selvesOf,
  STRIKE_REASONS,
  type StrikeReason,
} from "../../accounts/accounts.ts";
import { ownOf } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { finishRefund, refundsOf, startRefund } from "../../membership/membership.ts";
import {
  addFix,
  agreeToGiveBack,
  approveCashOut,
  approvePayday,
  CASH_ASK,
  cashOuts,
  changePlace,
  creatorHoldConflicts,
  disputeCase,
  endHold,
  FINAL_ASK,
  finalStops,
  FIX_ASK,
  GIVE_BACK_ASK,
  heldMoney,
  HOLD_ASKS,
  makeFinal,
  MonthDoesNotAddUp,
  PAYDAY_ASK,
  paydayRuns,
  SAID_ASK,
  searchedOf,
  toMonth,
  WAY_ASK,
  type AgreedList,
} from "../../money/money.ts";
import { appendRecord, namesOf, type Detail, type NewLine } from "../../record/record.ts";
import { may, type Power } from "../jobs.ts";
import {
  aloneWith,
  atWork,
  changeLimit,
  memberThere,
  openAsks,
  turn,
  type Ask,
  type AskTx,
  type Settle,
  type TypedCode,
} from "../repository.ts";
import {
  SECOND_YES,
  type AskKind,
  type AskRow,
  type AskSeat,
  type BanAsk,
  type CashOutAsk,
  type CodeProblem,
  type FinalAsk,
  type FixAsk,
  type GiveBackAsk,
  type HoldAsk,
  type LimitAsk,
  type PaydayAsk,
  type RefundAsk,
  type SaidAsk,
  type SwitchAsk,
  type Waiting,
  type WayAsk,
} from "./asks.browser.ts";
import { cashOutEnds, cashOutOver, placeIn, placeSeen } from "./cash-out.ts";
import { booksIn, finalSays, seenIn } from "./close.ts";
import { giveBackOver, losingNow, tellToGiveBack, whoseDispute } from "./disputes.ts";
import { fixOf, fixOver, fixSeen, mustNotFit, whoseFix } from "./fixes.ts";
import { behindHolds, holdOver } from "./holds.ts";
import { enterSaid, saidOf, saidOver } from "./lost-pay.ts";
import { dropPayday, paydayOver } from "./payday.ts";
import { playsQuery } from "./plays.browser.ts";
import { REFUND_REASONS, type RefundReason } from "./refunds.browser.ts";
import type { Access } from "./shell.ts";

const { account, standing: w, secondYes, refund, ai, shell } = pickStaffWords("en"),
  {
    two,
    close: {
      fine: { ruken },
    },
  } = pickMoneyDeskWords("en");

/** What a press that needs two people is. */
interface Kind {
  /** Who may ask, and who may say yes or no. */
  ask: Power;
  yes: Power;
  /** The room its lines are under, and the line a yes writes. */
  room: string;
  did: string;
  detail?: (ask: Ask) => Detail;
  /** The why of that line, when the ask's own says it. */
  why?: (ask: Ask) => string;
  /** It is about money: there is no such ask while there is no provider, and `code` says whether a yes takes the six numbers. With `list` it also takes the list that the person's page showed. It is never about an account. */
  money?: { code: boolean; list?: true };
  /** It ends with whoever asked, as each one with `money` does. For the two others that let money leave: a refund is about an account and payouts are a switch, so neither can go by the other rules of `money`. */
  withAsker?: boolean;
  /** Whose money it is now, for one that isn't a whole month or Ruken's own. Someone can have got a share since it was asked. */
  whose?: (ask: Pick<Ask, "about" | "payload">, now: Date, tx?: AskTx) => Promise<string[]>;
  /** Throws a `GameError` that says why when it can't be done any more, before a yes uses up any numbers. A no needs none of it. */
  still?: (tx: AskTx, ask: Ask) => Promise<void>;
  /** Asks somebody outside once more, right before a yes and with nothing locked. When what they say ends the ask it answers why: the ask is then taken back, and no yes is kept. */
  before?: (ask: Ask, root: AppRoot) => Promise<string | null>;
  /** What a yes locks before any account. */
  lock?: (tx: AskTx, about: string) => Promise<void>;
  /** Does what was asked, last in the answer's transaction. `by` said yes. It throws a `GameError` that says why when it can't. */
  run: (tx: AskTx, ask: Ask, at: Date, root: AppRoot, by: string, line: NewLine, saw?: AgreedList) => Promise<void>;
  /** What a no or a take-back undoes, in its own transaction. `why` comes with a no. */
  over?: (tx: AskTx, ask: Ask, by: string, why: string | null) => Promise<void>;
  /** The part that waits for somebody outside, after the yes is kept and with nothing locked. Then `run` keeps the line. It says why when it couldn't be done. */
  finish?: (ask: Ask, root: AppRoot) => Promise<string | null>;
}

const strikeReason = ({ payload }: Pick<Ask, "payload">): StrikeReason =>
  STRIKE_REASONS.find(one => one === payload.reason) ?? "other";
const refundReason = ({ payload }: Pick<Ask, "payload">): RefundReason =>
  REFUND_REASONS.find(one => one === payload.reason) ?? "other";
const STOPS = { missing: secondYes.deleted, staff: account.onStaff, gone: w.isGone };
function stop(refusal: keyof typeof STOPS | null) {
  if (refusal) throw new GameError(STOPS[refusal], 409);
}

/** A switch that comes back on with a second yes. */
const backOn = (name: SwitchAsk["kind"]): Kind => ({
  ask: "set_up",
  yes: "set_up",
  withAsker: name === "payouts",
  room: "set_up",
  did: "switch.on",
  run: async (tx, { why }, at, _root, by) => {
    if (!(await turn(tx, name, by, { off: false, why, at }))) throw new GameError(shell.fresh, 409);
  },
});

/** A hold that ends with a second yes. Letting it go can let money leave, and so can the pool's. */
const holdEnds = (end: keyof typeof HOLD_ASKS): Kind => ({
  ask: "money_move",
  yes: "money_move",
  money: { code: true },
  room: "money_held",
  did: "hold." + end,
  detail: ({ payload }) => ({ cents: Number(payload.cents), end }),
  whose: async ({ about, payload }, now, tx) => (payload.creator === true ? creatorHoldConflicts(about, now, tx) : []),
  run: (tx, { id, about, payload }, at) =>
    endHold(tx, about, end, { askId: id, cents: Number(payload.cents) }, at).catch(holdOver),
});

/** Every kind of ask. A new one is a line here, its words, and a press that calls `makeAsk`. */
export const KINDS: Record<AskKind, Kind> = {
  ban: {
    ask: "ban_ask",
    yes: "ban_yes",
    room: "safety",
    did: "account.ban",
    detail: ask => ({ reason: strikeReason(ask) }),
    lock: lockComputers,
    run: async (tx, ask, at, root) =>
      stop(
        await closeForGood(tx, ask.about, {
          reason: strikeReason(ask),
          calledById: ask.askedById,
          at,
          phoneKey: root.bans.phoneKey,
        }),
      ),
  },
  refund: {
    ask: "refund",
    yes: "refund_yes",
    withAsker: true,
    room: "find",
    did: "refund.done",
    detail: ask => ({ cents: Number(ask.payload.cents), why: refundReason(ask) }),
    why: ask => ask.why,
    run: async (tx, ask, _at, root, _by, line) => {
      if (refundsOf(root).name === "off") throw new GameError(refund.off, 409);
      // The answer has their account locked, so it can't go between this and the refund.
      if (!(await memberThere(tx, ask.about))) throw new GameError(refund.deleted, 409);
      const no = await startRefund(tx, { userId: ask.about, chargeId: String(ask.payload.payment), line });
      if (no) throw new GameError(no === "already" ? refund.already : refund.failed, 409);
    },
    finish: async (ask, root) =>
      (await finishRefund(refundsOf(root), String(ask.payload.payment))) === "refused" ? refund.refused : null,
  },
  ai_limit: {
    ask: "set_up",
    yes: "owner",
    room: "ai",
    did: "ai.limit",
    detail: ({ payload }) => ({ cents: Number(payload.cents), was: Number(payload.was) }),
    run: async (tx, { payload }, at, _root, by) => {
      if (!(await changeLimit(tx, by, { cents: Number(payload.cents), was: Number(payload.was), at })))
        throw new GameError(ai.limit.moved, 409);
    },
  },
  sign_ups: backOn("sign_ups"),
  buying: backOn("buying"),
  payouts: backOn("payouts"),
  [FINAL_ASK]: {
    ask: "money_move",
    yes: "money_move",
    money: { code: false },
    room: "money",
    did: "month.final",
    detail: ({ payload }) => ({ check: String(payload.id) }),
    run: async (tx, { about, payload }, at) => {
      const month = toMonth(about),
        stops = await finalStops(tx, month, String(payload.id), at);
      if (stops) throw new GameError(finalSays(month, stops, { asked: true }), 409);
      try {
        await makeFinal(tx, month, at);
      } catch (cause) {
        if (!(cause instanceof MonthDoesNotAddUp)) throw cause;
        // Nothing of it is kept, and somebody has to look at the books.
        console.error("A month didn't add up, so it didn't go final: " + month);
        throw new GameError(finalSays(month, "sums"), 409);
      }
    },
  },
  // Coinflow is only told once both yeses are kept. If that stops half way, the daily job tells it.
  [GIVE_BACK_ASK]: {
    ask: "money_move",
    yes: "money_move",
    money: { code: true },
    room: "money",
    did: "dispute.give_back",
    detail: ({ payload }) => ({ cents: Number(payload.cents) }),
    whose: ({ about }, now, tx) => whoseDispute(about, now, tx),
    run: async (tx, { about }, at, _root, _by, line) => {
      await agreeToGiveBack(tx, about, at).catch(giveBackOver);
      await appendRecord(tx, line);
    },
    finish: ({ about }, root) => tellToGiveBack(root, about),
  },
  // The entry, the maker's line and the yes are one transaction, so a stop keeps none of them.
  [FIX_ASK]: {
    ask: "money_move",
    yes: "money_move",
    money: { code: true },
    room: "money",
    did: "money.fix",
    detail: ({ payload }) => ({ cents: Number(payload.cents) }),
    whose: ({ payload }, now, tx) => whoseFix(fixOf(payload), now, tx),
    // Its payment can have come into the books since the ask. Then this would count its money twice.
    still: (tx, { about, payload }) => mustNotFit(tx, about, payload.settles),
    run: (tx, { id, payload }, at) => addFix(tx, id, fixOf(payload), at).catch(fixOver),
  },
  // Nothing is sent here. The hourly job sends it from its day on, until somebody stops it.
  [PAYDAY_ASK]: {
    ask: "money_move",
    yes: "money_move",
    money: { code: true, list: true },
    room: "money",
    did: "payday.approve",
    over: dropPayday,
    run: async (tx, { id }, _at, _root, by, { doneAlone }, saw) => {
      if (!saw) throw new Error("A yes to a payday came without its list");
      await approvePayday(tx, id, saw, { userId: by, alone: !!doneAlone }).catch(paydayOver);
    },
  },
  [HOLD_ASKS.pay]: holdEnds("pay"),
  [HOLD_ASKS.fake]: holdEnds("fake"),
  // Coinflow is asked before each of the two presses, and an answer that changed ends the ask.
  [SAID_ASK]: {
    ask: "money_move",
    yes: "money_move",
    money: { code: true },
    room: "money",
    did: "payout.said",
    detail: ({ payload }) => ({ said: String(payload.said) }),
    before: saidOver,
    run: enterSaid,
  },
  // The same sender takes it as a payday's list, within the hour. A no ends it as it does a payday.
  [CASH_ASK]: {
    ask: "money_move",
    yes: "money_move",
    money: { code: true },
    room: "money",
    did: "cash_out.approve",
    detail: ({ payload }) => ({ cents: Number(payload.cents) }),
    before: cashOutEnds,
    over: dropPayday,
    run: (tx, { id }, _at, _root, by, { doneAlone }) =>
      approveCashOut(tx, id, { userId: by, alone: !!doneAlone }).catch(cashOutOver),
  },
  // The numbers were for the ask. This yes moves no money, and a cash-out has its own two.
  [WAY_ASK]: {
    ask: "owner",
    yes: "money_move",
    money: { code: false },
    room: "money",
    did: "cash_out.way",
    run: (tx, { payload, askedById }, at) => changePlace(tx, placeIn(payload), askedById, at),
  },
};
export const kindOf = (kind: string) => (Object.hasOwn(KINDS, kind) ? (kind as AskKind) : null);

/** The six numbers a press brought, as they came in now, or null when they aren't six numbers. */
export const typedCode = (typed: unknown, root: Pick<AppRoot, "staff">): TypedCode | null =>
  typeof typed === "string" && /^\d{6}$/.test(typed)
    ? { typed, at: new Date(systemClock.epochMs()), key: root.staff.sealKey }
    : null;
/** Says why the numbers didn't count, and the page has the words. Nothing was asked or answered, so the card stays as it is. */
export const noCode = (code: CodeProblem) => Response.json({ code }, { status: 409 });
export const isCodeProblem = (no: string | null): no is CodeProblem =>
  no === "wrong" || no === "used" || no === "locked";

/** Asked before a ban is asked for, with the account locked. Everyone whose suspension runs made a first call, so someone else says yes. */
export async function checkBan(tx: AskTx, about: string, at: Date, reason: StrikeReason) {
  const { refusal, heldBy } = await closable(tx, about, at);
  if (refusal === "missing") throw new GameError("", 404);
  stop(refusal);
  return { reason, first: heldBy };
}

/**
 * Who an ask counts as the own case of: whoever asked, and those in `first`, who made the first call about an account, or whose money it was at the ask. An older ask names one person there, or
 * nobody. Money can go to someone else by the yes, or land in another month, so whose it is now counts too.
 */
async function whoseAsk(
  { about, askedById, payload }: Pick<Ask, "about" | "askedById" | "payload">,
  kind: AskKind,
  tx?: AskTx,
) {
  const now = (await KINDS[kind].whose?.({ about, payload }, new Date(systemClock.epochMs()), tx)) ?? [];
  return {
    writer: about,
    reporters: [...new Set([askedById, ...[payload.first].flat().filter(id => typeof id === "string"), ...now])],
  };
}

/** What this person can do with an ask. The press asks again, in its own transaction. */
export async function seatOf(
  { userId, job, ticks }: Access["staff"],
  ask: Pick<Ask, "about" | "askedById" | "payload">,
  kind: AskKind,
  tx?: AskTx,
): Promise<AskSeat> {
  const { yes } = KINDS[kind],
    mine = ask.askedById === userId,
    selves = await selvesOf(userId, tx);
  // Nobody answers an ask about themselves, alone or not.
  if (!may(job, ticks, yes, { own: selves.includes(ask.about), job: null })) return mine ? "own" : "job";
  const whose = await whoseAsk(ask, kind, tx);
  if (!ownOf(whose, selves)) return "second";
  if ((kind === HOLD_ASKS.pay || kind === HOLD_ASKS.fake) && ask.payload.creator === true)
    return mine ? "own" : "first";
  return (await aloneWith([yes], whose, tx)) ? "alone" : mine ? "own" : "first";
}

/** Whether an ask of this kind counts only while whoever made it could still make it. What they wrote down is worth no more than they are, and a yes can send money. Any other ask outlives them. */
export const endsWithAsker = (name: AskKind) => !!KINDS[name].money || !!KINDS[name].withAsker;
/** Why no yes to such an ask counts any more, or null: whoever asked was ended or paused, or has another job that can't ask for it. Someone at work can ask for it again. */
export async function askerGone(
  { askedById }: Pick<Ask, "askedById">,
  name: AskKind,
  tx?: AskTx,
): Promise<string | null> {
  return !endsWithAsker(name) || (await atWork(tx))(KINDS[name].ask).includes(askedById) ? null : two.left;
}

/** What a yes to an ask does, when this person may give it. `saw` is the list their page showed, for a payday. */
export const yesTo = ({ staff, userId }: Who, ask: Ask, name: AskKind, root: AppRoot, saw?: AgreedList): Settle => {
  const kind = KINDS[name];
  return {
    answer: "yes",
    action: kind.did,
    room: kind.room,
    detail: kind.detail?.(ask),
    money: !!kind.money,
    lock: kind.lock,
    lineLater: !!kind.finish,
    seat: async tx => {
      const seat = await seatOf(staff, ask, name, tx);
      return seat === "second" || seat === "alone" ? { doneAlone: seat === "alone" } : null;
    },
    still: async tx => {
      // `answerAsk` looked already, and took the ask back. This is for whoever stopped working here since.
      const gone = ask.answer === null && (await askerGone(ask, name, tx));
      if (gone) throw new GameError(gone, 409);
      await kind.still?.(tx, ask);
    },
    run: (tx, at, line) => kind.run(tx, ask, at, root, userId, line, saw),
  };
};

/** The asks of one kind that wait, for someone who could ask for it or answer it, or may see the money it is about: all of them, or those about one thing. */
async function waiting<Row>(
  { staff, userId }: Who,
  kind: AskKind,
  about: string | undefined,
  more: (row: Waiting, ask: Ask) => Row,
): Promise<Row[]> {
  const { ask, yes, money } = KINDS[kind],
    powers: Power[] = money ? [ask, yes, "money_see"] : [ask, yes];
  if (!powers.some(power => may(staff.job, staff.ticks, power))) return [];
  // One about the person themselves is for the others.
  const selves = await selvesOf(userId),
    asks = (await openAsks([kind], about)).filter(ask => !selves.includes(ask.about)),
    name = await namesOf(asks.flatMap(ask => [ask.about, ask.askedById]));
  return Promise.all(
    asks.map(async ask =>
      more(
        {
          id: ask.id,
          about: { id: ask.subject?.kind === "account" ? ask.about : "", name: name(ask.about) },
          by: name(ask.askedById),
          mine: ask.askedById === userId,
          why: ask.why,
          at: ask.askedAt.toISOString(),
          seat: await seatOf(staff, ask, kind),
          ...(KINDS[kind].money?.code && { code: true }),
        },
        ask,
      ),
    ),
  );
}
type Who = Pick<Access, "staff" | "userId">;
export const banAsks = (who: Who, about?: string) =>
  waiting(who, "ban", about, (row, ask): BanAsk => ({ ...row, kind: "ban", reason: strikeReason(ask) }));
export const refundAsks = (who: Who, about?: string) =>
  waiting(who, "refund", about, (row, ask): RefundAsk => ({
    ...row,
    kind: "refund",
    reason: refundReason(ask),
    cents: Number(ask.payload.cents),
  }));
export const limitAsks = (who: Who) =>
  waiting(who, "ai_limit", undefined, (row, { payload }): LimitAsk => ({
    ...row,
    kind: "ai_limit",
    cents: Number(payload.cents),
  }));
/** Payouts can't be turned off where nobody can be paid, so nobody asks for them there. */
export const switchAsks = async (who: Who & Pick<Access, "open">) =>
  (
    await Promise.all(
      SECOND_YES.filter(kind => kind !== "payouts" || who.open("money_move")).map(kind =>
        waiting(who, kind, undefined, (row): SwitchAsk => ({ ...row, kind })),
      ),
    )
  ).flat();
/** There are none while there is no provider. Each names the payouts and the money its check took as known, because both people have to see them. */
export const finalAsks = async (who: Who & Pick<Access, "open">, month?: string) =>
  !who.open("money_move")
    ? []
    : Promise.all(
        (await waiting(who, FINAL_ASK, month, (row, ask) => ({ row, ask }))).map(
          async ({ row, ask }): Promise<FinalAsk> => ({
            ...row,
            kind: FINAL_ASK,
            month: ask.about,
            seen: await seenIn(ask.payload),
            books: await booksIn(toMonth(ask.about)),
          }),
        ),
      );

/** The disputes to give back. Both people see where the money comes from, as the books have it now. */
export const giveBackAsks = async (who: Who & Pick<Access, "open">, dispute?: string) =>
  !who.open("money_move")
    ? []
    : Promise.all(
        (await waiting(who, GIVE_BACK_ASK, dispute, (row, ask) => ({ row, ask }))).map(
          async ({ row, ask }): Promise<GiveBackAsk> => {
            const buyer = (await disputeCase(ask.about))?.buyerId,
              name = await namesOf(buyer ? [buyer] : []);
            return {
              ...row,
              kind: GIVE_BACK_ASK,
              about: { id: "", name: buyer ? name(buyer) : null },
              dispute: ask.about,
              cents: Number(ask.payload.cents),
              losing: await losingNow(ask.about, new Date(systemClock.epochMs())),
            };
          },
        ),
      );

/** The fixes that wait. Both people see every sum one moves, and the statement it goes on now. */
export const fixAsks = async (who: Who & Pick<Access, "open">) =>
  !who.open("money_move")
    ? []
    : Promise.all(
        (await waiting(who, FIX_ASK, undefined, (row, ask) => ({ row, ask }))).map(
          async ({ row, ask }): Promise<FixAsk> => {
            const fix = await fixSeen(ask.payload, new Date(systemClock.epochMs()));
            return { ...row, kind: FIX_ASK, about: { id: "", name: fix.maker?.name ?? null }, cents: fix.cents, fix };
          },
        ),
      );

/** The paydays that wait. What each comes to is what its list has, and the yes sends that back. */
export const paydayAsks = async (who: Who & Pick<Access, "open">) =>
  !who.open("money_move")
    ? []
    : (
        await Promise.all(
          (await waiting(who, PAYDAY_ASK, undefined, row => row)).map(async (row): Promise<PaydayAsk[]> =>
            (await paydayRuns(row.id)).map(({ day, count, cents, hash }) => ({
              ...row,
              kind: PAYDAY_ASK,
              day,
              n: count,
              cents,
              hash,
            })),
          ),
        )
      ).flat();

/** Held money that someone asked to end, for those who may move money. */
export async function holdAsks(who: Who & Pick<Access, "open">): Promise<HoldAsk[]> {
  if (!who.open("money_move")) return [];
  const asks = (
    await Promise.all(
      Object.values(HOLD_ASKS).map(kind => waiting(who, kind, undefined, (row, ask) => ({ row, ask, kind }))),
    )
  ).flat();
  if (!asks.length) return [];
  const held = await heldMoney(new Date(systemClock.epochMs())),
    name = await namesOf(held.map(({ studioUserId }) => studioUserId)),
    behind = await behindHolds(who.userId, held),
    looks = may(who.staff.job, who.staff.ticks, "money_hold");
  return asks.map(({ row, ask, kind }) => {
    const hold = held.find(({ id }) => id === ask.about),
      studio = hold ? name(hold.studioUserId) : null,
      seen = hold && behind(hold);
    const plays =
      hold && !seen!.own && looks && (hold.gameId || hold.handle)
        ? "/staff/money-held/plays?" +
          playsQuery({ month: hold.period, ...(hold.gameId ? { game: hold.gameId } : { at: hold.handle! }) })
        : null;
    return {
      ...row,
      kind,
      about: { id: "", name: hold?.game ?? studio },
      hold: ask.about,
      cents: Number(ask.payload.cents),
      held: hold
        ? {
            studio,
            month: hold.period,
            plays,
            moved: kind === HOLD_ASKS.pay && Number(ask.payload.cents) !== hold.cents - hold.stays,
            stays: hold.stays,
            says: hold.says,
            ...seen!,
          }
        : null,
    };
  });
}

/** What Coinflow wrote about payouts nobody can explain, for all of them. Both people see what it wrote before their yes, and what its search says. */
export const saidAsks = async (who: Who & Pick<Access, "open">): Promise<SaidAsk[]> => {
  if (!who.open("money_move")) return [];
  const asks = await waiting(who, SAID_ASK, undefined, (row, ask) => ({
      row,
      ask,
      whose: String([ask.payload.first].flat()[0] ?? ""),
    })),
    name = await namesOf(asks.map(({ whose }) => whose)),
    searched = await searchedOf(asks.map(({ ask }) => ask.about));
  // One that is nobody's pay is Ruken's own.
  return asks.map(({ row, ask, whose }) => ({
    ...row,
    kind: SAID_ASK,
    about: { id: "", name: whose ? name(whose) : ruken },
    ...(!whose && { own: true }),
    payout: ask.about,
    ...saidOf(ask),
    ...searched(ask.about),
    cents: Number(ask.payload.cents),
  }));
};

/** The cash-out that waits. Both people see how much it is and where it goes. */
export const cashOutAsks = async (who: Who & Pick<Access, "open">) =>
  !who.open("money_move")
    ? []
    : (
        await Promise.all(
          (await waiting(who, CASH_ASK, undefined, row => row)).map(async (row): Promise<CashOutAsk[]> =>
            (await cashOuts(row.id)).map(({ cents, way }) => ({ ...row, kind: CASH_ASK, cents, way })),
          ),
        )
      ).flat();
/** New places for Ruken's money that wait, one of a kind at most. The whole address of a wallet is for the owner who asked and for whoever can say yes to it now. Everyone else gets its last four. */
export const wayAsks = async (who: Who & Pick<Access, "open">) =>
  !who.open("money_move")
    ? []
    : waiting(who, WAY_ASK, undefined, (row, { payload }): WayAsk => ({
        ...row,
        kind: WAY_ASK,
        ...placeSeen(payload, row.seat),
      }));

/** Every ask that waits for this person alone: they can answer it, and nobody else at work can. */
export async function asksOnlyFor(who: Who & Pick<Access, "open">): Promise<AskRow[]> {
  const rows: AskRow[] = (
      await Promise.all([
        limitAsks(who),
        banAsks(who),
        refundAsks(who),
        switchAsks(who),
        finalAsks(who),
        giveBackAsks(who),
        fixAsks(who),
        paydayAsks(who),
        holdAsks(who),
        saidAsks(who),
        cashOutAsks(who),
        wayAsks(who),
      ])
    ).flat(),
    asks = await openAsks(Object.keys(KINDS));
  const only = await Promise.all(
    rows.map(async ({ id, kind, seat }) => {
      const ask = asks.find(one => one.id === id);
      if (!ask || seat !== "second") return seat === "alone";
      const { writer, reporters } = await whoseAsk(ask, kind);
      return aloneWith([KINDS[kind].yes], { writer, reporters: [...reporters, who.userId] });
    }),
  );
  return rows.filter((_, i) => only[i]);
}
