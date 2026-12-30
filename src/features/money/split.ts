import { addMonths, monthOf, monthOfDay, type Day, type Month } from "./calendar.ts";
import { MOST_PEOPLE } from "./share-form.ts";

// Who shares a studio's money, in whole percents that add up to 100, and who must say yes before that changes.

export interface Share {
  userId: string;
  percent: number;
}

/** Shares everyone agreed to. A version is never edited: a change is a new one, from a later month. */
export interface Split {
  id: string;
  from: Month;
  at: Date;
  shares: readonly Share[];
}

const byPerson = (a: Share, b: Share) => (a.userId < b.userId ? -1 : 1);

/**
 * Who shares a studio's money in a month, by their id. The newest split whose first month has come counts, and with none it is all
 * the maker's. The part of someone who has left goes to the maker from the month after their last day.
 */
export function sharesFor(
  makerUserId: string,
  month: Month,
  splits: readonly Split[],
  left: readonly { userId: string; lastDay: Day }[] = [],
): Share[] {
  const newest = splits
    .filter(({ from }) => from <= month)
    .sort((a, b) =>
      a.from !== b.from ? (a.from < b.from ? 1 : -1) : b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1),
    )[0];
  const percents = new Map<string, number>();
  for (const { userId, percent } of newest?.shares ?? [{ userId: makerUserId, percent: 100 }]) {
    const gone = left.some(person => person.userId === userId && monthOfDay(person.lastDay) < month);
    const to = gone ? makerUserId : userId;
    percents.set(to, (percents.get(to) ?? 0) + percent);
  }
  return [...percents].map(([userId, percent]) => ({ userId, percent })).sort(byPerson);
}

export { MOST_PEOPLE };

/** One person a change touches: what they have, what they would have (0 when they lose it), and what they said. */
export interface AskPart extends Share {
  had: number;
  answer: "yes" | "no" | null;
}

/** `percent`: a share that isn't a whole 1 to 100. `sum`: they don't add up to 100. `same`: nothing would change. */
export type SplitProblem = "nobody" | "too-many" | "twice" | "percent" | "sum" | "same";

/** What a change asks of whom: everyone in the old shares or the new. Asking is the asker's own yes. */
export function askFor(
  askerId: string,
  old: readonly Share[],
  next: readonly Share[],
): { problem: SplitProblem } | { parts: AskPart[] } {
  if (!next.length) return { problem: "nobody" };
  if (next.length > MOST_PEOPLE) return { problem: "too-many" };
  const wanted = new Map(next.map(({ userId, percent }) => [userId, percent])),
    had = new Map(old.map(({ userId, percent }) => [userId, percent]));
  if (wanted.size < next.length) return { problem: "twice" };
  if (next.some(({ percent }) => !Number.isInteger(percent) || percent < 1 || percent > 100))
    return { problem: "percent" };
  if (next.reduce((all, { percent }) => all + percent, 0) !== 100) return { problem: "sum" };
  if (wanted.size === had.size && next.every(({ userId, percent }) => had.get(userId) === percent))
    return { problem: "same" };
  return {
    parts: [...new Set([...had.keys(), ...wanted.keys()])]
      .map(userId => ({
        userId,
        had: had.get(userId) ?? 0,
        percent: wanted.get(userId) ?? 0,
        answer: userId === askerId ? ("yes" as const) : null,
      }))
      .sort(byPerson),
  };
}

/** True once everyone has said yes. */
export const allAgreed = (parts: readonly Pick<AskPart, "answer">[]) =>
  parts.length > 0 && parts.every(({ answer }) => answer === "yes");

/** The first month new shares count, when the last yes comes now: the next one in Chicago, so no month that has begun changes. */
export const splitStarts = (epochMs: number) => addMonths(monthOf(epochMs), 1);
