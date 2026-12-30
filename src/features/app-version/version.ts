// Whether the computer app someone is in is behind the file Ruken gives out. The app can't update itself yet, so this only sends them to
// that file, and with no newer one for their computer there is nothing to say.
import type { RukenApp } from "../../lib/in-app.ts";
import { downloads } from "../pages/apps/downloads.ts";

/** The first computer app that still works with today's ruken.io. Raise it only when an older one would break, and only with a newer file out. */
export const OLDEST = "0.1.0";

const before = (one: string, other: string) => {
  const [a, b] = [one, other].map(version => version.split(".").map(Number));
  const at = a!.findIndex((number, index) => number !== b![index]);
  return at >= 0 && a![at]! < b![at]!;
};

export type Behind = "newer" | "too old";

export function behind(app: RukenApp | undefined, offered = downloads, oldest = OLDEST): Behind | undefined {
  if (app?.kind !== "computer" || app.system === "ios") return undefined;
  const file = offered[app.system];
  if (!file || !before(app.version, file.version)) return undefined;
  return before(app.version, oldest) ? "too old" : "newer";
}

/** Neither screen ever comes up over a game. One that can wait comes up on the feed alone. `path` is the address that shows, and `under`
 *  the page's own: a card such as Sign in can have an address of its own while a game is still there. */
export function showsOn(path: string, what: Behind | undefined, under = path): boolean {
  if (what === "newer") return /^\/feed(?:\/|$)/.test(path);
  return what === "too old" && !/^\/(?:play|try)\/|^\/make\/[^/]+\/play(?:\/|$)/.test(under);
}
