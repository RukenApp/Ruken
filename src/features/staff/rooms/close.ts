import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { csvCell, csvFile, csvRow } from "../../../lib/csv.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import {
  bookPages,
  booksOf,
  checkMonth,
  closedMonths,
  countBooks,
  FINAL_ASK,
  finalFrom,
  finalLooks,
  finalStops,
  isMonth,
  lastCheck,
  monthDue,
  payoutsWith,
  wentOf,
  type Month,
} from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import {
  agreedCheck,
  aloneWith,
  askAboutMoney,
  finalWith,
  keepMonthCheck,
  keepSaved,
  stillHere,
  takeMonth,
} from "../repository.ts";
import { dayOf, monthOf } from "../views.ts";
import { finalAsks, yesTo } from "./asks.ts";
import {
  onlyWaits,
  type Closed,
  type CloseRow,
  type CloseView,
  type ClosingMonth,
  type FinalStop,
  type MonthBooks,
  type MonthSeen,
} from "./close.browser.ts";
import { pressOf, refusal } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell, secondYes } = pickStaffWords("en"),
  { close: w, two } = pickMoneyDeskWords("en");
/** What each ask to close a month says in the record. The page shows the check itself. */
const WHY = "It agrees with Coinflow.";

/** Why a month can't go final, in words. While it is `asked` for nobody can check it again, so what to do first is another thing. `waits`: nothing its check found can be fixed here. */
export function finalSays(
  month: Month,
  stop: FinalStop,
  { asked, waits }: { asked?: boolean; waits?: boolean } = {},
): string {
  const named = monthOf(month + "-15", "en");
  return {
    open: w.days(named),
    earlier: w.first,
    early: w.early(named, dayOf(finalFrom(month), "en")),
    unchecked: asked ? w.oldAsk : w.old,
    differs: waits ? w.waitsFirst : w.differs,
    moved: asked ? w.sinceAsk : w.since,
    changed: two.moved,
    sums: w.failed,
  }[stop];
}

export async function booksIn(month: Month): Promise<MonthBooks> {
  const went = wentOf([(await booksOf([month])).parts.get(month) ?? {}]);
  return { in: went.in, owed: went.makers - went.onward + went.brought, keeps: went.ruken, fees: went.fees };
}

const idsIn = (some: unknown) => [some].flat().filter(id => typeof id === "string");
/** What a check took as known: from its own answer, from the ask that kept that, or from what is written down of it, which names no payout. */
export async function seenIn(kept: object): Promise<MonthSeen> {
  const said = kept as Record<string, unknown>,
    cents = (name: keyof MonthSeen) => Number(said[name] ?? 0);
  const gone = idsIn(said.gone),
    rows = await payoutsWith([...gone, ...idsIn(said.back)]),
    name = await namesOf(rows.flatMap(({ userId }) => userId ?? []));
  return {
    oursCents: cents("oursCents"),
    theirsCents: cents("theirsCents"),
    waitingCents: cents("waitingCents"),
    waitingBackCents: cents("waitingBackCents"),
    goneCents: cents("goneCents"),
    backCents: cents("backCents"),
    payouts:
      said.gone === undefined
        ? null
        : rows.map(({ id, userId, cents }) => ({
            id,
            cents,
            own: !userId,
            name: userId && name(userId),
            did: gone.includes(id) ? "gone" : "back",
          })),
  };
}

/** Who closed each of these months. */
async function closersOf(months: string[]): Promise<Map<string | null, Closed>> {
  const asks = await finalWith(months),
    name = await namesOf(asks.flatMap(({ askedById, answeredById }) => [askedById, answeredById ?? ""]));
  return new Map(
    asks.map(ask => [
      ask.subjectId,
      { asked: name(ask.askedById), yes: name(ask.answeredById ?? ""), alone: ask.doneAlone },
    ]),
  );
}

type Closing = Awaited<ReturnType<typeof closedMonths>>;
/** The month to close next is the oldest that isn't final. When there is none, the one that should have closed, and else the last one that did. */
const nextOf = (months: Closing, due: Month | null) =>
  months.findLast(({ state }) => state === "closed") ?? (due ? null : (months[0] ?? null));
const finalOn = ({ finalAt }: Closing[number]) => finalAt && chicagoDayOf(finalAt.getTime());

/** Close a month. `wanted` is one that was picked, and `answer` what its check just said, which names what the row doesn't. Of a final month the ask that two people agreed to names it. */
export async function closeRoom(
  access: Access,
  {
    wanted,
    answer,
    clock = systemClock,
  }: { wanted?: string | null; answer?: { id: string } & object; clock?: Clock } = {},
): Promise<CloseView> {
  const now = new Date(clock.epochMs()),
    months = await closedMonths(),
    due = await monthDue(now),
    at = months.find(({ month }) => month === wanted) ?? nextOf(months, due);
  const month = at?.month ?? due,
    others = months.filter(one => one.state === "final" && one !== at),
    by = await closersOf(months.filter(({ state }) => state === "final").map(({ month }) => month));
  const read = async (month: Month): Promise<ClosingMonth> => {
    const check = at && (await lastCheck(month)),
      named = answer ?? (at?.state === "final" ? await agreedCheck(month) : null);
    return {
      month,
      state: at?.state ?? "open",
      books: await booksIn(month),
      from: finalFrom(month),
      finalOn: at && finalOn(at),
      statements: at?.statements ?? 0,
      stop: at ? await finalLooks(month, now) : "open",
      by: by.get(month) ?? null,
      ask: at?.state === "closed" ? ((await finalAsks(access, month))[0] ?? null) : null,
      check: check && {
        ...(await seenIn(named?.id === check.id ? named : check)),
        id: check.id,
        at: check.at.toISOString(),
        differences: check.differences,
      },
    };
  };
  const can = may(access.staff.job, access.staff.ticks, "money_move");
  return {
    now: now.getTime(),
    month: month && (await read(month)),
    can,
    alone: can && (await aloneWith(["money_move"], { writer: access.userId, reporters: [] })),
    past: others.map(one => ({ month: one.month, finalOn: finalOn(one), by: by.get(one.month) ?? null })),
  };
}

/** What the list of money rooms says of it, or null while no month is due. */
export async function closeRow(access: Access, clock: Clock = systemClock): Promise<CloseRow | null> {
  const now = new Date(clock.epochMs()),
    months = await closedMonths(),
    due = await monthDue(now),
    at = nextOf(months, due);
  if (!at) return due && { month: due, state: "early", day: finalFrom(due) };
  const { month } = at,
    [ask] = at.state === "closed" ? await finalAsks(access, month) : [];
  if (at.state === "final") return { month, state: "final", day: finalOn(at) };
  if (ask) return { month, state: ask.seat === "second" || ask.seat === "alone" ? "yours" : "waits", day: null };
  const day = finalFrom(month);
  return { month, state: chicagoDayOf(now.getTime()) < day ? "early" : "due", day };
}

/** Counts one, and stops someone who left staff before the provider is asked for a whole month. */
const mayPress = async ({ userId, staff }: Access) =>
  refusal(await takeMonth(userId)) ?? ((await stillHere(staff)) ? null : empty(404));
/** The page as it is after a press. One that was refused gets it too, with why. */
async function monthNow(
  access: Access,
  wanted: Month,
  { says, answer }: { says?: string; answer?: { id: string } } = {},
) {
  const now = await closeRoom(access, { wanted, answer });
  return says ? Response.json({ says, now }, { status: 409 }) : Response.json(now);
}
/** Asks the provider. It says why when nobody could say anything. */
async function askProvider(root: AppRoot, month: Month, userId: string) {
  const answer = await checkMonth(root, month, userId);
  return answer.problem
    ? {
        says: { open: finalSays(month, "open"), moved: w.moved, down: w.down, off: w.down, asked: secondYes.already }[
          answer.problem
        ],
      }
    : answer;
}
type Answer = Exclude<Awaited<ReturnType<typeof askProvider>>, { says: string }>;
/** Writes in the record that they checked it. False for someone who left staff meanwhile. */
const keepLine = (access: Access, month: Month, { id, agrees, differences }: Answer) =>
  keepMonthCheck({ staff: access.staff, press: pressOf(access) }, month, {
    id,
    agrees,
    differences: differences.length,
  });

/** Checks a month against the provider. `last` is the check the person saw, or null, so two presses at once ask once. */
export const checkTheMonth: PressRun = async (
  access,
  { last, ...rest },
  { params: { month = "" }, locals: { root } },
) => {
  if ((last !== null && typeof last !== "string") || !isMonth(month) || Object.keys(rest).length) return empty(400);
  const no = await mayPress(access);
  if (no) return no;
  if (((await lastCheck(month))?.id ?? null) !== last) return monthNow(access, month, { says: shell.fresh });
  // A newer check would leave the ask with an old one, and nobody could say yes to it.
  if ((await finalAsks(access, month)).length) return monthNow(access, month, { says: secondYes.already });
  const answer = await askProvider(root, month, access.userId);
  if ("says" in answer) return monthNow(access, month, answer);
  return (await keepLine(access, month, answer)) ? monthNow(access, month, { answer }) : empty(404);
};

/** An amount as a spreadsheet adds it up, with no sign for the money. */
const amount = (cents: number | bigint | null) => (cents === null ? "" : (Number(cents) / 100).toFixed(2));
/**
 * Saves the books of a final month, for whoever does Ruken's books. It is the same file each time, because nothing is posted into that month any more.
 * The rows go out as they are read. By then the request has given back its connection, so the work in the background reads them, on its own one.
 */
export const saveBooks: PressRun = async (access, { save, ...rest }, { params: { month = "" }, locals: { root } }) => {
  if (save !== true || !isMonth(month) || Object.keys(rest).length) return empty(400);
  const no = await mayPress(access);
  if (no) return no;
  if (!(await closedMonths()).some(one => one.month === month && one.state === "final"))
    throw new GameError(w.fileEarly, 409);
  const kept = await keepSaved(access.staff, {
    actor: "person",
    actorId: access.userId,
    job: access.staff.job,
    doneAlone: false,
    at: new Date(systemClock.epochMs()),
    action: "month.file",
    room: "money",
    subjectKind: "month",
    subjectId: month,
    detail: { lines: await countBooks(month) },
  });
  if (!kept) return empty(404);
  const { readable, writable } = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>(),
    text = new TextEncoder();
  root.runInBackground(async () => {
    const file = writable.getWriter();
    try {
      await file.write(text.encode(csvFile([Object.values(w.columns).map(csvCell)])));
      for await (const lines of bookPages(month))
        await file.write(
          text.encode(
            lines
              .map(line =>
                csvRow([
                  chicagoDayOf(line.at.getTime()),
                  csvCell(line.what),
                  csvCell(line.id),
                  csvCell(line.payment ?? ""),
                  amount(line.paid),
                  amount(line.fee),
                  csvCell(line.account ?? ""),
                  amount(line.moved),
                ]),
              )
              .join(""),
          ),
        );
      await file.close();
    } catch (error) {
      // Half a file has to look broken, so that nobody saves it. The one who asked may also have left.
      await file.abort(error).catch(() => {});
      console.error(`The file of a month stopped: ${error instanceof Error ? error.name : "unknown"}`);
    }
  });
  return new Response(readable, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${w.fileName(month)}"`,
    },
  });
};

/** Whether a check took more as known than the person read: a payout they didn't see named, or more money. */
const isNews = (now: Answer, read: MonthSums, saw: readonly string[]) =>
  [...now.gone, ...now.back].some(id => !saw.includes(id)) ||
  (["waitingCents", "waitingBackCents", "goneCents", "backCents"] as const).some(of => now[of] > read[of]);
type MonthSums = NonNullable<Awaited<ReturnType<typeof lastCheck>>>;

/**
 * Asks for a second yes to make a month final. `check` is the one the person saw, `saw` has the payouts it named to them, and `alone` is what
 * their page said: that nobody else can say yes. Then this one press asks and says yes, and all of that is kept or none. The provider is asked
 * once more, because what is kept of a check doesn't name its payouts, and the ask has to: whoever says yes reads them there. When that took more as
 * known than they read, they read it first and nothing is asked.
 */
export const askForFinal: PressRun = async (
  access,
  { check, saw, alone, ...rest },
  { params: { month = "" }, locals: { root } },
) => {
  if (
    typeof check !== "string" ||
    typeof alone !== "boolean" ||
    !Array.isArray(saw) ||
    !saw.every(id => typeof id === "string") ||
    !isMonth(month) ||
    Object.keys(rest).length
  )
    return empty(400);
  const no = await mayPress(access);
  if (no) return no;
  const read = await lastCheck(month);
  if (read?.id !== check) return monthNow(access, month, { says: shell.fresh });
  if ((await finalAsks(access, month)).length) return monthNow(access, month, { says: secondYes.already });
  const stops = await finalLooks(month, new Date(systemClock.epochMs()));
  if (stops) return monthNow(access, month, { says: finalSays(month, stops, { waits: onlyWaits(read.differences) }) });
  const answer = await askProvider(root, month, access.userId);
  if ("says" in answer) return monthNow(access, month, answer);
  if (!(await keepLine(access, month, answer))) return empty(404);
  if (answer.agrees && isNews(answer, read, saw)) return monthNow(access, month, { says: w.news, answer });
  try {
    const { no } = await askAboutMoney(
      { staff: access.staff, press: { ...pressOf(access), why: WHY } },
      { kind: FINAL_ASK, subject: { kind: "month", id: month }, why: WHY, room: "money" },
      async (tx, at) => {
        const stops = await finalStops(tx, month, answer.id, at);
        if (stops) throw new GameError(finalSays(month, stops, { waits: onlyWaits(answer.differences) }), 409);
        // As JSON has it: each moment is text. A month is nobody's own money.
        return { ...(JSON.parse(JSON.stringify(answer)) as Record<string, never>), first: [] };
      },
      alone ? { alone: made => yesTo(access, made, FINAL_ASK, root) } : {},
    );
    return no === "missing" ? empty(404) : monthNow(access, month, { answer, ...(no && { says: secondYes.already }) });
  } catch (cause) {
    if (!(cause instanceof GameError) || cause.status !== 409) throw cause;
    return monthNow(access, month, { says: cause.message, answer });
  }
};
