import type { Writer, Written } from "../../../lib/server/ai-writer.ts";
import { realClock, type Clock } from "../../../lib/machines/budget.ts";
import { accountCounts, waitingCounts } from "../store/reads.ts";

// What the staff AI is asked to write, and what it is told (staff spec, sections 6.4 and 6.6). It is told counts and nothing
// else: no name, no number and nothing a member wrote. It answers words to read, never a press.

type Ask = Parameters<Writer["write"]>[0];

/** A few sentences take longer than a yes or no. */
export const WRITE_BUDGET_MS = 20_000;
const WORDS_MAX = 8_000;

const sound = (written: Written) =>
  "cannot" in written
    ? ["off", "limit", "unsure"].includes(written.cannot)
    : typeof written.words === "string" &&
      !!written.words.trim() &&
      Array.isArray(written.looked) &&
      written.looked.every(room => typeof room === "string") &&
      Number.isSafeInteger(written.costMicros) &&
      written.costMicros >= 0;

/** What the writer is asked. It is told what waits in `rooms`, the ones the person asking may open. `userId` is the account a summary is about. */
export async function askOf(
  purpose: Ask["purpose"],
  question: string,
  rooms: readonly string[],
  userId?: string,
): Promise<Ask> {
  const waiting = Object.fromEntries(Object.entries(await waitingCounts()).filter(([room]) => rooms.includes(room)));
  return { purpose, question, facts: { waiting, ...(userId && { account: await accountCounts(userId) }) } };
}

/** Asks the writer. No answer in time, or one of the wrong shape, is unsure. */
export async function write(writer: Writer, ask: Ask, clock: Clock = realClock): Promise<Written> {
  const unsure: Written = { cannot: "unsure" };
  let timer: unknown;
  const late = new Promise<Written>(resolve => {
    timer = clock.setTimeout(() => resolve(unsure), WRITE_BUDGET_MS);
  });
  try {
    const written = await Promise.race([writer.write(ask), late]);
    if (!sound(written)) return unsure;
    return "cannot" in written
      ? written
      : { ...written, words: [...written.words.replaceAll("\0", "")].slice(0, WORDS_MAX).join("").toWellFormed() };
  } catch {
    return unsure;
  } finally {
    clock.clearTimeout(timer);
  }
}
