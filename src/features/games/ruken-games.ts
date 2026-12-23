import { pickMakerWords, type MakerWordsShape } from "../../lib/words/maker/index.ts";

// The eight games Ruken makes itself. Always free, and not part of what makers are paid from. The names are the owner's
// working names. Home shows a game that isn't out as coming soon, with the drawing named after its `id`.

type Kind = keyof MakerWordsShape["questions"]["kinds"];
/** `out` is the game's short name on Ruken, added once it is out. Nothing reads it yet. */
type RukenGame = { id: string; name: string; kinds: readonly Kind[]; out?: string };

export const rukenGames = [
  { id: "dust-bunny", name: "Dust Bunny", kinds: ["cute", "cozy"] },
  { id: "night-market", name: "Night Market", kinds: ["puzzle", "cute"] },
  { id: "who-lives-where", name: "Who Lives Where", kinds: ["puzzle", "story"] },
  { id: "rooftop-golf", name: "Rooftop Golf", kinds: ["sports", "short_levels"] },
  { id: "one-more-lap", name: "One More Lap", kinds: ["racing", "short_levels"] },
  { id: "still-water", name: "Still Water", kinds: ["cozy"] },
  { id: "lamplighter", name: "Lamplighter", kinds: ["scary", "hard"] },
  { id: "soup-of-the-day", name: "Soup of the Day", kinds: ["cards", "funny"] },
] as const satisfies readonly RukenGame[];

export type RukenGameId = (typeof rukenGames)[number]["id"];
export interface RukenGameTile {
  id: RukenGameId;
  name: string;
  /** The names of its kinds, in the reader's language. */
  kinds: string[];
}

/** The eight games as Home draws them. The server makes them, so Home never loads the makers' words. */
export function rukenGameTiles(wanted: string | readonly string[]): RukenGameTile[] {
  const names = pickMakerWords(wanted).questions.kinds;
  const games: readonly (RukenGame & { id: RukenGameId })[] = rukenGames;
  return games.map(({ id, name, kinds }) => ({ id, name, kinds: kinds.map((kind) => names[kind]) }));
}
