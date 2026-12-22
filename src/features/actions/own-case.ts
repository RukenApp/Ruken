import type { Press } from "../record/record.ts";
import type { Own } from "./ports.ts";

// Nobody on staff decides about themselves (staff spec, section 2.4).

/** Who decides. `solo` is true while nobody else on staff could do it for them. */
export type Decider = Press & { solo: boolean };

export const ownOf = (writerId: string, reports: { userId: string }[], userId: string): Own =>
  writerId === userId ? "yours" : reports.some(report => report.userId === userId) ? "reported" : null;

/** The press as its line names it, or null when someone else has to decide. A person alone on staff may, and the line says so. */
export function decided({ solo, ...press }: Decider, own: Own): Press | null {
  if (!own) return press;
  return solo ? { ...press, doneAlone: true } : null;
}
