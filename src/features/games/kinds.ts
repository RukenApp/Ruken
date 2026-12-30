import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, picks } from "./fields.ts";
import kinds from "./library/kinds.json" with { type: "json" };

const words = inAsked(pickMakerWords);

export { kinds };
export function kindsFrom(value: unknown) {
  const chips = picks(value, [...kinds.genres, ...kinds.moods]);
  if (!chips.length) throw new GameError(words.questions.noChips);
  if (chips.length > 3) throw new GameError(words.questions.chips);
  return {
    genres: chips.filter(code => kinds.genres.includes(code)),
    moods: chips.filter(code => kinds.moods.includes(code)),
  };
}
