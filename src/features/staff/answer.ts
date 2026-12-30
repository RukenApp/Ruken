import type { StaffWords } from "../../lib/words/staff/index.ts";

/** How long an answer about money is waited for. It takes its turn in the books, which can be 10 seconds, and a month that goes final may take 60 after that. */
export const MONEY_WAIT_MS = 75_000;

/** Why there was no yes. `late`: no answer came back, or the server broke, so it may have been kept and nobody is told that nothing changed. */
export type Refused = { says: string; late?: true };

/**
 * What came of a press on a staff page. `yes` is the answer. `no` is what the server says with a 409, when the page was old or
 * the press can't be done now, or else why it was refused.
 */
export async function answerTo<Yes, No extends object>(
  sent: Promise<Response>,
  { shell, failed }: StaffWords,
): Promise<{ yes: Yes; no?: undefined } | { yes?: undefined; no: No | Refused }> {
  try {
    const response = await sent;
    if (response.ok) return { yes: (await response.json()) as Yes };
    const { status } = response;
    if (status === 409) return { no: (await response.json()) as No };
    if (status >= 500) return { no: { says: failed, late: true } };
    return { no: { says: status === 429 ? shell.limited : status === 404 ? shell.changed : shell.nogo } };
  } catch {
    return { no: { says: failed, late: true } };
  }
}
