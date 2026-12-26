import { fitText } from "../accounts/accounts.ts";

// The notice texts, as site.html#texts words them, behind the "Ruken:" that opens every text of ours. Each has one link at most, always
// to the site itself, and says how to stop them.

const STOP = " Reply STOP to stop.";
/** The most of a name that isn't the one `fitText` cuts. */
const NAME_MAX = 24;
const short = (name: string) => {
  const letters = Array.from(name);
  return letters.length <= NAME_MAX ? name : letters.slice(0, NAME_MAX - 3).join("").trimEnd() + "...";
};
const gameLink = (host: string, slug: string) => ` ${host}/g/${slug}${STOP}`;

export const playtestText = (host: string, { game, slug }: { game: string; slug: string }) =>
  fitText("Ruken: You're in the ", game, ` playtest.${gameLink(host, slug)}`);

export const extraText = (host: string, { maker, extra, game, slug }: { maker: string; extra: string; game: string; slug: string }) =>
  fitText(`Ruken: ${short(maker)} added `, extra, ` to ${short(game)}.${gameLink(host, slug)}`);

export const wishlistText = (host: string, { game, slug }: { game: string; slug: string }) =>
  fitText("Ruken: ", game, ` from your wishlist is out.${gameLink(host, slug)}`);

export const answerText = (host: string) => `Ruken: A person at Ruken answered you. ${host}/inbox${STOP}`;
