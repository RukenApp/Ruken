import { captureException } from "@sentry/sveltekit";
import type { AppRoot } from "./root.ts";
import { systemClock } from "../clock.ts";

/** The same line is told of once in this time by each copy of the Worker, so an hour of trouble doesn't use up the month's reports. */
const QUIET_MS = 15 * 60_000;
const MOST_LINES = 200;
/** A word of 9 letters or more with a number in it. */
const ID = /\b(?=[\w-]*\d)[\w-]{9,}/g;
const told = new Map<string, number>();

/**
 * Says that something went wrong which nobody would see otherwise: the Worker keeps no logs, so a line on the console is
 * gone. Sentry emails the owner the first time. Its report has no ids in it, and lines that differ only in a number are one
 * report. `line` goes out of Ruken: never a name, an address or what someone wrote.
 */
export function alarm(line: string, clock: Pick<typeof systemClock, "epochMs"> = systemClock) {
  console.error(line);
  const now = clock.epochMs();
  if (now - (told.get(line) ?? -Infinity) < QUIET_MS) return;
  if (told.size >= MOST_LINES) told.clear();
  told.set(line, now);
  const said = line.replace(ID, "#");
  captureException(new Error(said), { fingerprint: [said.replace(/\d+/g, "#")] });
}

/** For what is always so on a copy of the app that isn't the live one, such as a private Worker that isn't there. */
export const watched =
  ({ auth }: { auth: Pick<AppRoot["auth"], "production"> }) =>
  (line: string) => {
    if (auth.production) alarm(line);
    else console.warn(line);
  };
