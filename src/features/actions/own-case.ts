import type { Press } from "../record/record.ts";
import type { Own, Waiting } from "./ports.ts";
import type { Tx } from "./repository.ts";

// Nobody on staff decides about themselves (staff spec, section 2.4).

/** Who decides. `alone` answers whether nobody else active on staff has the power of this press. `solo` is another question. */
export type Decider = Press & { alone: (tx: Tx) => Promise<boolean> };

/** `makerId` is whose game a post is on. What players say about a game is its maker's own case, whoever wrote it. */
export const ownOf = (writerId: string, reports: { userId: string }[], userId: string, makerId?: string): Own =>
  writerId === userId ? "yours" : reports.some(report => report.userId === userId) ? "reported" : makerId === userId ? "on_your_game" : null;

/** How many reports wait, and since when. None wait on a thing somebody decided while it was being read. */
export const waitingSince = (reports: { madeAt: Date }[]): Pick<Waiting, "count" | "since"> =>
  ({ count: reports.length, since: reports.map(({ madeAt }) => madeAt.toISOString()).sort()[0] ?? "" });

/**
 * The press as its line names it, or null when someone else has to decide. When nobody else can, the person may, and the line
 * says so. That is asked in the decision's own transaction, and only about a case of their own.
 */
export async function decided(tx: Tx, { alone, ...press }: Decider, own: Own): Promise<Press | null> {
  if (!own) return press;
  return await alone(tx) ? { ...press, doneAlone: true } : null;
}
