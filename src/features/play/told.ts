// What a game is told once it says that it is ready.
import type { GameCommand } from "./bridge.ts";

/**
 * The kit always says whether its game takes sound, and keeps what the game reports until it is answered. A ready without `sound` comes
 * from a game made without the kit: it takes sound, and hears of it once it isn't as the game began. Only the kit is told what this person
 * owns, once that was read.
 */
export function toldWhenReady({
  isKit,
  muted,
  owned,
  isPaused,
}: {
  isKit: boolean;
  muted: boolean;
  owned: string[] | null;
  isPaused: boolean;
}): GameCommand[] {
  return [
    ...(muted || isKit ? [{ type: "ruken:mute", muted } as const] : []),
    ...(owned && isKit ? [{ type: "ruken:owned", codes: owned } as const] : []),
    ...(isPaused ? [{ type: "ruken:pause" } as const] : []),
  ];
}

/** Where the picture that was pressed lies, as the game's screen starts there and grows. Nothing for one that takes no room. */
export function grownFrom(
  { left, top, width, height }: { left: number; top: number; width: number; height: number },
  screen: { width: number; height: number },
): string | undefined {
  return width && height
    ? `translate(${left}px, ${top}px) scale(${width / screen.width}, ${height / screen.height})`
    : undefined;
}
