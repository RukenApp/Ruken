import type { Clock } from "../../lib/clock.ts";
import { type AccountDatabase, recordBirthday, birthdayOf } from "./repository.ts";
import { ageCheck, isAdultOn, type BirthDate } from "./age.ts";
import { minAgeIn } from "./countries.ts";

export type AgeErrorCode = "INVALID_DATE" | "AGE_NOT_ALLOWED" | "AGE_ALREADY_SET";

export class AgeError extends Error {
  override readonly name = "AgeError";
  readonly code: AgeErrorCode;

  constructor(code: AgeErrorCode) {
    super(code);
    this.code = code;
  }
}

/**
 * Answers the age question for an account. Stores the 18th birthday once and never the birth date.
 * Someone too young for where they live writes nothing. The write only matches a row whose `adultOn`
 * is still null, so two answers sent at once cannot both land: the second one is `AGE_ALREADY_SET`.
 */
export async function setBirthDate(
  db: AccountDatabase,
  clock: Clock,
  input: { userId: string; date: BirthDate },
): Promise<{ minor: boolean }> {
  const user = await birthdayOf(db, input.userId);
  const age = ageCheck(input.date, clock, minAgeIn(user?.countryCode ?? null, user?.regionCode ?? null));
  if (age.kind === "invalid") throw new AgeError("INVALID_DATE");
  if (age.kind === "too-young") throw new AgeError("AGE_NOT_ALLOWED");

  const written = await recordBirthday(db, input.userId, new Date(age.adultOn));
  if (written.count === 0) throw new AgeError("AGE_ALREADY_SET");
  return { minor: age.kind === "minor" };
}

/** Whether this signed-in person is known to be 18 or over today. */
export async function isKnownAdult(db: AccountDatabase, clock: Clock, userId: string): Promise<boolean> {
  const user = await birthdayOf(db, userId);
  return isAdultOn(user?.adultOn ?? null, clock);
}
