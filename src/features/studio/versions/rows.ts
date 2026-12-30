import { systemClock } from "../../../lib/clock.ts";
import { makerWords } from "../../checks/checks.ts";
import { megabytes } from "../../gamefiles/gamefiles.browser.ts";
import { nextLabel, type Version } from "../../games/games.ts";
import type { VersionRow } from "./called.ts";

export function versionRows(game: string, versions: readonly Version[], clock = systemClock): VersionRow[] {
  return versions.map(({ number, label, name, state, ready, bytes, at, fixes }) => ({
    number,
    label,
    name,
    state,
    ready,
    size: megabytes(bytes),
    days: Math.max(0, Math.floor((clock.epochMs() - +at) / 86_400_000)),
    why: fixes.map(({ part, reason, note }) => makerWords(part, reason, note, game)),
  }));
}

/** What New version says before anything is sent: the version players have, and what the new one is called. */
export const newVersion = (game: string, versions: readonly Version[]) => ({
  live: versionRows(game, versions).find(({ state }) => state === "live") ?? null,
  next: nextLabel(versions),
});
