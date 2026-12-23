/** All a game can say. Its code is a stranger's, so anything else it sends is dropped. */
export type GameMessage =
  | { type: "ruken:ready"; sound?: boolean }
  | { type: "ruken:achievement" | "ruken:event" | "ruken:buy"; code: string }
  | { type: "ruken:stat"; code: string; value: number };

/** All a game is ever told: nothing about who is playing. */
export type GameCommand =
  | { type: "ruken:pause" | "ruken:resume" | "ruken:restart" }
  | { type: "ruken:mute"; muted: boolean }
  | { type: "ruken:owned"; codes: string[] }
  | { type: "ruken:buy-card"; open: boolean };

const CODE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CODE_MOST = 40;
const STAT_MOST = 1_000_000_000;
const MOST_A_SECOND = 20;

function parse(data: unknown): GameMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const { ruken, type, sound, code, value } = data as Record<string, unknown>;
  if (ruken !== 1) return null;
  if (type === "ruken:ready") {
    if (sound === undefined) return { type };
    return typeof sound === "boolean" ? { type, sound } : null;
  }
  if (typeof code !== "string" || code.length > CODE_MOST || !CODE.test(code)) return null;
  switch (type) {
    case "ruken:achievement":
    case "ruken:event":
    case "ruken:buy":
      return { type, code };
    case "ruken:stat":
      return typeof value === "number" && Number.isInteger(value) && Math.abs(value) <= STAT_MOST ? { type, code, value } : null;
    default:
      return null;
  }
}

/** Keep one for as long as the frame lives: it counts what the game sends. */
export function gameBridge(frameUrl: string, frame: Window) {
  const origin = new URL(frameUrl).origin;
  if (origin === "null") throw new Error("A game needs its own origin.");
  let recent: number[] = [];
  return {
    read(event: Pick<MessageEvent<unknown>, "origin" | "source" | "data" | "timeStamp">): GameMessage | null {
      if (event.origin !== origin || !frame || event.source !== frame) return null;
      const message = parse(event.data);
      if (!message) return null;
      recent = recent.filter(at => event.timeStamp - at < 1000);
      if (recent.length >= MOST_A_SECOND) return null;
      recent.push(event.timeStamp);
      return message;
    },
    send(command: GameCommand) {
      frame.postMessage({ ...command, ruken: 1 }, origin);
    },
  };
}
