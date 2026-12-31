import { systemClock } from "../../../lib/clock.ts";
import { empty, fingerprint, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import {
  answeredLetters,
  letterWith,
  numberOf,
  openLetters,
  outcomesOf,
  sendAnswer,
  type Kind,
  type Outcome,
} from "../../letters/letters.ts";
import { closeLetter, pressOnce, stillHere } from "../repository.ts";
import { REPLY_LONGEST, type LetterList, type LetterView } from "./letters.browser.ts";
import type { PressRun } from "./shell.ts";

const day = (at: Date | null) => at?.toISOString() ?? null;

/** What people wrote to Ruken: what waits, with the nearest time to keep first, and then what was answered. */
export async function letterList(): Promise<LetterList> {
  const [open, answered] = await Promise.all([openLetters(), answeredLetters()]);
  return {
    now: systemClock.epochMs(),
    rows: [...open.map(one => ({ ...one, answeredAt: null, outcome: null })), ...answered].map(
      ({ id, kind, at, dueAt, answeredAt, outcome }) => ({
        id,
        kind: kind as Kind,
        at: at.toISOString(),
        dueAt: day(dueAt),
        answeredAt: day(answeredAt),
        outcome: outcome as Outcome | null,
      }),
    ),
  };
}

export async function letterPage(id: string): Promise<LetterView> {
  const found = await letterWith(id);
  if (!found) throw new GameError("", 404);
  const {
      kind,
      name,
      email,
      language,
      where,
      words,
      details,
      at,
      dueAt,
      answeredAt,
      outcome,
      answer,
      asked,
      askedAt,
      emailedAt,
    } = found,
    more = details as { work?: string; address?: string; phone?: string; sworn?: string[] };
  return {
    id,
    now: systemClock.epochMs(),
    number: numberOf(id),
    kind: kind as Kind,
    at: at.toISOString(),
    dueAt: day(dueAt),
    answeredAt: day(answeredAt),
    outcome: outcome as Outcome | null,
    name,
    email,
    language,
    where,
    words,
    work: more.work ?? null,
    address: more.address ?? null,
    phone: more.phone ?? null,
    signed: !!more.sworn?.length,
    answer,
    asked,
    askedAt: day(askedAt),
    told: !!emailedAt || !(answeredAt ?? askedAt),
  };
}

/** Closes one with what was done, or asks the writer something and leaves it open. Either is emailed to them as the person here wrote it. */
export const pressLetter: PressRun = async (
  { staff, userId },
  { outcome, words, ...rest },
  { request, params, locals: { root } },
) => {
  const id = params.id ?? "",
    answer = typeof words === "string" ? words.trim() : "";
  if (Object.keys(rest).length || !answer || answer.length > REPLY_LONGEST) return empty(400);
  const found = await letterWith(id);
  if (!found) return empty(404);
  const did = outcome === "asked" ? outcome : outcomesOf(found.kind as Kind).find(one => one === outcome);
  if (!did) return empty(400);
  const kind = "staff-letter",
    refuse = (): never => {
      throw new GameError(pickStaffWords("en").shell.fresh, 409);
    };
  let isMine = false;
  const response = await keyed(request, async key =>
    pressOnce(
      { userId, id: key, kind, fingerprint: await fingerprint(kind, [id, did, answer]) },
      staff,
      undefined,
      refuse,
      async (tx, at) => {
        const no = await closeLetter(tx, at, { actorId: userId, job: staff.job, doneAlone: false }, id, did, answer);
        isMine = !no;
        return no;
      },
    ),
  );
  if (!response.ok) return response;
  // Only the press that answered it sends the email, never the same one sent again.
  if (isMine) await sendAnswer(root, { to: found.email, language: found.language, id, answer, asks: did === "asked" });
  return (await stillHere(staff)) ? Response.json(await letterPage(id)) : empty(404);
};
