import type { Found } from "./ports.ts";

// What an answer about a payout means (section 7.5). Nothing here reads or writes anything.

/** Where a payout can stand once the provider was asked to send it. */
export type Asked = "sending" | "sent" | "paid" | "failed" | "returned";
/** What the provider says became of one it knows. */
export type Says = Extract<Found, { id: string }>["status"];

/** One that came back, or never went, goes out again only by way of `sent`. That it failed or came back is nothing new, and `stuck` never says that it went. */
const BACK = { sent: ["sent"], paid: ["sent", "paid"], failed: [], stuck: [], returned: [] } as const;
const MOVES: Record<Asked, Record<Says, readonly Asked[]>> = {
  sending: { sent: ["sent"], paid: ["sent", "paid"], failed: ["sent", "failed"], stuck: ["sent"], returned: ["sent", "returned"] },
  sent: { sent: [], paid: ["paid"], failed: ["failed"], stuck: [], returned: ["returned"] },
  // It was handed over, so a failure after that is money that came back.
  paid: { sent: [], paid: [], failed: ["returned"], stuck: [], returned: ["returned"] },
  failed: BACK, returned: BACK,
};
/** Each move from where we have a payout to what the provider says of it, in order. */
export const movesTo = (state: Asked, says: Says) => MOVES[state][says];

/** One row of what was asked and answered about a payout. */
export interface Call { what: "send" | "find" | "written"; answer: string; at: Date }
const HOUR_MS = 3_600_000;
/** How long after a try the next one may go, how long after the first one tries go on, and how long after the last one a `none` counts. */
const TRY_MS = HOUR_MS / 2, TRIES_MS = 23 * HOUR_MS, LOST_MS = 24 * HOUR_MS;

const sendsOf = (calls: readonly Call[]) => calls.filter(({ what }) => what === "send");
const triesOf = (calls: readonly Call[]) => sendsOf(calls).filter(({ answer }) => answer === "asking").map(({ at }) => at.getTime());
/** Whether anything ever said that the provider had it. */
const wasHad = (calls: readonly Call[]) => calls.some(({ what, answer }) => what === "send" ? answer === "seen" || answer.startsWith("sent:") : answer !== "none" && answer !== "down");
/** The last no to a send. */
const lastNo = (calls: readonly Call[]) => sendsOf(calls).findLast(({ answer }) => answer === "short" || answer.startsWith("refused:"));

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
  return { mayTry: since >= TRY_MS && mayGoAgain(calls, now), lost: since < LOST_MS ? null : lastNo(calls)?.answer.replace("refused:", "") ?? "not-sent" };
}
