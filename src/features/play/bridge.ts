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
// Of stats, and again of everything else: never more than 40 in all.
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

/** Keep one for as long as the frame lives: it counts what the game sends. Stats have a count of their own, so a game that
 * sends one on every frame still gets the rest through. */
export function gameBridge(frameUrl: string, frame: Window) {
  const origin = new URL(frameUrl).origin;
  if (origin === "null") throw new Error("A game needs its own origin.");
  const recent = { stats: [] as number[], rest: [] as number[] };
  return {
    read(event: Pick<MessageEvent<unknown>, "origin" | "source" | "data" | "timeStamp">): GameMessage | null {
      if (event.origin !== origin || !frame || event.source !== frame) return null;
      const message = parse(event.data);
      if (!message) return null;
      const kind = message.type === "ruken:stat" ? "stats" : "rest";
      recent[kind] = recent[kind].filter(at => event.timeStamp - at < 1000);
      if (recent[kind].length >= MOST_A_SECOND) return null;
      recent[kind].push(event.timeStamp);
      return message;
    },
    send(command: GameCommand) {
      frame.postMessage({ ...command, ruken: 1 }, origin);
    },
  };
}
