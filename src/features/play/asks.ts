// When a game may open the buy card (spec slice 9, section 5). Its code is a stranger's: it can only ask, and an ask that opens
// nothing says nothing back.

/** Once a card has gone, or an ask was refused or dropped, a game waits this long before it can open one. */
export const QUIET_MS = 10_000;
/** An ask that took longer than this to look up is dropped. By then the person is in the middle of something else. */
export const STALE_MS = 3000;

/** Someone who closed this many cards of a game has answered it: it opens none for the rest of that play. */
export const CLOSED_MAX = 2;

export function createAsks(clock = () => performance.now()) {
  let looking = false,
    quietUntil = 0,
    closed = 0;
  const quiet = () => {
    quietUntil = clock() + QUIET_MS;
  };
  const may = () => closed < CLOSED_MAX && clock() >= quietUntil;
  return {
    /** A card has gone, whoever opened it. */
    quiet,
    /** A card that the game opened was closed, and what it sold wasn't bought. */
    closed() {
      closed++;
    },
    /** Whether to open the card. `free` is what the page knows by itself, and `allowed` asks Ruken, one ask at a time. */
    async take(free: () => boolean, allowed: () => Promise<boolean>) {
      const asked = clock();
      if (looking || !may() || !free()) return false;
      looking = true;
      const yes = await allowed().catch(() => false);
      looking = false;
      if (!yes || clock() - asked > STALE_MS) quiet();
      return may() && free();
    },
  };
}
