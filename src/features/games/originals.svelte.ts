// The parts of a page that our AI translated and whose original this person asked to see. It comes only with a page for somebody
// who reads another language than English.
import { SvelteSet } from "svelte/reactivity";
import type { GamePage, GameScreen, TranslatedPart } from "./page.ts";

const originals = new SvelteSet<string>();
/** An update goes by its time, since a newer one takes its place. */
const nameOf = ({ slug, updates }: GamePage, part: TranslatedPart) =>
  slug + " " + (typeof part === "number" ? updates[part]?.date.getTime() : part);

export const showsOriginal = (game: GamePage, part: TranslatedPart) => originals.has(nameOf(game, part));
export function swap(game: GamePage, part: TranslatedPart) {
  if (!originals.delete(nameOf(game, part))) originals.add(nameOf(game, part));
}

/** What a part says in English, and that it does. What was never translated stays as it is. */
const original = <T extends { was?: object }>(one: T): T => (one.was ? { ...one, ...one.was, in: "en" } : one);

/** The page with the original in each part where they asked for it. */
export function asAsked(game: GameScreen): GameScreen {
  if (game.state !== "ready") return game;
  return {
    ...game,
    ...(game.aboutWas && showsOriginal(game, "about") && { about: game.aboutWas, aboutIn: "en" }),
    updates: game.updates.map((post, at) => (showsOriginal(game, at) ? original(post) : post)),
    achievements: showsOriginal(game, "achievements") ? game.achievements.map(original) : game.achievements,
  };
}
