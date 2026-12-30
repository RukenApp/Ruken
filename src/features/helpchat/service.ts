import { systemClock, type Clock } from "../../lib/clock.ts";
import { mostOf } from "../../lib/server/ai-cost.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { pickHelpChatWords } from "../../lib/words/helpchat/index.ts";
import type { Player } from "../actions/actions.ts";
import { moneyOn } from "../money/money.ts";
import { setAside } from "../record/record.ts";
import { WORDS_MOST } from "./kinds.ts";
import { helpPages } from "./pages.ts";
import { chatFor, endAsking, gamesFor, say, startAsking } from "./repository.ts";
import { hidePrivate, outcomeOf, personFor, RULES } from "./rules.ts";

type Root = Pick<AppRoot, "auth" | "helper">;
export type Asker = Player & { isMember: boolean };

export function readSaid(fields: Record<string, unknown>) {
  const words = typeof fields.words === "string" && !fields.words.includes("\0") ? fields.words.trim() : "";
  return words && [...words].length <= WORDS_MOST && Object.keys(fields).length === 1 ? words : null;
}

/** Keeps what somebody wrote. `on` is staff's switch: off, every chat goes to a person. Our AI is asked after, and never about words that need a person at once. */
export const tellRuken = (
  root: Root,
  viewer: Asker,
  id: string,
  words: string,
  chat: string | null,
  on: boolean,
  clock = systemClock,
) => say(viewer, id, words, chat, personFor(words) ?? (on && root.helper.name !== "off" ? null : "off"), clock);

export const chatPage = (root: Root, viewer: Asker, id: string | null) => {
  const titles = new Map(helpPages(moneyOn(root)).map(({ id, title }) => [id, title]));
  return chatFor(viewer.userId, id, page => titles.get(page) ?? null);
};

/**
 * Asks the helper about the newest message of a chat, and keeps what it says. Whatever goes wrong, a person gets the chat, so nobody is
 * left with no answer. `on` is staff's switch, which may have gone off since. Answers false while another ask is out.
 */
export async function askHelper(
  root: Root,
  viewer: Asker,
  chatId: string,
  languages: readonly string[],
  on: boolean,
  clock: Clock = systemClock,
): Promise<boolean> {
  const { helper } = root,
    now = () => new Date(clock.epochMs()),
    asking = await startAsking(viewer.userId, chatId, now());
  if (!asking) return true;
  if (asking === "busy") return false;
  if (!on || helper.name === "off") {
    await endAsking(asking, "off", "", null, now());
    return true;
  }
  const pages = helpPages(moneyOn(root)),
    unknown = pickHelpChatWords(languages).unknown;
  // A card's number, a code, a phone number, an email or a birth date somebody typed never leaves Ruken.
  const ask = {
    rules: RULES,
    pages,
    about: { member: viewer.isMember, games: await gamesFor(viewer.userId) },
    said: asking.said.map(({ from, words }) => ({ from, words: hidePrivate(words, asking.at) })),
  };
  const hold =
    helper.name === "vendor" ? await setAside({ lane: "help", micros: mostOf(helper, ask), at: asking.at }) : null;
  if (typeof hold === "string") {
    await endAsking(asking, "limit", unknown, null, now());
    return true;
  }
  const said = await helper.help(ask).catch(() => ({ got: "down" as const, costMicros: hold?.micros ?? 0 }));
  const outcome = said.got === "down" ? "down" : outcomeOf(said, pages);
  const answer = typeof outcome === "string" ? outcome : (outcome.person ?? (outcome.words ? "answered" : "unsure"));
  await endAsking(asking, outcome, unknown, { adapter: helper.name, answer, hold, costMicros: said.costMicros }, now());
  return true;
}
