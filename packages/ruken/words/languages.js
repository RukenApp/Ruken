import { making } from "./making.js";
import { PREFIX } from "./prefix.js";

/** @typedef {{ from: string, to: string | null, by: "ai" | "maker", seen: boolean }} Line */
/** @typedef {{ code: string, name: string, live: boolean, state: "draft" | "waiting" | "sent_back" | "live", translating: boolean, lines: Line[], seen?: string | null, ask: { back: { words: string } | null } | null, why?: string | null }} Language */

/** @param {number} n */
const lines = n => (n === 1 ? "1 line" : `${n} lines`);
const states = { draft: "Not finished", waiting: "Waiting for a check", sent_back: "Sent back", live: "On your page" };

/** @param {Language} language */
function left({ translating, lines: all }) {
  if (translating) return "Our AI is translating it. Look again in a minute.";
  const blank = all.filter(({ to }) => to === null).length,
    unseen = all.filter(({ to, seen }) => to !== null && !seen).length;
  return (
    [blank && `${lines(blank)} to write`, unseen && `${lines(unseen)} to look at`].filter(Boolean).join(", ") ||
    `${lines(all.length)}, all looked at`
  );
}

export const languages = {
  usage:
    `${PREFIX} languages <game> | languages show|add|translate|send|take-off|remove <game> <language> | ` +
    `languages say <game> <language> <line number> "<words>" | languages looks-right <game> <language> <line numbers>`,
  summary: "Add languages to your game's page, look them over and send them for a check.",
  empty: "Your game's page is only in English.",
  missing: "Your game isn't in that language yet, so nothing was changed.",
  noLine: `Your game has no line with that number in this language. See them with ${PREFIX} languages show.`,
  removed: "Deleted. What players read stays.",
  asked: "An Owner has to say yes before we check it.",
  /** @param {Language} language */
  row: language =>
    `${language.code} · ${language.name} · ${states[language.state]}\n  ${left(language)}` +
    (language.live && language.state !== "live" ? "\n  Players still read the one from before." : "") +
    (language.ask
      ? `\n  ${language.ask.back ? `An Owner sent it back: ${language.ask.back.words}` : "It's waiting for an Owner's OK."}`
      : "") +
    making.why(language.why),
  /** @param {Language} language */
  now: language => `Now: ${states[language.state]}`,
  /** @param {number} number @param {Line} line */
  line: (number, { from, to, by, seen }) =>
    `${number}. ${from}\n   ${to === null ? "(nothing yet)" : to + (seen ? "" : by === "ai" ? " (our AI wrote it, look at it)" : " (look at it)")}`,
  /** @param {string} from @param {string} to */
  said: (from, to) => `${from}\n  ${to}`,
};
