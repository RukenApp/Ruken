import type { AppRoot } from "../../../lib/server/root.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { closable, closeForGood, lockComputers, STRIKE_REASONS, type StrikeReason } from "../../accounts/accounts.ts";
import { ownOf } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import type { Detail } from "../../record/record.ts";
import { may, type Power } from "../jobs.ts";
import { aloneWith, namesOf, openAsks, type Ask, type AskTx } from "../repository.ts";
import { ASK_WORDS, type AskKind, type AskRow, type AskSeat } from "./asks.browser.ts";
import type { Access } from "./shell.ts";

const { account, standing: w, secondYes } = pickStaffWords("en");

/** What a press that needs two people is. */
interface Kind {
  /** Who may ask, and who may say yes or no. */
  ask: Power; yes: Power;
  /** The room its lines are under, and the line a yes writes. */
  room: string; did: string; detail: (ask: Ask) => Detail;
  /** What a yes locks before any account. */
  lock?: (tx: AskTx, about: string) => Promise<void>;
  /** Does what was asked, last in the answer's transaction. It throws a `GameError` that says why when it can't. */
  run: (tx: AskTx, ask: Ask, at: Date, root: AppRoot) => Promise<void>;
}

const strikeReason = ({ payload }: Pick<Ask, "payload">): StrikeReason => STRIKE_REASONS.find(one => one === payload.reason) ?? "other";
const STOPS = { missing: secondYes.deleted, staff: account.onStaff, gone: w.isGone };
function stop(refusal: keyof typeof STOPS | null) {
  if (refusal) throw new GameError(STOPS[refusal], 409);
}

/** Every kind of ask. A new one is a line here, its words, and a press that calls `makeAsk`. */
export const KINDS: Record<AskKind, Kind> = {
  ban: { ask: "ban_ask", yes: "ban_yes", room: "safety", did: "account.ban", detail: ask => ({ reason: strikeReason(ask) }), lock: lockComputers,
    run: async (tx, ask, at, root) => stop(await closeForGood(tx, ask.about, { reason: strikeReason(ask), calledById: ask.askedById, at, phoneKey: root.bans.phoneKey })) },
  // Unit L's refund goes here: { ask: "refund", yes: "refund_yes", room: "find", did: "refund.done", … }, and `run` gives the money back.
};
export const kindOf = (kind: string) => Object.hasOwn(KINDS, kind) ? kind as AskKind : null;

/** Asked before a ban is asked for, with the account locked. Everyone whose suspension runs made a first call, so someone else says yes. */
export async function checkBan(tx: AskTx, about: string, at: Date, reason: StrikeReason) {
  const { refusal, heldBy } = await closable(tx, about, at);
  if (refusal === "missing") throw new GameError("", 404);
  stop(refusal);
  return { reason, first: heldBy };
}

/** What this person can do with an ask. The press asks again, in its own transaction. */
export async function seatOf({ userId, job, ticks }: Access["staff"], ask: Pick<Ask, "about" | "askedById" | "payload">, kind: AskKind, tx?: AskTx): Promise<AskSeat> {
  const { yes } = KINDS[kind], mine = ask.askedById === userId, { first } = ask.payload;
  // Nobody answers an ask about themselves, alone or not.
  if (!may(job, ticks, yes, { own: ask.about === userId, job: null })) return mine ? "own" : "job";
  // An older ask names one person, or nobody.
  const whose = { writer: ask.about, reporters: [ask.askedById, ...[first].flat().filter(id => typeof id === "string")] };
  if (!ownOf(whose, userId)) return "second";
  return await aloneWith([yes], whose, tx) ? "alone" : mine ? "own" : "first";
}

/** The asks that wait, of the kinds this person could ask for or answer: all of them, or those about one account. */
export async function asksFor({ staff, userId }: Pick<Access, "staff" | "userId">, about?: string): Promise<AskRow[]> {
  const kinds = (Object.keys(ASK_WORDS) as AskKind[]).filter(kind => [KINDS[kind].ask, KINDS[kind].yes].some(power => may(staff.job, staff.ticks, power)));
  if (!kinds.length) return [];
  // One about the person themselves is for the others.
  const asks = (await openAsks(kinds, about)).filter(ask => ask.about !== userId), name = await namesOf(asks.flatMap(ask => [ask.about, ask.askedById]));
  return Promise.all(asks.map(async ask => {
    const kind = ask.kind as AskKind;
    return { id: ask.id, kind, about: { id: ask.about, name: name(ask.about) }, by: name(ask.askedById), mine: ask.askedById === userId,
      why: ask.why, reason: strikeReason(ask), at: ask.askedAt.toISOString(), seat: await seatOf(staff, ask, kind) };
  }));
}
