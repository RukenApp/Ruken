import { systemClock, type Clock } from "../../lib/clock.ts";
import { realClock } from "../../lib/machines/budget.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { peoplePlaying, pulseOn, setPulse } from "./repository.ts";

// How many people are playing a game now, where its maker shows it. It is worked out once for each five-minute mark on the clock, from
// beats that can't change any more, so whoever asks, wherever and however often, gets one answer until the next mark. That keeps it
// cheap, and it leaves nobody a fresher number to compare with, which could tell when one person came or went.

const MARK_MS = 5 * 60_000;
/** The people counted before a mark are those who played in this long. */
const COUNTED_MS = 3 * 60_000;
/** A beat sent just before a mark may still be on its way at the mark. The count stops this long before it, so such a beat changes no answer. */
const SETTLED_MS = 10_000;
/** A count that failed, or that hasn't come in after this long, is tried again by the next page. */
const TRY_AGAIN_MS = 5_000;
/** How long the answer to a maker's press waits for the count. */
const PRESS_MS = 1_000;
/** With fewer people than this nobody is told a number, as a small one could point at someone. */
export const PULSE_LEAST = 10;

interface Root {
  auth: { production: boolean };
}

/**
 * The UTC day this may be seen on ruken.io, as "2027-01-31". Null until the owner has seen the picture and the words and said yes. Until
 * then the maker's switch is a 404 there, nothing is counted and no number is given to any page.
 */
export const PULSE_SINCE: string | null = null;
/** A preview is always open, because nobody real is there. */
export const pulseOpen = (root: Root, since: string | null = PULSE_SINCE, clock: Clock = systemClock) =>
  !root.auth.production || (since !== null && since <= new Date(clock.epochMs()).toISOString().slice(0, 10));

/** The number that shows: whole tens, and whole hundreds from 1,000. */
export const pulseShows = (people: number) => people - (people % (people < 1000 ? 10 : 100));

/** A game as this page has just read it. `on` is its maker's switch, which is never kept here, so turning it off works at once. */
export interface PulseGame {
  id: string;
  on: boolean;
}

export function createPulse({
  count = peoplePlaying,
  clock = systemClock,
  since = PULSE_SINCE,
  log = (line: string) => {
    console.warn(line);
  },
}: { count?: typeof peoplePlaying; clock?: Clock; since?: string | null; log?: (line: string) => void } = {}) {
  interface Known {
    mark: number;
    triedAt: number;
    shown?: ReadonlyMap<string, number>;
  }
  /** What this server knows since the last mark: the number of each game that has enough people, whether or not its maker shows it. */
  let known: Known = { mark: -1, triedAt: -Infinity };

  function sinceMark(): Known {
    const now = clock.epochMs(),
      mark = now - (now % MARK_MS);
    // A request's own time stands still between its reads, so one can still be before a mark that another has passed. It takes the newer.
    if (mark > known.mark) known = { mark, triedAt: -Infinity };
    return known;
  }
  async function counted(of: Known) {
    const to = of.mark - SETTLED_MS;
    const found = await count({ from: new Date(to - COUNTED_MS), to: new Date(to) }, PULSE_LEAST);
    return (of.shown = new Map(found.map(({ gameId, people }) => [gameId, pulseShows(people)] as const)));
  }
  const failed = () => {
    log("play: the count of who plays now failed; no number shows.");
  };

  return {
    /**
     * Call it as a page begins, and what it answers when the page is ready. That gives the number for each of these games that shows one,
     * from what is known by then, and it never waits. The first page after a mark starts the count in the background, on a connection of
     * its own: it takes none of the page's, and it goes on when the page has answered. If the page is ready first it goes without numbers,
     * and the count is there for the next one. A game that is off or has too few people isn't in it.
     */
    playingNow(root: Root & Pick<AppRoot, "runInBackground">): (games: readonly PulseGame[]) => Map<string, number> {
      if (!pulseOpen(root, since, clock)) return () => new Map();
      const of = sinceMark(),
        now = clock.epochMs();
      if (!of.shown && now - of.triedAt >= TRY_AGAIN_MS) {
        of.triedAt = now;
        root.runInBackground(() => counted(of).then(() => {}, failed));
      }
      return games => {
        const numbers = new Map<string, number>();
        for (const { id, on } of games) {
          const people = on ? of.shown?.get(id) : undefined;
          if (people) numbers.set(id, people);
        }
        return numbers;
      };
    },

    /** What the maker's own card says: `few` when it is on and too few play for a number, and null when it couldn't be counted. This one waits. */
    async makersPulse(root: Root, { id, on }: PulseGame): Promise<"off" | "few" | number | null> {
      if (!on || !pulseOpen(root, since, clock)) return "off";
      const of = sinceMark();
      try {
        return (of.shown ?? (await counted(of))).get(id) ?? "few";
      } catch {
        failed();
        return null;
      }
    },

    /** The next one who asks has it counted anew. Only a journey needs it, as it can't wait for the next mark. */
    forget() {
      known = { mark: -1, triedAt: -Infinity };
    },
  };
}

/** One for the whole server, as what it keeps is the same for everyone. */
export const { playingNow, makersPulse, forget: forgetPulse } = createPulse();

/** What the maker's card says of a game, or nothing while this is shut, as there is no card then. */
export const pulseCard = async (root: Root, id: string) =>
  pulseOpen(root) ? makersPulse(root, { id, on: await pulseOn(id) }) : undefined;

/** A press is saved before the count, so a slow count never makes it look as if it wasn't: after a second it is answered without one. */
export async function pressedPulse(count: ReturnType<typeof makersPulse>, timers = realClock) {
  let timer: unknown;
  const late = new Promise<null>(done => {
    timer = timers.setTimeout(() => {
      done(null);
    }, PRESS_MS);
  });
  try {
    return await Promise.race([count, late]);
  } finally {
    timers.clearTimeout(timer);
  }
}

/** The maker's switch. The same press twice changes nothing. */
export const setPlayingNow = (gameId: string, on: boolean) => setPulse(gameId, on, new Date(systemClock.epochMs()));
