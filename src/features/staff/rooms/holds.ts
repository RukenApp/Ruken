import { createHmac } from "node:crypto";
import { systemClock, type Clock } from "../../../lib/clock.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { anyPaid, heldMoney, HOLD_ASKS, HoldGone, holdMoney, HoldOver, holdsGo, holdToEnd, inLedger, isHoldReason, isMonth, studioMonth, type HoldProblem } from "../../money/money.ts";
import { appendRecord, namesOf, whysOf } from "../../record/record.ts";
import { may, type Power } from "../jobs.ts";
import { askAboutMoney, atWork, openAsks, stillOnStaff, takeStanding } from "../repository.ts";
import { ASK_WHY_LONGEST } from "./asks.browser.ts";
import { holdAsks, isCodeProblem, noCode, typedCode, yesTo } from "./asks.ts";
import { HOLD_NOTE_LONGEST, MOST_TICKED, type HoldsRow, type HoldsView } from "./holds.browser.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell, secondYes } = pickStaffWords("en"), { hold: w, plays, two } = pickMoneyDeskWords("en");
const ROOM = "money_held", KINDS = Object.values(HOLD_ASKS);

/** Whether letting money of these people go always takes two, whoever asks: more than one of those who may isn't one of them. */
export const takesTwo = (movers: readonly string[], people: readonly string[] = []) => movers.filter(one => !people.includes(one)).length > 1;

type Held = Awaited<ReturnType<typeof heldMoney>>[number];
const LOOKS: readonly Power[] = ["money_hold", "money_move"];
/**
 * Whether some of this money is their own while someone else at work could look at it. Then they read nothing of who is behind it, and hold none of it. `can` is what
 * `atWork()` answered. Someone truly alone does both, and the record says that their hold was done alone.
 */
export const forOthers = (can: (power: Power) => string[], userId: string, people: readonly string[]) =>
  people.includes(userId) && LOOKS.some(power => can(power).some(one => !people.includes(one)));

/** What someone reads of who is behind held money: whoever held it wrote the note for staff, and it is the why of that line in the record and kept nowhere else. */
export async function behindHolds(userId: string, holds: readonly Held[]) {
  const notes = await whysOf("hold.make", "hold", holds.map(({ heldAs }) => heldAs)), can = await atWork();
  return ({ heldAs, people, accounts }: Held) => forOthers(can, userId, people) ? { own: true, note: null, accounts: [] }
    : { own: false, note: notes.get(heldAs) ?? null, accounts: accounts.map(({ made, seconds, cents }) => ({ made: made.toISOString(), seconds, cents })) };
}

/** Held payouts. */
export async function holdsRoom(access: Access, clock: Clock = systemClock): Promise<HoldsView> {
  const { staff, userId } = access, now = new Date(clock.epochMs()), rows = await heldMoney(now), behind = await behindHolds(userId, rows);
  const asks = await holdAsks(access), waits = await openAsks(KINDS), name = await namesOf(rows.flatMap(({ studioUserId, byId }) => [studioUserId, byId])), movers = (await atWork())("money_move"), others = movers.filter(one => one !== userId);
  const isAlone = (people: readonly string[]) => !others.some(one => !people.includes(one));
  return {
    now: now.getTime(), two: takesTwo(movers) && rows.every(({ people }) => takesTwo(movers, people)), can: may(staff.job, staff.ticks, "money_move"), pool: await holdsGo(now),
    rows: rows.map(hold => ({
      id: hold.id, game: hold.game, studio: name(hold.studioUserId), month: hold.period, cents: hold.cents, stays: hold.stays, says: hold.says, ...behind(hold), by: name(hold.byId), at: hold.at.toISOString(), until: hold.until?.toISOString() ?? null,
      ask: asks.find(ask => ask.hold === hold.id) ?? null, asked: waits.some(({ about }) => about === hold.id), alone: isAlone(hold.people),
    })),
  };
}

/** What the list of money rooms says of it, or null for someone who can't open it and while nobody ever paid. */
export async function holdsRow(access: Access): Promise<HoldsRow | null> {
  if (!may(access.staff.job, access.staff.ticks, "money_hold") || !await anyPaid()) return null;
  const rows = await heldMoney(new Date(systemClock.epochMs())), asks = await holdAsks(access);
  return { n: rows.length, cents: rows.reduce((all, { cents }) => all + cents, 0), ask: asks.some(({ seat }) => seat === "second" || seat === "alone") ? "yours" : asks.length ? "asked" : null };
}

const WHY_NOT: Record<HoldProblem, string> = { "not-final": plays.notFinal, differs: plays.differs, moved: shell.fresh, "on-way": w.onWay, sent: w.sent, held: w.already, empty: w.brought, nothing: w.most("$0.00") };
/** What the plays page has for an account behind a game's share, in place of its id. It is of that game and month alone, so it says nothing anywhere else. */
export const rowKey = (key: Uint8Array, month: string, game: string) => (userId: string) => createHmac("sha256", key).update(`plays:${month}:${game}:${userId}`).digest("base64url");
export const isId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{1,64}$/.test(value);

/** Holds money, by one person: `{ studio, month, game?, people?, reason, note, owed }`. `people` has the keys of the rows that are ticked. They read the `reason`, and only staff the `note`. `owed` is what their page said is still owed of that month. */
export const holdPay: PressRun = async (access, fields, { locals: { root } }) => {
  const { studio, month, game, people, reason, owed } = fields, note = typedIn(fields.note, HOLD_NOTE_LONGEST), { staff, userId } = access;
  if (!only(fields, "studio", "month", "reason", "note", "owed", ...game === undefined ? [] : ["game"], ...people === undefined ? [] : ["people"]) || !note || !isHoldReason(reason) || !isId(studio) || typeof month !== "string" || !isMonth(month)
    || game !== undefined && !isId(game) || typeof owed !== "number" || !Number.isSafeInteger(owed) || owed < 0) return empty(400);
  const ticked = people === undefined ? null : Array.isArray(people) && people.length && people.length <= MOST_TICKED && people.every(isId) ? people : undefined;
  if (ticked === undefined || ticked && game === undefined) return empty(400);
  const no = refusal(await takeStanding(userId));
  if (no) return no;
  const held = await inLedger(async tx => {
    if (!await stillOnStaff(tx, staff)) return "missing" as const;
    const at = new Date(systemClock.epochMs()), sharers = (await studioMonth(tx, studio, month))?.sharers.map(({ userId }) => userId) ?? [];
    if (forOthers(await atWork(tx), userId, sharers)) return "own" as const;
    const made = await holdMoney(tx, { studio, month, game: game ?? null, people: ticked, ...game !== undefined && { keyOf: rowKey(root.staff.sealKey, month, game) }, says: reason, owed }, userId, at);
    if (typeof made !== "string") await appendRecord(tx, { actor: "person", actorId: userId, job: staff.job, doneAlone: sharers.includes(userId), why: note, at, action: "hold.make", room: ROOM, subjectKind: "hold", subjectId: made.id, detail: { cents: made.cents, reason } });
    return made;
  });
  if (held === "missing") return empty(404);
  return typeof held === "string" ? Response.json({ says: held === "own" ? w.own : WHY_NOT[held] }, { status: 409 }) : Response.json({ cents: held.cents });
};

/** Says that a hold isn't as it was asked about any more, or that nobody is there to pay it to. */
export function holdOver(cause: unknown): never {
  throw cause instanceof HoldOver ? new GameError(two.moved, 409) : cause instanceof HoldGone ? new GameError(w.gone, 409) : cause;
}

/**
 * Asks for a second yes to end a hold: `{ end, why, code, alone }`, with `end` as `pay` or `fake`. `alone` is what their page said: that nobody else can say yes.
 * Then the one press asks and says yes.
 */
export const endHeld: PressRun = async (access, fields, { params: { hold: id = "" }, locals: { root } }) => {
  const { end, alone } = fields, why = typedIn(fields.why, ASK_WHY_LONGEST), code = typedCode(fields.code, root);
  if (!only(fields, "end", "why", "code", "alone") || end !== "pay" && end !== "fake" || !why || !code || typeof alone !== "boolean") return empty(400);
  const no = refusal(await takeStanding(access.userId)), kind = HOLD_ASKS[end];
  if (no) return no;
  try {
    const made = await askAboutMoney({ staff: access.staff, press: { ...pressOf(access), why } }, { kind, subject: { kind: "hold", id }, why, room: ROOM, detail: ({ cents }) => ({ cents: Number(cents), end }) }, async tx => {
      const hold = await holdToEnd(tx, id, end);
      if (typeof hold === "string") throw new GameError({ over: two.moved, asked: secondYes.already, gone: w.gone }[hold], 409);
      return { cents: hold.cents, first: hold.people };
    }, { code, ...alone && { alone: ask => yesTo(access, ask, kind, root) } });
    if (made.no === null) return Response.json({ done: made.done });
    return made.no === "missing" ? empty(404) : isCodeProblem(made.no) ? noCode(made.no) : Response.json({ says: secondYes.already }, { status: 409 });
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    return Response.json({ says: cause.message }, { status: 409 });
  }
};
