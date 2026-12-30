import type { HelpPage } from "../../lib/server/helper.ts";
import { pickHelpWords } from "../../lib/words/help/index.ts";
import { pickLegalWords } from "../../lib/words/legal/index.ts";

// Everything the helper may answer from: the words of Help, Terms and Privacy as they are on the page. English, which is what is checked.

/** Every word in there, one to a line. A function makes a line out of a number the page puts in, so those are left out. */
function linesOf(value: unknown): string[] {
  if (typeof value === "string") return value.startsWith("/") || value.startsWith("https://") ? [] : [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(linesOf);
}
const textOf = (...parts: unknown[]) => parts.flatMap(linesOf).join("\n");

/** What Privacy says of things that aren't open yet. The page adds these when they are (`Privacy.svelte`). */
const LATER = ["shares", "fans", "paid"];

/** `pays`: somebody can be paid here (`moneyOn`). Without that no page speaks of it. */
export function helpPages(pays: boolean): HelpPage[] {
  const w = pickHelpWords("en"),
    { terms, privacy } = pickLegalWords("en");
  /** What an answer has on its own page beside its lines (HelpAnswer.svelte). */
  const more: Partial<Record<keyof typeof w.answers, unknown[]>> = {
    "get-your-game-on-ruken": [w.need, w.needs, w.guide, w.later, w.change, w.fixes, w.fix],
    github: [w.github, w.folder, w.setup],
    "record-screen": [w.recording],
    "how-the-feed-works": [w.feed],
  };
  return [
    ...Object.entries(w.answers)
      .filter(([id]) => pays || id !== "mpaid")
      .map(([id, { title, ...answer }]) => ({
        id: "/help/" + id,
        title,
        text: textOf(answer, more[id as keyof typeof more]),
      })),
    { id: "/terms", title: terms.title, text: textOf(terms) },
    {
      id: "/privacy",
      title: privacy.title,
      text: textOf(...Object.entries(privacy).flatMap(([part, words]) => (LATER.includes(part) ? [] : [words]))),
    },
  ];
}

/** Help's own answers, for staff to start one of theirs from. The steps are the ones on the page. */
export const savedAnswers = (pays: boolean) =>
  Object.entries(pickHelpWords("en").answers)
    .filter(([id]) => pays || id !== "mpaid")
    .map(([, answer]) => ({
      title: answer.title,
      words: [...answer.lines, ...("note" in answer ? [answer.note] : [])].join("\n"),
    }));
