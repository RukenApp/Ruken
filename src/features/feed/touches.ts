/** How long a first tap waits for a second one, and a finger stays down before it counts as held. */
const TWICE_MS = 250;
const HELD_MS = 500;
/** A finger that moves further than this is scrolling. */
const STILL_PX = 10;

export interface Touches {
  /** One tap or click. */
  once: () => void;
  /** Two taps in a row, with where the second one was. */
  twice: (at: { x: number; y: number }) => void;
  held: () => void;
  /** A finger tapped, and may tap again. */
  first: () => void;
  /** It did, or something else came first, so the one tap leads nowhere. */
  dropped: () => void;
}

/**
 * What a finger does on a clip: one tap, two taps, or a press that is held. A mouse and a key only ever do the first, at once, because
 * the buttons beside the clip do the rest for them.
 */
export function watchTouches(clips: HTMLElement, does: Touches) {
  let finger = false,
    wasHeld = false,
    from = { x: 0, y: 0 };
  let holding: ReturnType<typeof setTimeout> | undefined, waiting: ReturnType<typeof setTimeout> | undefined;
  const letGo = () => clearTimeout(holding);
  const drop = () => {
    if (!waiting) return;
    clearTimeout(waiting);
    waiting = undefined;
    does.dropped();
  };
  const onClip = (event: Event) => event.target instanceof HTMLVideoElement;
  const on = {
    pointerdown(event: PointerEvent) {
      letGo();
      finger = event.pointerType === "touch" && onClip(event);
      // A second finger is down in time, however long it stays. Anywhere else, the tap before it is over.
      if (finger) clearTimeout(waiting);
      else drop();
      wasHeld = false;
      if (!finger) return;
      from = { x: event.clientX, y: event.clientY };
      holding = setTimeout(() => {
        wasHeld = true;
        drop();
        does.held();
      }, HELD_MS);
    },
    pointermove(event: PointerEvent) {
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > STILL_PX) {
        letGo();
        // A finger that scrolls is no second tap. A mouse that passes by changes nothing.
        if (event.pointerType === "touch") drop();
      }
    },
    pointerup: letGo,
    // The browser has started to scroll.
    pointercancel() {
      letGo();
      drop();
    },
    // A phone's own menu for a video would cover the card that a held press opens.
    contextmenu(event: Event) {
      if (finger && onClip(event)) event.preventDefault();
    },
  };
  for (const [name, listener] of Object.entries(on)) clips.addEventListener(name, listener as EventListener);
  return {
    press(event?: MouseEvent) {
      if (wasHeld) return void (wasHeld = false);
      if (!finger || !event) return does.once();
      if (waiting) {
        drop();
        return does.twice({ x: event.clientX, y: event.clientY });
      }
      does.first();
      waiting = setTimeout(() => {
        waiting = undefined;
        does.once();
      }, TWICE_MS);
    },
    /** Something else was pressed, and it wins over a tap that still waits. */
    drop,
    stop() {
      letGo();
      drop();
      for (const [name, listener] of Object.entries(on)) clips.removeEventListener(name, listener as EventListener);
    },
  };
}
