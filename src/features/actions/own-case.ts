import type { Press } from "../record/record.ts";
import type { Own, Waiting } from "./ports.ts";
import type { Tx } from "./repository.ts";

// Nobody on staff decides about themselves (staff spec, section 2.4).

/**
 * Everyone a case is about. `maker` is whose game a post is on: what players say about a game is its maker's own case, whoever
 * wrote it. `under` is who wrote the reported replies under a talk. It never leaves the server, because it names who reported.
 */
export type Whose = { writer: string; reporters: string[]; maker?: string; under?: string[] };

/** Who decides. `alone` answers whether nobody else on staff could decide this case. `solo` is another question. */
export type Decider = Press & { alone: (whose: Whose, tx: Tx) => Promise<boolean> };

export const ownOf = ({ writer, reporters, maker, under }: Whose, userId: string): Own =>
  writer === userId ? "yours" : reporters.includes(userId) ? "reported" : maker === userId ? "on_your_game"
    : under?.includes(userId) ? "part_yours" : null;

/** How many reports wait, and since when. None wait on a thing somebody decided while it was being read. */
export const waitingSince = (reports: { madeAt: Date }[]): Pick<Waiting, "count" | "since"> =>
  ({ count: reports.length, since: reports.map(({ madeAt }) => madeAt.toISOString()).sort()[0] ?? "" });

/**
 * The press as its line names it, or null when someone else has to decide. When nobody else can, the person may, and the line
 * says so. That is asked in the decision's own transaction, and only about a case of their own.
 */
export async function decided(tx: Tx, { alone, ...press }: Decider, whose: Whose): Promise<Press | null> {
  if (!ownOf(whose, press.actorId)) return press;
  return await alone(whose, tx) ? { ...press, doneAlone: true } : null;
}
