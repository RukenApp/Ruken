import { systemClock } from "../../../lib/clock.ts";
import { validHandle } from "../../accounts/accounts.ts";
import { closedMonths, gameShares, playsBehind, studioAt, studioNow, typedHandle, type Month } from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { atWork } from "../repository.ts";
import { lawful } from "./find.ts";
import { takesTwo } from "./holds.ts";
import { MORE_ACCOUNTS, MOST_ACCOUNTS, MOST_GAMES, type PlaysGame, type PlaysStudio, type PlaysView } from "./plays.browser.ts";
import type { Access } from "./shell.ts";

/** The plays behind a game's share, and before that the month, the studio and the game to pick. `asked` is what the page's address holds. */
export async function playsRoom(access: Access, asked: URLSearchParams): Promise<PlaysView> {
  const months = (await closedMonths()).filter(({ state, statements }) => state === "final" && statements).map(({ month }) => month).slice(0, 12), wanted = asked.get("month");
  const month = months.find(one => one === wanted) ?? months[0], at = typedHandle(asked.get("at") ?? "").slice(0, 80), none = { now: systemClock.epochMs(), law: lawful(access), months, at, games: [], studio: null, game: null, two: false };
  if (!month) return { ...none, month: null, missing: false };
  const one = asked.get("game") ?? "", [picked] = /^[\w-]{1,64}$/.test(one) ? await gameShares(month, { game: one, most: 1 }) : [];
  const studio = picked?.studio ?? (validHandle(at) ? await studioAt(at) : null);
  if (at && !studio) return { ...none, month, missing: true };
  // One studio's games are all there. It takes many to fill a page.
  const shares = picked ? [picked] : await gameShares(month, { studio: studio ?? undefined, most: studio ? MOST_ACCOUNTS : MOST_GAMES }), name = await namesOf([studio, ...shares.map(share => share.studio)]);
  const [its, movers] = [studio && await studioOf(studio, month), (await atWork())("money_move")];
  return {
    ...none, month, missing: false, games: shares.map(({ id, name: title, studio, cents }) => ({ id, name: title, studio: name(studio), cents })),
    studio: its && { ...its.studio, name: name(studio) }, two: takesTwo(movers, its ? its.ids : []), game: picked ? await gameOf(access, picked, month, Number(asked.get("show"))) : null,
  };
}

async function studioOf(id: string, month: Month): Promise<{ studio: Omit<PlaysStudio, "name">; ids: string[] } | null> {
  const found = await studioNow(id, month);
  return found && { studio: { id, owed: found.owed, people: found.sharers.map(({ percent, owed }) => ({ percent, owed })) }, ids: found.sharers.map(({ userId }) => userId) };
}

async function gameOf({ userId }: Access, { id, name, studio }: { id: string; name: string | null; studio: string }, month: Month, show: number): Promise<PlaysGame | null> {
  const plays = await playsBehind(studio, month, id, Math.min(MOST_ACCOUNTS, Math.max(MORE_ACCOUNTS, Math.trunc(show) || 0)));
  return plays && { id, name, cents: Number(plays.cents), weight: String(plays.weight), left: Number(plays.left), more: plays.more,
    accounts: plays.accounts && plays.accounts.map(({ userId: id, made, seconds, weight, held }) => ({ id, own: id === userId, made: made.toISOString(), seconds, weight: String(weight), held })) };
}
