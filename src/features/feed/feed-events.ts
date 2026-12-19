import type { FrameContext } from "../shell/connection.ts";

/** Replay and retry can both fire playing again for the same game. */
export function feedEvents(capture: FrameContext["capture"]) {
  const viewed = new Set<string>();
  return {
    playing(id: string) {
      if (viewed.has(id)) return;
      viewed.add(id);
      capture("clip viewed", id);
    },
    sent(count: number) {
      capture("sent", String(count));
    },
    followed() {
      capture("followed", "maker");
    },
    play(id: string) {
      capture("Play tapped", id);
    },
  };
}
