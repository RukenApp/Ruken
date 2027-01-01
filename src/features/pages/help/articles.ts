import { guides } from "../../../lib/guides.ts";
import type { Hidden } from "../../../lib/hidden.ts";

export const topics = ["signing-in", "playing", "safety", "buying", "making"] as const;
export type Topic = (typeof topics)[number];

export const byTopic = {
  "signing-in": ["acode", "aforgot", "get-into-ruken", "atries", "anewnum", "anemail"],
  playing: ["astart", "not-out-yet", "apad", "how-the-feed-works"],
  safety: ["report-something", "block-someone", "got-a-warning", "account-paused", "delete-my-account"],
  buying: ["what-does-ruken-cost"],
  making: [
    "get-your-game-on-ruken",
    "try-it-early",
    "github",
    "record-screen",
    "ruken-kit",
    "terminal",
    "mblack",
    "msent",
    "why-we-check-games",
    "mpaid",
    "how-the-feed-works",
    "web-game",
    "godot",
    "unity",
    "gamemaker",
    "bevy",
    "unreal",
  ],
} as const;
export type Article = (typeof byTopic)[Topic][number];
export type Guide = (typeof guides)[keyof typeof guides];
export const isGuide = (article: Article): article is Guide => Object.values(guides).some(id => id === article);
/** Whether a feature is out of sight (src/lib/hidden.ts). */
type Off = (what: Hidden) => boolean;
const none: Off = () => false;
/** What each answer is about, where that can be out of sight. */
const about: Partial<Record<Article, Hidden>> = {
  "what-does-ruken-cost": "store",
  anewnum: "phone",
  unreal: "unreal",
  "not-out-yet": "early",
  "try-it-early": "early",
};
/**
 * `When do I get paid?` is here only where somebody can be paid (`moneyOn`), and an answer about something out of sight goes with it.
 * Until then no list, no search and no address has it.
 */
export const isOpen = (article: Article, pays: boolean, off = none) =>
  (pays || article !== "mpaid") && !(about[article] && off(about[article]));
/** The topics that have an answer to show. */
export const topicsOf = (off = none) => topics.filter(topic => byTopic[topic].some(id => isOpen(id, false, off)));
/** What More about this lists. The guides are for one engine each, so nothing else lists them all, and they list only what goes with them. Unreal's files are too big for GitHub. */
export const related = (article: Article, topic: Topic) =>
  isGuide(article)
    ? article === "unreal"
      ? (["get-your-game-on-ruken"] as const)
      : (["get-your-game-on-ruken", "github"] as const)
    : byTopic[topic].filter(id => id !== article && !isGuide(id));
/** What an answer has somebody type or paste, the same in every language. The kit's lines are the ones Studio shows. */
export const typed: Partial<Record<Article, string>> = {
  "ruken-kit": `<script src="https://ruken.io/kit.js"></script>

window.ruken?.onpause(paused => { /* stop your game, or let it go on */ });
window.ruken?.onmute(muted => { /* turn your sound off, or on again */ });`,
  terminal: `npx @ruken/cli sign-in
npx @ruken/cli new "Moon Run"
npx @ruken/cli files moon-run moon.zip`,
};
/** The answers that are open everywhere: the site map's. */
export const articlesOf = (off = none) =>
  [...new Set<Article>(Object.values(byTopic).flat())].filter(id => isOpen(id, false, off));
export const featured: Article[] = ["acode", "get-into-ruken", "astart", "report-something", "get-your-game-on-ruken"];
export const changed: Partial<Record<Article, string>> = { "how-the-feed-works": "2026-12-19T12:00:00Z" };

export function topicOf(article: Article, from: string | null): Topic {
  if (article === "how-the-feed-works" && from === "/help/topic/making") return "making";
  return topics.find(topic => byTopic[topic].some(id => id === article))!;
}

export function answerLink(article: Article, from?: Topic | "get-your-game-on-ruken") {
  const path = "/help/" + article;
  if (!from) return path;
  return path + "?from=/help/" + (from === "get-your-game-on-ruken" ? from : "topic/" + from);
}
