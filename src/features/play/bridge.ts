export type GameCommand =
  | { type: "ruken:pause" | "ruken:resume" | "ruken:restart" }
  | { type: "ruken:mute"; muted: boolean };

export function gameBridge(frameUrl: string, frame: Window) {
  const origin = new URL(frameUrl).origin;
  if (origin === "null") throw new Error("A game needs its own origin.");
  return {
    ready(event: Pick<MessageEvent<unknown>, "origin" | "source" | "data">): boolean {
      if (event.origin !== origin || !frame || event.source !== frame) return false;
      const data = event.data;
      return typeof data === "object" && data !== null && "ruken" in data && data.ruken === 1 &&
        "type" in data && data.type === "ruken:ready";
    },
    send(command: GameCommand) {
      frame.postMessage({ ...command, ruken: 1 }, origin);
    },
  };
}
