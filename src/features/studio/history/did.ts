// What a studio's team did, as its Owners and the people who can edit read it: what they did on Ruken as the studio and what they changed in
// its games, in one list by when it was.
import { historyOf } from "../../games/games.ts";
import { actsOf } from "../../studios/studios.ts";
import type { HistoryRow } from "../../games/games.browser.ts";
import type { Act } from "../../studios/studios.browser.ts";

export const DID_PAGE = 40;
export type DidRow = { at: Date } & ({ act: Act; change: null } | { act: null; change: HistoryRow });
export interface DidList {
  rows: DidRow[];
  /** Where the next ones start, or null at the end. */
  more: string | null;
}

/** How far a reader is in each of the two: after which one, from the start (`undefined`), or past its last (null). */
type Place = { act?: number | null; change?: number | null };
const written = (place: number | null | undefined) => (place === null ? "end" : (place ?? "start"));
const read = (said: string) => (said === "end" ? null : said === "start" ? undefined : Number(said));
/** Reads where a page goes on. False when it isn't one of ours. */
export function readDid(said: string | null): Place | false {
  if (said === null) return {};
  const found = /^(start|end|[1-9]\d{0,8})\.(start|end|[1-9]\d{0,8})$/.exec(said);
  return !!found && { act: read(found[1]!), change: read(found[2]!) };
}

export async function didBy(studioId: string, personId: string, from: Place = {}, most = DID_PAGE): Promise<DidList> {
  const [acts, changes] = await Promise.all([
    from.act === null ? null : actsOf(studioId, personId, most, from.act),
    // Nobody undoes a change from here, so it is read as by someone who can't.
    from.change === null ? null : historyOf(studioId, { personId, edits: true }, { before: from.change }),
  ]);
  const all = [
    ...(changes?.rows ?? []).map(change => ({ at: change.at, act: null, change })),
    ...(acts?.acts ?? []).map(act => ({ at: act.at, act, change: null })),
  ].sort((a, b) => +b.at - +a.at);
  const rows = all.slice(0, most),
    left = all.slice(most);
  // Each goes on after the last of it that is shown here, and has ended when nothing of it is left.
  const act = rows.findLast(row => row.act)?.act?.id ?? from.act,
    change = rows.findLast(row => row.change)?.change?.id ?? from.change;
  const next = {
    act: acts?.more || left.some(row => row.act) ? act : null,
    change: (changes?.more ?? null) !== null || left.some(row => row.change) ? change : null,
  };
  return {
    rows,
    more: next.act === null && next.change === null ? null : `${written(next.act)}.${written(next.change)}`,
  };
}
