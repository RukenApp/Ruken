import { Temporal } from "@js-temporal/polyfill";
import { CALENDAR_ZONE, type Clock } from "../../lib/clock.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "./fields.ts";

const words = inAsked(pickMakerWords);

export function releaseAt(value: unknown, clock: Clock): Date | null {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))
    throw new GameError(words.questions.date);
  let at;
  try {
    at = Temporal.PlainDateTime.from(value).toZonedDateTime(CALENDAR_ZONE);
    if (at.toPlainDateTime().toString({ smallestUnit: "minute" }) !== value) throw new RangeError();
  } catch {
    throw new GameError(words.questions.date);
  }
  const now = clock.now().toZonedDateTimeISO(CALENDAR_ZONE);
  if (at.epochMilliseconds < now.add({ hours: 1 }).epochMilliseconds) throw new GameError(words.questions.early);
  if (at.epochMilliseconds > now.add({ years: 1 }).epochMilliseconds) throw new GameError(words.questions.late);
  return new Date(at.epochMilliseconds);
}
