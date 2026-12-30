import { CALENDAR_ZONE, systemClock, type Clock } from "../../lib/clock.ts";
import { percentOfTens, tens } from "../../lib/tens.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "./fields.ts";
import { forOwner, ownGameOr404 } from "./own-game.ts";
import type { Hand } from "./ports.ts";
import { deeperNumbers, gamesLike } from "./deeper.ts";
import { gameCounts, gamesRepository, playerNumbers } from "./repository.ts";

const words = inAsked(pickMakerWords);
const w = inAsked(language => pickMakerWords(language).numbers);
export type NumbersPeriod = "7d" | "28d" | "12m" | "all";

function figures(row: Awaited<ReturnType<typeof playerNumbers>>) {
  const count = (n: number) => tens(n) ?? w.few;
  function retention(days: number) {
    const group = row.retention.find(r => r.days === days);
    return (group && percentOfTens(group.returned, group.eligible)) ?? w.few;
  }
  // Whole minutes and rounded counts only, so one more play between two looks says nothing of who it was.
  return {
    peoplePlayed: count(row.played),
    newPlayers: count(row.newcomers),
    cameBack: count(row.played - row.newcomers),
    timePerPlayerMs: row.played < 10 ? w.few : 60_000 * Math.round(row.ms / row.played / 60_000),
    newWishlists: count(row.wishlists),
    daily: row.daily.map(({ day, people }) => ({ day, people: count(people) })),
    retention: { nextDay: retention(1), afterWeek: retention(7), afterMonth: retention(30) },
  };
}

/** The days a period is about, and when the same time before them starts. All time has nothing before it. */
export function daysOf(
  period: NumbersPeriod,
  releasedAt: Date | null,
  clock: Clock = systemClock,
): { start: Date; end: Date; before: Date | null } {
  const now = clock.now().toZonedDateTimeISO(CALENDAR_ZONE),
    end = new Date(now.epochMilliseconds);
  if (period === "all") return { start: releasedAt ?? new Date(0), end, before: null };
  const span = period === "12m" ? { months: 12 } : { hours: (period === "7d" ? 7 : 28) * 24 },
    start = now.subtract(span);
  return { start: new Date(start.epochMilliseconds), end, before: new Date(start.subtract(span).epochMilliseconds) };
}

/** `deeper` is whether what brought players, and how each clip did, is kept here (`deeperOpen`). */
export async function numbers(
  slug: string,
  userId: string,
  period: NumbersPeriod,
  { clock = systemClock, deeper = false }: { clock?: Clock; deeper?: boolean } = {},
) {
  const game = await ownGameOr404(gamesRepository(), slug, userId);
  const { start, end, before } = daysOf(period, game.releasedAt, clock);
  const current = await playerNumbers(game.id, start, end, true);
  const settings = { period, showsPlayerCount: game.showsPlayerCount };
  if (!current.ever) return { ...settings, state: "empty" as const, message: w.empty };
  const previous = before && figures(await playerNumbers(game.id, before, start, false));
  const alike = await gamesLike(game.id, clock),
    more = deeper ? await deeperNumbers(game.id, { start, end, all: period === "all" }) : null;
  const visible = figures(current);
  function change(key: "peoplePlayed" | "newPlayers" | "cameBack" | "timePerPlayerMs" | "newWishlists") {
    const before = previous?.[key],
      after = visible[key];
    if (typeof before !== "number" || typeof after !== "number") return null;
    return key === "timePerPlayerMs" ? after - before : Math.round((100 * (after - before)) / before);
  }
  return {
    ...settings,
    ...visible,
    state: "ready" as const,
    change: {
      peoplePlayed: change("peoplePlayed"),
      newPlayers: change("newPlayers"),
      cameBack: change("cameBack"),
      timePerPlayerMs: change("timePerPlayerMs"),
      newWishlists: change("newWishlists"),
    },
    alike,
    ...(more && { deeper: more }),
  };
}

/** This week of each game in one line, by its id. Null for a group under 10 people, as in Numbers, and the rest to the nearest 10. */
export type Week = { played: number | null; wished: number | null };
export async function weekOf(ids: string[], clock: Clock = systemClock): Promise<Map<string, Week>> {
  const counts = await gameCounts(ids, daysOf("7d", null, clock).start);
  return new Map([...counts].map(([id, { played, wished }]) => [id, { played: tens(played), wished: tens(wished) }]));
}

/** Players see it at once, so in a studio only an Owner turns it on or off. */
export function setShowsPlayerCount(
  { slug, makerUserId, hand }: { slug: string; makerUserId: string; hand?: Hand },
  showsPlayerCount: boolean,
) {
  if (typeof showsPlayerCount !== "boolean") throw new GameError(words.questions.invalid);
  return gamesRepository(undefined, undefined, hand).locked(slug, makerUserId, async store => {
    const game = await ownGameOr404(store, slug, makerUserId);
    forOwner(game);
    await store.save(game.id, { showsPlayerCount });
  });
}
