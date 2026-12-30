// The game Home picks today, for the journeys only. Home picks by a game's short name and the preview's seed has no game
// by that name, so the journeys get one (seed-home-game.ts).
import { picks } from "../../src/features/pages/home/picks.ts";
import { chicagoDayOf, systemClock } from "../../src/lib/clock.ts";

const today = chicagoDayOf(systemClock.epochMs());
export const HOME_GAME = {
  id: "journey-game-home",
  publicId: "testhomeg5",
  pullId: "journey-pull-home",
  slug: picks.filter(({ from }) => from <= today).at(-1)!.slug,
  name: "Test Home Game",
  oneLine: "Bounce from floor to floor.",
  maker: "Test Home Maker",
} as const;
