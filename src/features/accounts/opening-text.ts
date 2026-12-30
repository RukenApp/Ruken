import type { Clock } from "../../lib/clock.ts";
import { TextError, TextNotSetUp, textFailureCode, type Texter } from "../../lib/server/text.ts";
import {
  claimOpeningText,
  forgetWaiting,
  returnOpeningText,
  type AccountDatabase,
  type CountryWaiting,
} from "./repository.ts";

/** Twilio said no, or was never asked. After any other failure the text may still have gone. */
const surelyNotSent = (error: unknown) =>
  error instanceof TextError && (error.responseCode < 500 || error instanceof TextNotSetUp);

/**
 * Sends the one text promised by "Tell me when", then deletes the number. Nothing sends that text yet. Whatever does must
 * call this for each number, and never the texter itself.
 *
 * Before the first of these texts is ever sent, the Privacy page must say that Ruken keeps this list of numbers, and why.
 *
 * - "texted": it went, and the number is gone.
 * - "not-sent": it surely didn't go. The number waits, and can be tried again.
 * - "unsure": no clear answer came. The number stays, and is never texted again, because the text may have gone.
 * - "not-waiting": the number isn't on the list, or its text was already taken by another run.
 */
export async function textCountryOpenThenForget(
  { db, texter, clock }: { db: AccountDatabase; texter: Pick<Texter, "send">; clock: Clock },
  { countryCode, phoneNumber }: CountryWaiting,
  body: string,
): Promise<"texted" | "not-sent" | "unsure" | "not-waiting"> {
  const waiting = { countryCode, phoneNumber };
  if (!(await claimOpeningText(db, waiting, new Date(clock.epochMs())))) return "not-waiting";
  let sent = false;
  try {
    ({ sent } = await texter.send({ to: phoneNumber, line: "news", body }));
  } catch (error) {
    console.error(`country open: the text did not go: ${textFailureCode(error)}`);
    if (!surelyNotSent(error)) return "unsure";
  }
  await (sent ? forgetWaiting : returnOpeningText)(db, waiting);
  return sent ? "texted" : "not-sent";
}
