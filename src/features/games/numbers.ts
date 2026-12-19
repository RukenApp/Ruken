import { CALENDAR_ZONE, systemClock, type Clock } from "../../lib/clock.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "./fields.ts";
import { ownGameOr404 } from "./own-game.ts";
import { gamesRepository, playerNumbers } from "./repository.ts";

const words = pickMakerWords("en");
const w = words.numbers;
export type NumbersPeriod = "7d" | "28d" | "12m" | "all";

function figures(row: Awaited<ReturnType<typeof playerNumbers>>) {
  const count = (n: number) => n < 10 ? w.few : n;
  function retention(days: number) {
    const group = row.retention.find(r => r.days === days);
    return !group || group.returned < 10 ? w.few : Math.round(100 * group.returned / group.eligible);
  }
  return {
    peoplePlayed: count(row.played), newPlayers: count(row.newcomers), cameBack: count(row.played - row.newcomers),
    timePerPlayerMs: row.played < 10 ? w.few : Math.round(row.ms / row.played),
    newWishlists: count(row.wishlists), daily: row.daily.map(({ day, people }) => ({ day, people: count(people) })),
    retention: { nextDay: retention(1), afterWeek: retention(7), afterMonth: retention(30) },
  };
}

export async function numbers(slug: string, userId: string, period: NumbersPeriod, clock: Clock = systemClock) {
  const game = await ownGameOr404(gamesRepository(), slug, userId);
  const now = clock.now().toZonedDateTimeISO(CALENDAR_ZONE);
  const end = new Date(now.epochMilliseconds);
  const span = period === "12m" ? { months: 12 } : { hours: (period === "7d" ? 7 : 28) * 24 };
  const start = period === "all" ? game.releasedAt ?? new Date(0) : new Date(now.subtract(span).epochMilliseconds);
  const current = await playerNumbers(game.id, start, end, true);
  const settings = { period, showsPlayerCount: game.showsPlayerCount };
  if (!current.ever) return { ...settings, state: "empty" as const, message: w.empty };
  const previous = period === "all" ? null
    : figures(await playerNumbers(game.id, new Date(now.subtract(span).subtract(span).epochMilliseconds), start, false));
  const visible = figures(current);
  function change(key: "peoplePlayed" | "newPlayers" | "cameBack" | "timePerPlayerMs" | "newWishlists") {
    const before = previous?.[key], after = visible[key];
    if (typeof before !== "number" || typeof after !== "number") return null;
    return key === "timePerPlayerMs" ? after - before : Math.round(100 * (after - before) / before);
  }
  return { ...settings, ...visible, state: "ready" as const, change: {
    peoplePlayed: change("peoplePlayed"), newPlayers: change("newPlayers"), cameBack: change("cameBack"),
    timePerPlayerMs: change("timePerPlayerMs"), newWishlists: change("newWishlists"),
  } };
}

export function setShowsPlayerCount(slug: string, userId: string, showsPlayerCount: boolean) {
  if (typeof showsPlayerCount !== "boolean") throw new GameError(words.questions.invalid);
  return gamesRepository().locked(slug, userId, async store => {
    const game = await ownGameOr404(store, slug, userId);
    await store.save(game.id, { showsPlayerCount });
  });
}
