import type { FrameContext } from "../shell/connection.ts";

/** Replay and retry can both fire playing again for the same game. */
export function feedEvents(capture: FrameContext["capture"]) {
  const viewed = new Set<string>();
  return {
    playing(id: string) {
      if (viewed.has(id)) return;
      viewed.add(id);
      // Never which one: what somebody watched is not for another company to hold.
      capture("clip viewed", "clip");
    },
    sent(count: number) {
      capture("sent", String(count));
    },
    followed() {
      capture("followed", "maker");
    },
    play(id: string) {
      capture("Play tapped", id);
      // For clip-count.ts, which isn't loaded where nothing is counted.
      globalThis.dispatchEvent(new Event("ruken:play"));
    },
  };
}
