// A username can change while the page it named is one Back away, and nobody keeps the old address. So the browser's own history
// remembers that a page was theirs, and Back to one that is gone leads to where they are now. Kit's shallow `goto` would keep it too,
// but it takes the page's move away on the way back (page-moves.ts).
const MINE = "ruken:mine";
type Entries = Pick<History, "state" | "replaceState">;

/** Says in the history entry that stands now that its page is their own. */
export function markMine(entries: Entries = history) {
  if (!entries.state?.[MINE]) entries.replaceState({ ...entries.state, [MINE]: true }, "");
}

export const wasMine = (entries: Entries = history): boolean => entries.state?.[MINE] === true;
