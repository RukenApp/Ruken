// The words a block speaks: the language the root layout picked for this person, held in Svelte context. Not a
// module-level value, because a Worker shares modules between requests from people with different languages.
import { getContext, hasContext, setContext } from "svelte";
import { words as en } from "../words/en.ts";
import type { WordsShape } from "../words/shape.ts";

export const WORDS = Symbol("words");

/** Called once by the root layout with pickWords()'s answer; every block below it speaks that language. */
export function setWords(words: WordsShape): WordsShape {
  return setContext(WORDS, words);
}

/** The picked language's words, or English where nothing set them (the catalogue, a block on its own). */
export function getWords(): WordsShape {
  return hasContext(WORDS) ? getContext<WordsShape>(WORDS) : en;
}
