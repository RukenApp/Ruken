import { systemClock } from "../../../lib/clock.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { typedNumber } from "../../accounts/accounts.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { recordLines } from "../../record/record.ts";
import { findByPhone, findByWords, takeLook, takePhone } from "../repository.ts";
import { PHONE_SIGNS, type FindView, type Found } from "./find.browser.ts";
import type { Access, PressRun } from "./shell.ts";

const words = pickStaffWords("en").shell;
/** The longest thing Look up reads. The rest is left off. */
const LONGEST = 80;
const LATELY = 5;

/** Stops here once this person has looked too often in the last minute. */
async function look({ userId }: Access) {
  if (!(await takeLook(userId)).allowed) throw new GameError(words.limited, 429);
}

/** The whole number that was typed, or null when it is not one. Seven digits or more, and nothing but a number's signs. */
function numberIn(typed: string): string | null {
  const digits = typed.replace(/\D/g, "");
  if (digits.length < 7 || !PHONE_SIGNS.test(typed)) return null;
  const plain = (typed.trimStart().startsWith("+") ? "+" : "") + digits;
  return typedNumber("US", plain) ?? "+" + digits.replace(/^(?:00|011)/, "");
}

/** A name, or the last part of a ruken.io address, without its @. */
const termIn = (typed: string) =>
  typed.replace(/^(?:https?:\/\/)?(?:www\.)?ruken\.io\/(?:g\/)?([^/?#]*).*$/i, "$1").replace(/^@/, "")
    .normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

/** Who this person looked at lately, newest first and each once. */
export async function findRoom({ userId }: Access): Promise<FindView> {
  const looks = await recordLines({ see: { own: userId }, show: "look_ups", search: "account.open" });
  const lately = new Map<string, FindView["lately"][number]>();
  for (const { subjectId, subjectName, at } of looks?.lines ?? [])
    if (subjectId && subjectName && !lately.has(subjectId)) lately.set(subjectId, { id: subjectId, name: subjectName, at });
  return { now: systemClock.epochMs(), lately: [...lately.values()].slice(0, LATELY) };
}

/** Looks for what was typed. It comes in the body and is never answered back, so no address or log holds it. */
export const lookFor: PressRun = async (access, { q }) => {
  // Postgres takes no NUL in text.
  if (typeof q !== "string" || q.includes("\0")) return empty(400);
  const typed = q.slice(0, LONGEST).trim(), number = numberIn(typed), term = termIn(typed);
  if (!number && !term) return empty(400);
  await look(access);
  if (number && !(await takePhone(access.userId)).allowed) throw new GameError(words.limited, 429);
  const found: Found = number
    ? { by: "phone", people: await findByPhone(number, access.staff), games: [] }
    : { by: "words", ...await findByWords(term) };
  return Response.json(found);
};
