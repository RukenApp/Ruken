import type { Facts } from "./json-ld.ts";

const url = "https://ruken.io/";
/** What a game's page says it is. Search engines show a game that runs in the browser as an app. */
export const gameFacts = (game: {
  name: string;
  line: string;
  slug: string;
  maker: string;
  poster?: string;
}): Facts => ({
  "@type": ["VideoGame", "WebApplication"],
  name: game.name,
  description: game.line,
  url: url + "g/" + game.slug,
  applicationCategory: "GameApplication",
  operatingSystem: "Any",
  author: { "@type": "Person", name: game.maker },
  ...(game.poster ? { image: new URL(game.poster, url).href } : {}),
});
