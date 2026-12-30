import { systemClock, type Clock } from "../../../lib/clock.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  anyPaid,
  askAboutRefused,
  askForPayday,
  buildPayday,
  HELD_TOO_LITTLE,
  isListed,
  PAYDAY_ASK,
  paydayMonth,
  paydayNow,
  paydayOf,
  PaydayRefused,
  paydayRuns,
  payoutsOn,
  refusedBefore,
  stopPayday,
  toMonth,
  agreedOn,
  bigPays,
  creatorLooks,
  paidCreators,
  leftOf,
  newWallets,
  studioNow,
  youngShares,
  type AgreedList,
  type Heard,
  type ListedPay,
  type Month,
  type OnList,
  type PaydayPerson,
  type PaydayRun,
} from "../../money/money.ts";
import { appendRecord, blot, namesOf, recordLines } from "../../record/record.ts";
import { forOthers, may, type Power } from "../jobs.ts";
import {
  aloneWith,
  askAboutMoney,
  atWork,
  keepStop,
  stillHere,
  switches,
  takeMonth,
  yesOn,
  type Ask,
  type AskTx,
} from "../repository.ts";
import { monthOf } from "../views.ts";
import { ASK_WHY_LONGEST } from "./asks.browser.ts";
import { isCodeProblem, noCode, paydayAsks, typedCode, yesTo } from "./asks.ts";
import { lostPays } from "./lost-pay.ts";
import type {
  PaydayLookRow,
  PastList,
  PaydayRow,
  PaydayState,
  PaydayView,
  PayRow,
  SeenList,
  Short,
  Some,
  StartAnswer,
} from "./payday.browser.ts";
import { pressOf, refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell } = pickStaffWords("en"),
  { payday: w, two } = pickMoneyDeskWords("en");
/** Why a press about a payday was refused. */
const saysOf = ({ problem }: PaydayRefused) =>
  ({
    off: w.wrong.coinflow,
    down: w.wrong.coinflow,
    "no-month": w.wrong.month,
    already: w.wrong.open,
    nobody: w.nobody,
    old: w.wrong.old,
    short: w.short,
    over: two.moved,
    own: w.mine,
    changed: w.wrong.changed,
  })[problem];
/** Says why a yes to a payday doesn't count any more. */
export function paydayOver(cause: unknown): never {
  throw cause instanceof PaydayRefused ? new GameError(saysOf(cause), 409) : cause;
}

/** The list that someone's page showed them, or null when it isn't one. */
export function listIn(typed: unknown): AgreedList | null {
  if (!typed || typeof typed !== "object") return null;
  const { count, cents, hash, ...rest } = typed as { [name in keyof SeenList]?: unknown };
  return Number.isSafeInteger(count) &&
    Number.isSafeInteger(cents) &&
    typeof hash === "string" &&
    /^[0-9a-f]{64}$/.test(hash) &&
    !Object.keys(rest).length
    ? { count: Number(count), totalCents: BigInt(Number(cents)), hash }
    : null;
}
/** A no to the ask, or taking it back, ends its list too. */
export async function dropPayday(tx: AskTx, { id }: Ask, by: string, why: string | null): Promise<void> {
  await stopPayday(tx, { askId: id }, blot(why ?? w.tookBack, new Date(systemClock.epochMs())), by).catch(
    (cause: unknown) => {
      // Its list ended already, so only the ask was left.
      if (!(cause instanceof PaydayRefused)) throw cause;
    },
  );
}

const GONE = ["sending", "sent", "paid", "returned"] as const;
const went = ({ tally }: PaydayRun): Some => ({
  n: GONE.reduce((n, state) => n + (tally[state]?.n ?? 0), 0),
  cents: GONE.reduce((cents, state) => cents + (tally[state]?.cents ?? 0), 0),
});
const stateOf = (run: PaydayRun): PaydayState =>
  run.state === "approved"
    ? Object.keys(run.tally).some(state => state !== "ready" && state !== "left_out")
      ? "sending"
      : "approved"
    : run.state === "stopped"
      ? run.why === HELD_TOO_LITTLE
        ? "short"
        : "stopped"
      : run.state;
/** The payday there is now: the newest final month's, with its newest list if it has one. */
async function standing(clock: Clock) {
  const [{ final, next }, runs] = [await paydayMonth(clock), await paydayRuns()],
    run = final ? (runs.find(({ month }) => month === final.month) ?? null) : null;
  return { final, next, runs, run, state: !final ? ("not-yet" as const) : run ? stateOf(run) : ("ready" as const) };
}

/** Who stopped a list, and why. Its own line says it, or that of the no to its ask. One that ended by itself has nobody. */
async function endOf({ day, why, endedAt }: PaydayRun): Promise<NonNullable<PaydayView["run"]>["ended"]> {
  if (!endedAt) return null;
  const lines = (await recordLines({ see: "every", any: { subjects: [{ kind: "payday", id: day }] } }))?.lines ?? [],
    away = (at: string) => Math.abs(Date.parse(at) - endedAt.getTime());
  const [line] = lines
    .filter(({ action, at }) => ["payday.stop", "ask.refuse", "ask.take_back"].includes(action) && away(at) < 60_000)
    .sort((a, b) => away(a.at) - away(b.at));
  return { by: line?.actorName ?? null, person: !!line, why: line?.why ?? why ?? "" };
}
async function runSeen(run: PaydayRun, userId: string): Promise<PaydayView["run"]> {
  const ask = await yesOn(run.askId),
    yes = ask?.answer === "yes" ? ask : null,
    name = await namesOf([run.byId, yes?.answeredById ?? ""]);
  return {
    id: run.id,
    by: name(run.byId),
    mine: run.byId === userId,
    went: went(run),
    onWay: run.tally.sending?.n ?? 0,
    at: run.at.toISOString(),
    ended: run.state === "stopped" ? await endOf(run) : null,
    yes: yes?.answeredAt
      ? {
          by: name(yes.answeredById),
          mine: yes.answeredById === userId,
          at: yes.answeredAt.toISOString(),
          alone: yes.doneAlone,
        }
      : null,
  };
}
async function rowsOf(listed: readonly ListedPay[], people: readonly PaydayPerson[] = []): Promise<PayRow[]> {
  const name = await namesOf(listed.map(({ userId }) => userId)),
    twice = new Set(people.filter(({ state }) => state === "pay-no").map(({ userId }) => userId));
  const rows = listed.map(({ id, userId, ...row }): PayRow => ({
    ...row,
    name: name(userId),
    twice: row.state === "ready" && twice.has(userId),
    ...(row.state === "paid" && id && { paid: id }),
  }));
  // Someone has to look at these before anybody says yes.
  return [...rows.filter(({ twice }) => twice), ...rows.filter(({ twice }) => !twice)];
}
const sumOf = (people: readonly PaydayPerson[]): Some => ({
  n: people.length,
  cents: people.reduce((all, { owedCents }) => all + Number(owedCents), 0),
});
const seenOf = ({ count, totalCents, hash }: AgreedList): SeenList => ({ count, cents: Number(totalCents), hash });
/** How many of these had their bank or wallet refused on a list before, and would be tried on the same one again. */
async function refusedOf(listed: readonly ListedPay[]) {
  const before = new Set(
    (await refusedBefore()).flatMap(({ userId, reason, again }) =>
      again && userId && (reason === "bank" || reason === "wallet") ? [userId] : [],
    ),
  );
  return listed.filter(({ userId }) => before.has(userId)).length;
}
/** What somebody should look at before a list is agreed to: plain counts, and no AI. They only point, and a person decides. A game's share that is partly their own is only counted, while somebody else can look. */
async function lookRows(
  { staff, userId: me, pool }: Access,
  month: Month,
  people: readonly OnList[],
  clock: Clock,
): Promise<PaydayLookRow[]> {
  const [shares, wallets, big, can, creators] = await Promise.all([
      youngShares(month),
      newWallets(month, people, clock),
      bigPays(people),
      atWork(),
      pool ? creatorLooks(month) : [],
    ]),
    name = await namesOf([...wallets, ...big].map(({ userId }) => userId));
  const asks = may(staff.job, staff.ticks, "money_move"),
    others = can("money_move").some(one => one !== me);
  const own = new Set(
    (
      await Promise.all(
        [...new Set(shares.map(({ studio }) => studio))].map(async studio =>
          forOthers(can, me, [studio, ...((await studioNow(studio, month))?.sharers.map(({ userId }) => userId) ?? [])])
            ? [studio]
            : [],
        ),
      )
    ).flat(),
  );
  const young = shares.filter(({ studio }) => !own.has(studio)),
    othersToCheck = creators.filter(({ id }) => id !== me || !others);
  const n = shares.length - young.length + creators.length - othersToCheck.length;
  return [
    ...(n ? [{ kind: "own", id: "own", name: null, n } satisfies PaydayLookRow] : []),
    ...young.map(({ gameId, name, cents }): PaydayLookRow => ({
      kind: "young",
      id: gameId,
      name,
      cents: Number(cents),
    })),
    ...othersToCheck.flatMap(({ id, open, few, games, people, young, refunded }): PaydayLookRow[] => [
      ...(young || refunded
        ? [{ kind: "players", id, open, name: null, young, refunded } satisfies PaydayLookRow]
        : []),
      ...(few ? [{ kind: "few", id, open, name: null, games, people } satisfies PaydayLookRow] : []),
    ]),
    ...wallets.map(({ userId, handle, addedAt, first, not: no }): PaydayLookRow => {
      const not = !no && userId === me && others ? "own" : no;
      return {
        kind: "wallet",
        id: userId,
        name: name(userId),
        handle,
        at: addedAt.toISOString(),
        first,
        not,
        ask: asks && !not,
      };
    }),
    ...big.map(({ userId, cents }): PaydayLookRow => ({ kind: "big", id: userId, name: name(userId), cents })),
  ];
}
const mayStart = (state: PaydayState) => state === "ready" || state === "short" || state === "stopped";

const datesOf = (final: Awaited<ReturnType<typeof standing>>["final"], next: Month) =>
  final ? { day: final.day, month: final.month, finalOn: final.on } : { day: null, month: next, finalOn: null };

/** The list that was picked, or else the one there is now, and whether another can be started. */
async function listFor(wanted: string | null, clock: Clock) {
  const { final, next, runs, run, state } = await standing(clock),
    picked = runs.find(({ id }) => id === wanted);
  return picked
    ? {
        ...{ final, next, runs, run: picked, old: true, state: stateOf(picked), starts: false },
        dates: { day: picked.day, month: picked.month, finalOn: null },
      }
    : { final, next, runs, run, old: false, state, starts: mayStart(state), dates: datesOf(final, next) };
}

/** The ask that a list waits on, with whether this person may answer it. */
const askOn = async (access: Access, run: PaydayRun) =>
  run.state === "asked" ? ((await paydayAsks(access)).find(({ day }) => day === run.day) ?? null) : null;

/** Everyone that a list started now would pay, or null when it would pay nobody. */
const comesNext = ({ list, people }: NonNullable<Awaited<ReturnType<typeof paydayNow>>>) =>
  list.count ? people : null;

/** What is owed now, and to how many it can't go. Nobody can put right those who left, so they aren't among the ones who can't be paid yet. Who can be paid has them apart. */
async function owedOn(now: NonNullable<Awaited<ReturnType<typeof paydayNow>>>) {
  const owed = now.people.filter(({ owedCents }) => owedCents > 0n),
    gone = await leftOf(owed.map(({ userId }) => userId));
  return {
    all: sumOf(owed).cents,
    least: now.leastCents,
    held: now.heldCents,
    small: sumOf(owed.filter(({ state }) => state === "small")),
    cant: sumOf(owed.filter(({ userId, state }) => !gone.has(userId) && state !== "small" && !isListed(state))),
  };
}

/** How many on a list are paid as creators, and to how many of those it went. */
async function creatorsOn(listed: readonly ListedPay[], month: Month) {
  const creators = await paidCreators(
    listed.map(one => one.userId),
    month,
  );
  return {
    listed: creators.size,
    sent: listed.filter(one => creators.has(one.userId) && ["sending", "sent", "paid"].includes(one.state)).length,
  };
}

/** Payday: the one there is now, or one of the lists before it. `payout` is one that was picked, to ask Coinflow about. */
export async function paydayRoom(
  access: Access,
  wanted: string | null = null,
  payout: string | null = null,
  clock: Clock = systemClock,
): Promise<PaydayView> {
  const { final, next, runs, run, old, state, starts, dates } = await listFor(wanted, clock),
    mays = (power: Power) => may(access.staff.job, access.staff.ticks, power),
    can = mays("money_move");
  const now = old || !final ? null : await paydayNow(final.month, clock),
    owed = now && (await owedOn(now));
  const listed = starts && now ? now.listed : run ? await payoutsOn(run.id) : [];
  const creators = access.pool && listed.length ? await creatorsOn(listed, dates.month) : null;
  const waits = !old && (state === "not-yet" || state === "done"),
    lookAt = now && (state === "asked" ? await agreedOn(run!.id) : starts && comesNext(now));
  return {
    now: clock.epochMs(),
    can,
    alone: can && (await aloneWith(["money_move"], { writer: access.userId, reporters: [] })),
    state,
    ...dates,
    waitsFor: waits ? next : null,
    off: !(await switches()).payouts,
    owed,
    look: lookAt ? await lookRows(access, dates.month, lookAt, clock) : null,
    opens: mays("look_up"),
    holds: mays("money_hold"),
    next: starts && now ? { ...seenOf(now.list), refused: await refusedOf(now.listed) } : null,
    run: run && (await runSeen(run, access.userId)),
    // A list that stopped says who it paid, and what can be started now says who comes next.
    people: await rowsOf(listed, now?.people),
    ...(creators && { creators }),
    ask: run && (await askOn(access, run)),
    lost: await lostPays(access, /^[\w-]{1,64}$/.exec(payout ?? "")?.[0] ?? null, { alone: old, of: "makers" }),
    before: runs
      .filter(one => one !== run || starts)
      .map((one): PastList => ({ id: one.id, day: one.day, state: one.state, went: went(one) })),
  };
}

/** What the list of money rooms says of it, or null while nobody ever paid. */
export async function paydayRow(access: Access, clock: Clock = systemClock): Promise<PaydayRow | null> {
  if (!(await anyPaid())) return null;
  const { final, next, run, state } = await standing(clock),
    [ask] = await paydayAsks(access),
    { sent, paid, returned } = run?.tally ?? {};
  return {
    day: final?.day ?? null,
    month: final?.month ?? next,
    state,
    ask: !ask ? null : ask.seat === "second" || ask.seat === "alone" ? "yours" : "asked",
    n: (sent?.n ?? 0) + (paid?.n ?? 0) + (returned?.n ?? 0),
    all: run?.count ?? 0,
  };
}

/** The page as it is after a press that was refused, with why. */
const refusedNow = async (access: Access, says: string, short?: Short) =>
  Response.json({ says, short, view: await paydayRoom(access) }, { status: 409 });
const lineOf = ({ userId, staff }: Access, at: Date, day: string) =>
  ({
    actor: "person",
    actorId: userId,
    job: staff.job,
    doneAlone: false,
    at,
    room: "money",
    subjectKind: "payday",
    subjectId: day,
  }) as const;

/**
 * Starts a payday: `{ code, alone, list }`. `list` is the one their page showed. It asks for a second yes to everyone who can be paid now. The
 * provider is asked first, outside any transaction, and then the list and its ask are kept together or not at all. Someone alone says yes with the same press.
 * When what the provider said made it another list than they saw, nothing is started and their page has the new one.
 */
export const startPayday: PressRun = async (access, fields, { locals: { root } }) => {
  const { alone } = fields,
    code = typedCode(fields.code, root),
    list = listIn(fields.list);
  if (typeof alone !== "boolean" || !code || !list || !only(fields, "code", "alone", "list")) return empty(400);
  const no = refusal(await takeMonth(access.userId));
  if (no) return no;
  if (!(await stillHere(access.staff))) return empty(404);
  const { final, state } = await standing(systemClock);
  if (!final) return refusedNow(access, w.wrong.month);
  if (!mayStart(state)) return refusedNow(access, w.wrong.open);
  let heard: Heard | undefined;
  try {
    await askAboutRefused(root);
    const said = (heard = await askForPayday(root)),
      why = w.pay(monthOf(final.month + "-15", "en"));
    const made = await askAboutMoney(
      { staff: access.staff, press: { ...pressOf(access), why } },
      { kind: PAYDAY_ASK, subject: { kind: "payday", id: final.day }, why, room: "money" },
      async (tx, at, id) => {
        const { month, closed } = await buildPayday(tx, id, access.userId, said, systemClock, list);
        // Another month went final since, and its payday is another day.
        if (month !== final.month) throw new PaydayRefused("changed");
        for (const before of closed)
          await appendRecord(tx, {
            ...lineOf(access, at, paydayOf(toMonth(before))),
            action: "payday.stop",
            why: w.replaced(monthOf(month + "-15", "en")),
          });
        return { first: [] };
      },
      { code, ...(alone && { alone: ask => yesTo(access, ask, PAYDAY_ASK, root, list) }) },
    );
    if (made.no !== null)
      return made.no === "missing"
        ? empty(404)
        : isCodeProblem(made.no)
          ? noCode(made.no)
          : refusedNow(access, w.wrong.open);
    return Response.json({
      view: await paydayRoom(access),
      done: made.done,
      notAsked: said.notAsked,
    } satisfies StartAnswer);
  } catch (cause) {
    if (cause instanceof GameError && cause.status === 409) return refusedNow(access, cause.message);
    if (!(cause instanceof PaydayRefused)) throw cause;
    return refusedNow(
      access,
      saysOf(cause),
      cause.problem === "short" && heard
        ? { has: heard.readyCents, needs: heard.readyCents + Number(cause.missingCents) }
        : undefined,
    );
  }
};

/** Stops a payday: `{ stop, why }`, by one person and at any moment. What wasn't sent stays owed. What is on its way can't be called back. */
export const stopThePayday: PressRun = async (access, fields, { params: { run: id = "" } }) => {
  const why = typedIn(fields.why, ASK_WHY_LONGEST);
  if (fields.stop !== true || !why || !only(fields, "stop", "why")) return empty(400);
  const no = refusal(await takeMonth(access.userId));
  if (no) return no;
  const { runs, run: newest } = await standing(systemClock),
    run = runs.find(one => one.id === id),
    page = () => paydayRoom(access, run === newest ? null : id);
  if (!run) return empty(404);
  try {
    return (await keepStop({ staff: access.staff, press: pressOf(access) }, { id, day: run.day, why }))
      ? Response.json(await page())
      : empty(404);
  } catch (cause) {
    if (!(cause instanceof PaydayRefused)) throw cause;
    return Response.json({ says: shell.fresh, view: await page() }, { status: 409 });
  }
};
