// When a press on the buy card counts (spec slice 9, section 5). A game can put that card where someone is pressing or steering already, so
// nothing on it can be pressed until a second has passed in which no finger, key or gamepad did anything.

/** How long nothing may happen before a press counts. */
export const REST_MS = 1000;
/** A mouse that only moves counts as steering for this long after the card opens. A hand that rests on it may never lie still. */
export const MOVES_MS = 3000;
/** How long after a finger is lifted its own click can still come. */
export const CLICK_MS = 500;

/** What someone did while presses rested, as the browser's own event says it. */
export type Steer = { type: string; key?: string; buttons?: number };

/** `onchange` hears whether presses rest. */
export function createRest(onchange: (resting: boolean) => void, now = () => performance.now()) {
  let resting = false,
    openedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Each finger or button that went down while presses rested, so letting it go presses nothing either. */
  let early: { pointerId: number; lifted?: true }[] = [];
  const set = (next: boolean) => {
    resting = next;
    onchange(next);
  };
  function hold() {
    set(true);
    clearTimeout(timer);
    timer = setTimeout(() => set(false), REST_MS);
  }
  return {
    /** The card opens. */
    open() {
      openedAt = now();
      hold();
    },
    /** Presses rest from now on, as when a game that filled the screen gives way to the card. */
    hold,
    /** The card has gone. */
    end() {
      clearTimeout(timer);
      early = [];
      set(false);
    },
    /** What someone does in that second goes on as ever, and starts it again. A held key or direction repeats, and a gamepad's moves come as
     * arrow keys. Escape closes the card, so it doesn't count. */
    steer({ type, key, buttons }: Steer) {
      const onlyMoves = type.startsWith("pointer") && !buttons;
      if (key !== "Escape" && !(onlyMoves && now() - openedAt > MOVES_MS)) hold();
    },
    down(pointerId: number) {
      early = early.filter(finger => finger.pointerId !== pointerId);
      if (resting) early.push({ pointerId });
    },
    /** A finger on a switched-off button makes no click, and neither does one that slid off. So what it waited for ends by itself, or the
     * next press with no finger would be taken for that one. */
    up(pointerId: number) {
      const finger = early.find(one => one.pointerId === pointerId);
      if (!finger) return;
      finger.lifted = true;
      setTimeout(() => {
        early = early.filter(one => one !== finger);
      }, CLICK_MS);
    },
    /** Whether a click counts. A key's click and a gamepad's come with no pointer, and `detail` 0. */
    counts(detail: number) {
      if (!resting && !(early.length && detail)) return true;
      // A finger that was lifted has pressed. A screen reader's click can come with a `detail` and no finger before it.
      early = early.filter(finger => !finger.lifted);
      if (resting) hold();
      return false;
    },
  };
}
