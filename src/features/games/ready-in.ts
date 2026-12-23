import type { GamePageWords } from "../../lib/words/gamepage/index.ts";

// Chromium never reports more than 10 Mbit/s. It also answers 10, less up to a tenth, when it has measured nothing.
const UNMEASURED_MBPS = 9;

/** This connection's speed in kbit/s: what clips measured, else what the browser reports, else null. */
export function knownKbps(measuredKbps: number | null, reportedMbps: number | undefined): number | null {
  return measuredKbps ?? (reportedMbps && reportedMbps < UNMEASURED_MBPS ? reportedMbps * 1000 : null);
}

type Unit = "second" | "minute" | "hour" | "megabyte";

function roughly(seconds: number): [number, Unit] {
  if (seconds < 10) return [Math.max(1, Math.round(seconds)), "second"];
  if (seconds < 90) return [Math.round(seconds / 5) * 5, "second"];
  if (seconds < 5400) return [Math.round(seconds / 60), "minute"];
  return [Math.round(seconds / 3600), "hour"];
}

/**
 * How long a game's files take on a connection of known speed, else how big they are. Null with no files.
 * `room` is as long as a time gets, so the page can keep its place before the speed is known.
 */
export function readyIn(bytes: number, kbps: number | null, locale: string, words: Pick<GamePageWords, "about" | "under">) {
  if (bytes <= 0) return null;
  const amount = (value: number, unit: Unit, unitDisplay: "short" | "long") =>
    new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay, maximumFractionDigits: 0 }).format(value);
  const say = (unitDisplay: "short" | "long") => {
    if (kbps) return words.about(amount(...roughly(bytes * 8 / 1000 / kbps), unitDisplay));
    const megabytes = bytes / 1_000_000;
    return megabytes < 1 ? words.under(amount(1, "megabyte", unitDisplay)) : amount(megabytes, "megabyte", unitDisplay);
  };
  return { timed: !!kbps, shown: say("short"), spoken: say("long"), room: words.about(amount(90, "minute", "short")) };
}
