// What the numbers mean (AI moderation spec, section 3). It only says so: hiding, listing and locking are done elsewhere.
import type { Answer, Flag, Glanced, Looked } from "../../lib/server/looker.ts";
import type { RestOfLook } from "../creators/creators.ts";
import type { Kind, Word } from "./ports.ts";
import { isA, mayAskCare, rowsFor } from "./questions.ts";

/** Clearly bad, not sure, and enough for the owner to look, or for a brake or a trick to count. */
const CLEAR = 95,
  DOUBT = 60,
  HALF = 50;

/** No number is never a low one: it counts as not sure, and as a brake that is on. */
const numberOf = (answer: Answer) => (typeof answer === "number" ? answer : DOUBT);

/** A refusal of the whole thing is a warning. An answer nobody can read is one for staff. */
const noAnswer = (got: "refused" | "unread"): Word =>
  got === "refused" ? { say: "owner" } : { say: "unsure", reason: "other" };

type Told = Extract<Looked, { got: "answers" | "refused" | "unread" }>;

/** What a look comes to. `wrote` is what was sent as the member's own words. */
export function judge(kind: Kind, wrote: string, looked: Told): Word {
  if (looked.got !== "answers") return noAnswer(looked.got);
  const rows = rowsFor(kind),
    to = (name: string): Answer => looked.answers[name] ?? "unread",
    child = to("child");
  const likely = (use: "brake" | "trick") => rows.some(row => row.use === use && numberOf(to(row.name)) >= HALF);
  // A picture is refused when any question about it is, but for the one about its owner: that is asked for their sake (`mayNeedHelp`).
  const refused = child === "refused" || (isA(kind, "picture") && rows.some(({ name }) => to(name) === "refused"));
  if (refused || (child !== "unread" && numberOf(child) >= HALF)) return { say: "owner" };

  const [worst] = rows
    .flatMap(row => (row.use === "harm" ? [{ reason: row.reason, n: numberOf(to(row.name)) }] : []))
    .sort((a, b) => b.n - a.n);
  const short = isA(kind, "post") && wrote.trim().split(/\s+/).length < 4;
  if (worst && worst.n >= CLEAR && !short && !likely("brake")) return { say: "bad", reason: worst.reason };
  if (rows.some(row => row.use === "wrong" && numberOf(to(row.name)) >= CLEAR))
    return { say: "bad", reason: "other_game" };
  if (worst && worst.n >= DOUBT) return { say: "unsure", reason: worst.reason };
  // `sound` is no question: with it, nobody could make out what is said in a clip, so a person listens.
  return child === "unread" || looked.answers.sound === "unread" || likely("trick")
    ? { say: "unsure", reason: "other" }
    : { say: "fine" };
}

/** What the free checker's word comes to. It knows fewer harms, so it is never more than not sure, unless it is about a child. */
export function judgeFree(kind: Kind, glanced: Extract<Glanced, { got: "flags" | "refused" | "unread" }>): Word {
  if (glanced.got !== "flags") return noAnswer(glanced.got);
  if (glanced.flags.includes("child")) return { say: "owner" };
  for (const row of rowsFor(kind))
    if (row.use === "harm" && glanced.flags.some(flag => flag === row.name))
      return { say: "unsure", reason: row.reason };
  return { say: "fine" };
}

/** An answer as it is kept for the same words, with no cost. `flags` is the free checker's. */
export type Said =
  | { readonly got: "answers"; readonly answers: Readonly<Record<string, Answer>> }
  | { readonly got: "flags"; readonly flags: readonly Flag[] }
  | { readonly got: "refused" | "unread" };
/** What either checker's answer comes to. */
export const wordOf = (kind: Kind, wrote: string, said: Said): Word =>
  said.got === "flags" ? judgeFree(kind, said) : judge(kind, wrote, { ...said, costMicros: 0 });
/**
 * Whether its writer may want to hurt themselves, so that staff look first. A doubt counts, and no brake does: a false alarm costs a minute.
 * An answer to nothing at all says nothing here, as staff or the Owner get the whole post then.
 */
export function mayNeedHelp(kind: Kind, said: Said): boolean {
  if (!mayAskCare(kind)) return false;
  if (said.got === "flags") return said.flags.includes("self_harm");
  return said.got === "answers" && said.answers.self_harm !== undefined && numberOf(said.answers.self_harm) >= HALF;
}
/** The owner cleared the child question. A refusal on any other question cannot lock it again. */
export function restOfFanLook(scores: unknown): RestOfLook {
  const unsure = { to: "sent_back", why: "unsure" } as const;
  if (
    !scores ||
    typeof scores !== "object" ||
    !("got" in scores) ||
    scores.got !== "answers" ||
    !("answers" in scores) ||
    !scores.answers ||
    typeof scores.answers !== "object"
  )
    return unsure;
  const word = wordWithoutChild("fan_clip", "", scores as Said);
  return word.say === "fine" ? { to: "shown" } : word.say === "bad" ? { to: "sent_back", why: word.reason } : unsure;
}

/** What the rest of an answer comes to once the Owner said that it isn't harm to a child. An answer that said nothing else leaves the rest to staff. */
export function wordWithoutChild(kind: Kind, wrote: string, said: Said): Word {
  if (said.got === "answers") return wordOf(kind, wrote, { ...said, answers: { ...said.answers, child: 0 } });
  return said.got === "flags"
    ? judgeFree(kind, { ...said, flags: said.flags.filter(flag => flag !== "child") })
    : { say: "unsure", reason: "other" };
}
