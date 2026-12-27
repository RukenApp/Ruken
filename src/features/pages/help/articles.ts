export const topics = ["signing-in", "playing", "buying", "making"] as const;
export type Topic = typeof topics[number];

export const byTopic = {
  "signing-in": ["acode", "aforgot", "atries", "anewnum", "anemail", "account-paused"],
  playing: ["astart", "apad", "how-the-feed-works"],
  buying: ["what-does-ruken-cost"],
  making: ["get-your-game-on-ruken", "github", "record-screen", "mblack", "msent", "why-we-check-games", "mpaid", "how-the-feed-works"],
} as const;
export type Article = typeof byTopic[Topic][number];
/** `When do I get paid?` is here only where somebody can be paid (`moneyOn`). Until then no list, no search and no address has it. */
export const isOpen = (article: Article, pays: boolean) => pays || article !== "mpaid";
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
