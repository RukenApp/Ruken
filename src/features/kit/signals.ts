import { tens } from "../../lib/tens.ts";
import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import {
  codeFrom,
  GameError,
  isCode,
  percentOf,
  playersOf,
  type MakerGame,
  type NumbersPeriod,
} from "../games/games.ts";
import { line } from "./making.ts";
import { SIGNALS_MAX } from "./limits.ts";
import type { Signals } from "./ports.ts";
import {
  achievementsFor,
  changingSignals,
  countEvents,
  eventTotals,
  keepBest,
  listedSignals,
  signalsFor,
  statTotals,
  type WhichSignal,
} from "./repository.ts";

const w = inAsked(pickSellingWords),
  numbers = inAsked(language => pickMakerWords(language).numbers);

/** Keeps stats and events for the person playing. One the maker never listed, or has stopped, leaves nothing. */
export async function keepSignals(gameId: string, userId: string, { stats, events }: Signals, clock: Clock) {
  const now = clock.epochMs(),
    happened: { signalId: string; times: number }[] = [];
  for (const signal of await listedSignals(gameId)) {
    const range = signal.kind === "stat" && stats.get(signal.code),
      times = signal.kind === "event" && events.get(signal.code);
    if (range) await keepBest(signal, userId, signal.lowerIsBetter ? range[0] : range[1], new Date(now));
    if (times) happened.push({ signalId: signal.id, times });
  }
  if (happened.length) await countEvents(userId, now, happened);
}

/** What a maker lets their game report. Nobody else sees it, so nobody at Ruken checks it. While reports aren't `open` (`reportsOpen`), none is added. */
export function makingSignals(owner: MakerGame, open: boolean) {
  return {
    list: () => signalsFor(owner.id),
    async add({ kind, code, name, lowerIsBetter = false, ...other }: Record<string, unknown>) {
      if (!open) throw new GameError(w.kit.closed, 409);
      if (
        (kind !== "stat" && kind !== "event") ||
        typeof lowerIsBetter !== "boolean" ||
        (kind === "event" && lowerIsBetter) ||
        Object.keys(other).length
      )
        throw new GameError(w.failed);
      const called = line(name ?? "", 40, w.wrong.name),
        own = code === undefined ? codeFrom(called) : code;
      if (!isCode(own)) throw new GameError(code === undefined ? w.wrong.noCode : w.wrong.code);
      return changingSignals(owner, async kept => {
        const was = await kept.signalBy({ kind, code: own });
        if (!was) {
          if ((await kept.signals()) >= SIGNALS_MAX) throw new GameError(w.kit.full);
          return kept.addSignal({ kind, code: own, name: called, lowerIsBetter });
        }
        // A stopped one starts again with the numbers it had, so the better value must still be the same way.
        if (!was.stopped || was.lowerIsBetter !== lowerIsBetter) throw new GameError(w.wrong.codeUsed, 409);
        return kept.saveSignal(was.id, { name: called, stopped: false });
      });
    },
    /** Nothing more is kept for it. Its numbers stay. */
    stop: (which: WhichSignal) =>
      changingSignals(owner, async kept => {
        const was = await kept.signalBy(which);
        if (!was) throw new GameError(w.missing, 404);
        return was.stopped ? was : kept.saveSignal(was.id, { stopped: true });
      }),
  };
}

const DAYS: Record<NumbersPeriod, number | null> = { "7d": 7, "28d": 28, "12m": 365, all: null };
/** A group's own number, or null for a group under 10. */
const known = (people: number, value: number | null) => (people < 10 ? null : value);

/**
 * What a game reported, for its own maker: totals only, and never a group under 10. Events are those of the period, today
 * included. A best and an achievement are kept for good, so those are of all time. An achievement has its name, and from
 * the 50th player on the game page's percent. One that fewer than 10 people earned has neither, and only says that.
 */
export async function reportedNumbers(owner: MakerGame, period: NumbersPeriod, clock: Clock = systemClock) {
  const now = clock.epochMs(),
    days = DAYS[period];
  const after =
    days === null ? null : new Date(Date.parse(chicagoDayOf(now)) - days * 86_400_000).toISOString().slice(0, 10);
  const [{ listed }, players, stats, events] = await Promise.all([
    achievementsFor(owner.id),
    playersOf(owner.id, new Date(now)),
    statTotals(owner.id),
    eventTotals(owner.id, after),
  ]);
  // Nobody new can earn a retired one.
  const open = listed.filter(award => !award.retired).sort((a, b) => b.earned - a.earned);
  // Until somebody earns one, none is the most earned or the rarest.
  const awards = !open[0]?.earned
    ? []
    : open.map(({ title, earned }) => {
        const percent = percentOf(earned, players.total);
        return earned < 10 || percent === "few" ? numbers.few : { name: title, percent };
      });
  return {
    most: awards[0] ?? null,
    rarest: awards.length > 1 ? awards.at(-1)! : null,
    stats: stats.map(({ people, middle, ...stat }) => ({
      ...stat,
      people: tens(people) ?? numbers.few,
      middle: known(people, middle),
    })),
    events: events.map(({ people, times, ...event }) => ({
      ...event,
      people: tens(people) ?? numbers.few,
      times: known(people, tens(times)),
    })),
  };
}
