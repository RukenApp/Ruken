/** Only what is used of the browser's own, which some browsers don't have. */
interface Lock {
  request(type: "screen"): Promise<{ release(): Promise<void> }>;
}

/**
 * Keeps the screen on, and answers how to stop. A gamepad doesn't count as touching the screen, so a phone would go dark in the
 * middle of a game. The browser lets go by itself when the tab is left, so this asks again when the person is back.
 */
export function stayAwake(lock: Lock | undefined, page: Pick<Document, "hidden"> & EventTarget) {
  let held: Awaited<ReturnType<Lock["request"]>> | undefined,
    over = false;
  const letGo = () => void held?.release().catch(() => {});
  const ask = async () => {
    if (page.hidden) return;
    try {
      const next = await lock?.request("screen");
      letGo();
      held = next;
      if (over) letGo();
    } catch {
      // The phone may say no, with a low battery for one. The game goes on.
    }
  };
  page.addEventListener("visibilitychange", ask);
  void ask();
  return () => {
    over = true;
    page.removeEventListener("visibilitychange", ask);
    letGo();
  };
}
