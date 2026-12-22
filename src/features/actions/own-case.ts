import type { Press } from "../record/record.ts";
import type { Own } from "./ports.ts";

// Nobody on staff decides about themselves (staff spec, section 2.4).

/** Who decides. `solo` is true while nobody else on staff could do it for them. */
export type Decider = Press & { solo: boolean };

/** `makerId` is whose game a post is on. What players say about a game is its maker's own case, whoever wrote it. */
export const ownOf = (writerId: string, reports: { userId: string }[], userId: string, makerId?: string): Own =>
  writerId === userId ? "yours" : reports.some(report => report.userId === userId) ? "reported" : makerId === userId ? "on_your_game" : null;

/** The press as its line names it, or null when someone else has to decide. A person alone on staff may, and the line says so. */
export function decided({ solo, ...press }: Decider, own: Own): Press | null {
  if (!own) return press;
  return solo ? { ...press, doneAlone: true } : null;
}
