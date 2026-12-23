import type { Room } from "./jobs.ts";

/** The words that make a question one about a room. The first list with a match that this person can't open decides. */
const ABOUT: readonly [Room, RegExp][] = [
  ["child_safety", /\bchild(?:ren)?(?:'s)? safety\b|\blocked (?:pictures?|photos?|banners?)\b|\bncmec\b/],
  ["owner", /\b(?:spen[dt]|spending|costs?|bills?|billing|owner room|away mode)\b/],
  ["reports", /\breport(?:s|ed|ing)?\b/],
  ["held", /\bheld\b|\bhidden posts?\b|\b(?:pictures?|photos?|banners?|links?) (?:are |is )?(?:waiting|wait|held)\b/],
  ["safety", /\bstrikes?\b|\bsuspen(?:d|ded|sion|sions)\b|\bbann?(?:ed|s)?\b|\bgone for good\b/],
  ["games", /\bto check\b|\bgames? (?:are |is )?(?:waiting|wait|to check|sent in|sent back)\b|\bsent back\b/],
  ["people", /\bon staff\b|\bour (?:staff|team)\b|\bstaff (?:members?|sign-ins?)\b|\bfirst week\b/],
  ["set_up", /\bswitch(?:es)?\b|\bset up room\b/],
  ["ai", /\bour ai\b|\bai(?:'s)? (?:limit|calls?|checks?)\b/],
  ["find", /\baccounts?\b|\blook up\b|\bphone numbers?\b|\bemails?\b|\brefund(?:s|ed)?\b/],
];

/**
 * The room a question is about that this person may not open, or null when there is none. It is asked before the AI is, so
 * nothing about that room leaves Ruken. The words can miss, so what the AI is told is kept to this person's rooms as well.
 */
export function shutRoom(question: string, open: readonly Room[]): Room | null {
  const said = question.toLowerCase().replaceAll("’", "'");
  return ABOUT.find(([room, words]) => !open.includes(room) && words.test(said))?.[0] ?? null;
}
