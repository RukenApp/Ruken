import { waitOrLeave } from "../../lib/machines/budget.ts";

/** How soon the page is read again when Ruken couldn't be reached, or when the server says it isn't time yet. */
const AGAIN_MS = 15_000;
const LEAST_MS = 1_000;

interface Wait {
  /** When the game comes out, or stops being new. */
  deadline: Date;
  /** What the server's clock said as this page was read. A device's own clock can be hours wrong, so only how far it has moved since is used. */
  server: Date;
  /** What the device's clock said then. */
  read?: number;
  /** Says the time now, at once and every minute. */
  tell: (now: Date) => void;
  /** Called once Ruken answers after the deadline. */
  out?: () => void;
  /** Whether Ruken can be reached. Reading a page again with no connection would put an error in its place. */
  reach?: (leaving: AbortSignal) => Promise<boolean>;
}

const reachable = (leaving: AbortSignal) =>
  fetch("/site.webmanifest", { method: "HEAD", cache: "no-store", signal: waitOrLeave(leaving) }).then(
    ({ ok }) => ok,
    () => false,
  );

/** Counts to a game's day, minute by minute. Returns what stops it. */
export function untilOut({ deadline, server, read = Date.now(), tell, out, reach = reachable }: Wait): () => void {
  const life = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined,
    stopped = false,
    asking = false,
    over = false;
  async function finish() {
    if (asking || stopped) return;
    asking = true;
    const there = await reach(life.signal);
    asking = false;
    if (stopped) return;
    if (there) out?.();
    // Asked again either way: when the server doesn't think it is time yet, nothing on the page changes.
    timer = setTimeout(() => void finish(), AGAIN_MS);
  }
  function update() {
    clearTimeout(timer);
    const now = new Date(server.getTime() + Math.max(0, Date.now() - read)),
      left = deadline.getTime() - now.getTime();
    tell(now);
    if (left > 0) timer = setTimeout(update, Math.max(LEAST_MS, left % 60_000 || 60_000));
    else {
      over = true;
      if (out) void finish();
    }
  }
  // A phone that slept, or was offline when it came out, catches up as soon as it is back.
  const back = () => {
    if (document.visibilityState === "hidden") return;
    if (!over) update();
    else if (out) {
      clearTimeout(timer);
      void finish();
    }
  };
  update();
  window.addEventListener("online", back);
  document.addEventListener("visibilitychange", back);
  return () => {
    stopped = true;
    life.abort();
    clearTimeout(timer);
    window.removeEventListener("online", back);
    document.removeEventListener("visibilitychange", back);
  };
}
