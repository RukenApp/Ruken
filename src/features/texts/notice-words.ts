import { fitText } from "../accounts/accounts.ts";
import type { MessageWords } from "../../lib/words/messages/index.ts";

// The notice texts, as site.html#texts words them, behind the "Ruken:" that opens every text of ours. Each has one link at most, always
// to the site itself, and says how to stop them.

type Texts = MessageWords["texts"];
/** The most of a name that isn't the one `fitText` cuts. */
const NAME_MAX = 24;
const short = (name: string) => {
  const letters = Array.from(name);
  return letters.length <= NAME_MAX
    ? name
    : letters
        .slice(0, NAME_MAX - 3)
        .join("")
        .trimEnd() + "...";
};

export const playtestText = (w: Texts, host: string, { game, slug }: { game: string; slug: string }) =>
  fitText(name => w.playtest(name, `${host}/g/${slug}`), game);

export const extraText = (
  w: Texts,
  host: string,
  { maker, extra, game, slug }: { maker: string; extra: string; game: string; slug: string },
) => fitText(name => w.extra(short(maker), name, short(game), `${host}/g/${slug}`), extra, w.extra("", "", "", ""));

export const wishlistText = (w: Texts, host: string, { game, slug }: { game: string; slug: string }) =>
  fitText(name => w.wishlist(name, `${host}/g/${slug}`), game);

export const answerText = (w: Texts, host: string) => w.answer(`${host}/inbox`);
