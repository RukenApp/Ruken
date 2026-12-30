import type { Found } from "./ports.ts";

// What an answer about a payout means (section 7.5). Nothing here reads or writes anything.

/** Where a payout can stand once the provider was asked to send it. */
export type Asked = "sending" | "sent" | "paid" | "failed" | "returned";
/** What the provider says became of one it knows. */
export type Says = Extract<Found, { id: string }>["status"];

/** One that came back, or never went, goes out again only by way of `sent`. That it failed or came back is nothing new, and `stuck` never says that it went. */
const BACK = { sent: ["sent"], paid: ["sent", "paid"], failed: [], stuck: [], returned: [] } as const;
const MOVES: Record<Asked, Record<Says, readonly Asked[]>> = {
  sending: {
    sent: ["sent"],
    paid: ["sent", "paid"],
    failed: ["sent", "failed"],
    stuck: ["sent"],
    returned: ["sent", "returned"],
  },
  sent: { sent: [], paid: ["paid"], failed: ["failed"], stuck: [], returned: ["returned"] },
  // It was handed over, so a failure after that is money that came back.
  paid: { sent: [], paid: [], failed: ["returned"], stuck: [], returned: ["returned"] },
  failed: BACK,
  returned: BACK,
};
/** Each move from where we have a payout to what the provider says of it, in order. */
export const movesTo = (state: Asked, says: Says) => MOVES[state][says];

/** What the provider answered in writing about a payout nobody can explain. */
export type Written = "arrived" | "never-sent" | "came-back";
const WRITTEN: Record<Written, Partial<Record<Asked, readonly Asked[]>>> = {
  // A `paid` one that is `stuck` stays where it is. The answer only says that nobody has to wonder about it any more.
  arrived: { sending: ["sent", "paid"], sent: ["paid"], paid: [] },
  "never-sent": { sending: ["failed"], sent: ["failed"] },
  "came-back": { sending: ["sent", "returned"], sent: ["returned"], paid: ["returned"] },
};
/** For one that failed or came back, while the search answers about another payout. Its money is back already, so only that it arrived moves anything. */
const WRITTEN_BACK: Record<Written, readonly Asked[]> = { arrived: BACK.paid, "never-sent": [], "came-back": [] };
/** Its money is back, or was never gone. */
export const isBack = (state: Asked) => state === "failed" || state === "returned";
/** Each move a written answer makes, or null when it can't be entered for a payout that stands there. `odd`: the search answers about another payout. */
export const movesWritten = (state: Asked, said: Written, odd = false): readonly Asked[] | null =>
  WRITTEN[said][state] ?? (odd && isBack(state) ? WRITTEN_BACK[said] : null);

/** One row of what was asked and answered about a payout. */
export interface Call {
  what: "send" | "find" | "written";
  answer: string;
  at: Date;
}
const HOUR_MS = 3_600_000;
/** How long after a try the next one may go, how long after the first one tries go on, and how long after the last one a `none` counts. */
const TRY_MS = HOUR_MS / 2,
  TRIES_MS = 23 * HOUR_MS,
  LOST_MS = 24 * HOUR_MS;

const sendsOf = (calls: readonly Call[]) => calls.filter(({ what }) => what === "send");
const triesOf = (calls: readonly Call[]) =>
  sendsOf(calls)
    .filter(({ answer }) => answer === "asking")
    .map(({ at }) => at.getTime());
/** Whether anything ever said that the provider had it. */
const wasHad = (calls: readonly Call[]) =>
  calls.some(({ what, answer }) =>
    what === "send" ? answer === "seen" || answer.startsWith("sent:") : answer !== "none" && answer !== "down",
  );
/** The last no to a send. */
const lastNo = (calls: readonly Call[]) =>
  sendsOf(calls).findLast(({ answer }) => answer === "short" || answer.startsWith("refused:"));

/**
 * Whether the same key may go again, now or later. Not once the provider had it, or a second try was told no: that says nothing about the
 * first. And only for 23 hours, because a key is sure to be remembered for a day.
 */
export const mayGoAgain = (calls: readonly Call[], now: Date) => {
  const tries = triesOf(calls);
  return tries.length > 0 && !wasHad(calls) && !lastNo(calls) && now.getTime() - Math.min(...tries) < TRIES_MS;
};

/**
 * What to do about a payout that is still `sending` and that the provider doesn't find, by everything it was asked and answered before.
 * `lost` is why it failed, once the silence counts: a day after the last try, with nothing that ever said the provider had it. Until then
 * `mayTry` says whether the same key may go again at this moment.
 */
export function notFound(calls: readonly Call[], now: Date): { mayTry: boolean; lost: string | null } {
  const tries = triesOf(calls);
  if (wasHad(calls) || !tries.length) return { mayTry: false, lost: null };
  const since = now.getTime() - Math.max(...tries);
  return {
    mayTry: since >= TRY_MS && mayGoAgain(calls, now),
    lost: since < LOST_MS ? null : (lastNo(calls)?.answer.replace("refused:", "") ?? "not-sent"),
  };
}

/** What the search said last, also when that was no answer, or null when nobody looked yet. Another number for the same payout is no answer of its own. */
export const lastSearch = (calls: readonly Call[]) =>
  calls.filter(({ what, answer }) => what === "find" && !answer.startsWith("number:")).at(-1) ?? null;

const SAYS = ["none", "sent", "paid", "failed", "returned", "stuck", "another"] as const;
/** What a page can say of an answer. `none`: the provider doesn't find it. `another`: it answers about another payout, and whose number that is, is on no page. */
export type SearchSays = (typeof SAYS)[number];
/** What a written answer has to be held against: the last thing the search said about the payout, and whether we have the provider's own number for it, which it gives to one it took. The number itself is on no page: whoever enters an answer reads it in that. */
export interface Searched {
  search: SearchSays | null;
  held: boolean;
}
/** The answer is about another payout, so nobody knows any more what became of this one. */
export const isAnother = (answer: string) => answer.startsWith("another:");
/** An answer as a page has it. */
export const searchWord = (answer: string) => (isAnother(answer) ? "another" : answer);
/** The last thing the search said when it was asked about this payout. No answer says nothing. */
export const lastSaid = (calls: readonly Call[]): SearchSays | null =>
  calls
    .flatMap(({ what, answer }) => (what === "find" ? (SAYS.find(one => one === searchWord(answer)) ?? []) : []))
    .at(-1) ?? null;

/**
 * Whether a written answer still counts against what the search says now: it does until the search says something else than when that
 * answer was entered, once. What the search said then is the second word of the row.
 */
export function stillWritten(calls: readonly Call[], says: string): boolean {
  const entered = calls.filter(({ what }) => what === "written").at(-1);
  if (!entered) return false;
  const search = entered.answer.split(" ")[1];
  return (
    says === search &&
    calls
      .slice(calls.indexOf(entered) + 1)
      .every(
        ({ what, answer }) => what !== "find" || answer === search || answer === "down" || answer.startsWith("number:"),
      )
  );
}

/**
 * Whether `arrived` can be entered for one that failed or came back, also after something else was written about the same answer. While the search answers about another payout it
 * never says that this one went, so only a newer letter can. The newest one counts.
 */
export const mayHaveArrived = (state: Asked, calls: readonly Call[]) => isBack(state) && lastSaid(calls) === "another";

/**
 * For how many days one that ended is asked about daily. `paid`: a bank can send money back days later. `back`, for one that failed or came back, from its end and from what was written about it: it can turn out to have
 * gone. The next payday pays it again a month later, and with this many one that is found after that is heard of too. There are few of those, so each is asked about each day until then.
 */
export const LOOK_DAYS = { paid: 30, back: 75 } as const;

/** How long one may be `paid` and `stuck`, or `sent`, before nobody can explain it. */
export const DOUBT_MS = 14 * 24 * HOUR_MS;
/**
 * Whether nobody can explain a payout we have as `paid`: the search has said `stuck` and nothing else for over 14 days. A written "it arrived"
 * ends that, and it begins again at once when the search says something else than it did then, unless that is `paid`.
 */
export function doubtsPaid(calls: readonly Call[], now: Date): boolean {
  const looks = calls.filter(
      ({ what, answer }) => what === "find" && answer !== "down" && !answer.startsWith("number:"),
    ),
    last = looks.at(-1);
  if (!last || last.answer === "paid" || stillWritten(calls, last.answer)) return false;
  if (
    calls
      .filter(({ what }) => what === "written")
      .at(-1)
      ?.answer.startsWith("arrived ")
  )
    return true;
  const since = looks[looks.findLastIndex(({ answer }) => answer !== "stuck") + 1];
  return !!since && now.getTime() - since.at.getTime() > DOUBT_MS;
}
