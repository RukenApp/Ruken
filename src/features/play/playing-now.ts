import { systemClock, type Clock } from "../../lib/clock.ts";
import { peoplePlaying, setPulse } from "./repository.ts";

// How many people are playing a game now, where its maker shows it. It is worked out once for each five-minute mark on the clock, from
// beats that can't change any more, so whoever asks, wherever and however often, gets one answer until the next mark. That keeps it
// cheap, and it leaves nobody a fresher number to compare with, which could tell when one person came or went.

const MARK_MS = 5 * 60_000;
/** The people counted before a mark are those who played in this long. */
const COUNTED_MS = 3 * 60_000;
/** A beat sent just before a mark may still be on its way at the mark. The count stops this long before it, so such a beat changes no answer. */
const SETTLED_MS = 10_000;
/** With fewer people than this nobody is told a number, as a small one could point at someone. */
export const PULSE_LEAST = 10;

/** The number that shows: whole tens, and whole hundreds from 1,000. */
export const pulseShows = (people: number) => people - people % (people < 1000 ? 10 : 100);

export function createPulse({ count = peoplePlaying, clock = systemClock, log = (line: string) => { console.warn(line); } }:
  { count?: typeof peoplePlaying; clock?: Clock; log?: (line: string) => void } = {}) {
  /** What is known since the last mark, for each game that was asked for: its number, or null when none shows. */
  let kept = { mark: 0, shown: new Map<string, number | null>() };

  async function counted(gameIds: string[], mark: number) {
    const to = mark - SETTLED_MS;
    const found = await count(gameIds, { from: new Date(to - COUNTED_MS), to: new Date(to) }, PULSE_LEAST);
    return new Map(found.map(({ gameId, people }) => [gameId, people === null ? null : pulseShows(people)]));
  }
  const lastMark = () => { const now = clock.epochMs(); return now - now % MARK_MS; };

  return {
    /**
     * The number for each of these games that shows one. A game that is off isn't in it, and neither is one with too few people, so nobody
     * can tell the two apart. One question to the database for all the games this server hasn't been asked for since the mark, and none
     * when it knows them all. Only answers are kept and never the question, as one request can't wait for another's connection. A page
     * is fine without the number, so a count that fails shows none, and the next page asks again.
     */
    async playingNow(gameIds: readonly string[]): Promise<Map<string, number>> {
      const mark = lastMark();
      if (kept.mark !== mark) kept = { mark, shown: new Map() };
      const { shown } = kept, asked = [...new Set(gameIds)].filter(id => !shown.has(id));
      if (asked.length > 0) {
        try {
          const found = await counted(asked, mark);
          for (const id of asked) shown.set(id, found.get(id) ?? null);
        } catch { log("play: the count of who plays now failed; no number shows."); }
      }
      const numbers = new Map<string, number>();
      for (const id of gameIds) {
        const people = shown.get(id);
        if (people) numbers.set(id, people);
      }
      return numbers;
    },

    /** What the maker's own card says: `few` when it is on and too few play for a number. It is read each time, so it knows of a press at once. */
    async makersPulse(gameId: string): Promise<"off" | "few" | number> {
      const found = await counted([gameId], lastMark());
      return found.has(gameId) ? found.get(gameId) ?? "few" : "off";
    },

    /** The maker's switch. The same press twice changes nothing. Another server may take until the next mark to follow. */
    async setPlayingNow(gameId: string, on: boolean): Promise<void> {
      await setPulse(gameId, on, new Date(clock.epochMs()));
      kept.shown.delete(gameId);
    },
  };
}

/** One for the whole server, as what it keeps is the same for everyone. */
export const { playingNow, makersPulse, setPlayingNow } = createPulse();
