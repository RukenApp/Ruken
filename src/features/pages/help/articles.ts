export const topics = ["signing-in", "playing", "buying", "making"] as const;
export type Topic = typeof topics[number];

export const byTopic = {
  "signing-in": ["acode", "aforgot", "atries", "anewnum", "anemail", "account-paused"],
  playing: ["astart", "apad", "how-the-feed-works"],
  buying: ["what-does-ruken-cost"],
  making: ["get-your-game-on-ruken", "github", "record-screen", "mblack", "msent", "why-we-check-games", "mpaid", "how-the-feed-works", "web-game", "godot", "unity", "gamemaker", "bevy", "unreal"],
} as const;
export type Article = typeof byTopic[Topic][number];
/** The short guide for each answer to Made with in Studio, in the order they are drawn there. */
export const guides = { custom_web: "web-game", godot: "godot", unity: "unity", unreal: "unreal", gamemaker: "gamemaker", bevy: "bevy" } as const satisfies Record<string, Article>;
export type Guide = typeof guides[keyof typeof guides];
export const isGuide = (article: Article): article is Guide => Object.values(guides).some(id => id === article);
/** `When do I get paid?` is here only where somebody can be paid (`moneyOn`). Until then no list, no search and no address has it. */
export const isOpen = (article: Article, pays: boolean) => pays || article !== "mpaid";
/** What More about this lists. The guides are for one engine each, so nothing else lists them all, and they list only what goes with them. */
export const related = (article: Article, topic: Topic) => isGuide(article) ? ["get-your-game-on-ruken", "github"] as const
  : byTopic[topic].filter(id => id !== article && !isGuide(id));
/** The answers that are open everywhere: the site map's. */
export const articles = [...new Set<Article>(Object.values(byTopic).flat())].filter(id => isOpen(id, false));
export const featured: Article[] = ["acode", "astart", "get-your-game-on-ruken", "github", "record-screen"];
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
