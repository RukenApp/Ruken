// The six numbers of a code app, as a press brings them.
import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { type TypedCode } from "../repository.ts";
import { type CodeProblem } from "./asks.browser.ts";

/** The six numbers a press brought, as they came in now, or null when they aren't six numbers. */
export const typedCode = (typed: unknown, root: Pick<AppRoot, "staff">): TypedCode | null =>
  typeof typed === "string" && /^\d{6}$/.test(typed)
    ? { typed, at: new Date(systemClock.epochMs()), key: root.staff.sealKey }
    : null;

/** Says why the numbers didn't count, and the page has the words. Nothing was asked or answered, so the card stays as it is. */
export const noCode = (code: CodeProblem) => Response.json({ code }, { status: 409 });

export const isCodeProblem = (no: string | null): no is CodeProblem =>
  no === "wrong" || no === "used" || no === "locked";
