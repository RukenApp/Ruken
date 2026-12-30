import { selvesOf } from "../accounts/accounts.ts";
import type { Press } from "../record/record.ts";
import type { Own, Waiting } from "./ports.ts";
import type { Tx } from "./repository.ts";

// Nobody on staff decides about themselves (staff spec, section 2.4).

/**
 * Everyone a case is about. `maker` is whose game a post is on: what players say about a game is its maker's own case, whoever
 * wrote it. `under` is who wrote the reported replies under a talk. It never leaves the server, because it names who reported.
 * `first` made the call that the case is an ask to look at again.
 */
export type Whose = { writer: string; reporters: string[]; maker?: string; under?: string[]; first?: string | null };

/**
 * Who decides. `still` answers whether they still have the job their press relies on. `alone` answers whether nobody else on
 * staff could decide this case. `solo` is another question.
 */
export type Decider = Press & {
  still: (tx: Tx) => Promise<boolean>;
  alone: (whose: Whose, tx: Tx) => Promise<boolean>;
};

/** What a person's decision on a hidden post came to: who wrote it and why it was hidden, or why nothing changed. */
export type HiddenResult = { writer: string; reason: string } | "own" | "gone";

/** `selves` is what `selvesOf` answers: a studio's case is the own case of everyone on its team. */
export function ownOf({ writer, reporters, maker, under, first }: Whose, selves: readonly string[]): Own {
  const mine = (id?: string | null) => !!id && selves.includes(id);
  return mine(writer)
    ? "yours"
    : reporters.some(mine)
      ? "reported"
      : mine(maker)
        ? "on_your_game"
        : under?.some(mine)
          ? "part_yours"
          : mine(first)
            ? "first_call"
            : null;
}

/** How many reports wait, and since when. None wait on a thing somebody decided while it was being read. */
export const waitingSince = (reports: { madeAt: Date }[]): Pick<Waiting, "count" | "since"> => ({
  count: reports.length,
  since: reports.map(({ madeAt }) => madeAt.toISOString()).sort()[0] ?? "",
});

/**
 * The press as its line names it, or null when this person can't decide: they were taken off staff while the press came in, or
 * the case is their own. When nobody else can decide their own case, they may, and the line says so. Both are asked in the
 * decision's own transaction, before it writes anything.
 */
export async function decided(tx: Tx, { still, alone, ...press }: Decider, whose: Whose): Promise<Press | null> {
  if (!(await still(tx))) return null;
  if (!ownOf(whose, await selvesOf(press.actorId, tx))) return press;
  return (await alone(whose, tx)) ? { ...press, doneAlone: true } : null;
}
