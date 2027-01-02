import { chicagoDayOf, type Clock } from "../../../lib/clock.ts";
import { realClock, type Clock as Timer } from "../../../lib/machines/budget.ts";
import type { ClipSource, ShownGame } from "../../feed/feed.ts";
import type { GameGlance } from "../../games/games.ts";

/** `from` is the first day the game is picked, in Ruken's own time zone. `slug` is the game's short name. */
export interface Pick {
  from: string;
  slug: string;
  /** How wide the picture in the clip is for its height, for a clip filmed with dark bars above and below it. */
  shape?: number;
}

/** The games Home has picked, newest last. A new pick is one more line. */
export const picks = [
  { from: "2026-12-22", slug: "floor-fifty", shape: 1280 / 648 },
] as const satisfies readonly Pick[];

/** How long Home waits for its game before it opens without one. */
export const HOME_WAIT_MS = 800;
/** How many picks before the last one are tried when its game can't be shown. */
const BACK = 5;

/** The picked game, as Home draws it. */
export interface HomePick {
  slug: string;
  name: string;
  line: string;
  /** Null for a maker with no page. */
  maker: string | null;
  /** Their page's address, for one anyone can open. */
  makerAt: string | null;
  clip: ClipSource;
  /** The shape the clip is shown in, when it isn't 16 by 9. */
  shape?: number;
  /** What the game plays with, in Studio's codes. */
  controls: string[];
  stills: GameGlance["pictures"];
  /** Whether the pick starts today. After that Home says "Our pick". */
  today: boolean;
}

export interface HomePickDeps {
  /** The feed's own read of games a visitor may see. */
  shown(slugs: readonly string[]): Promise<ShownGame[]>;
  glanceOf(slug: string): Promise<GameGlance | null>;
  clock: Clock;
  timer?: Timer;
  log?: (line: string) => void;
  /**
   * Takes what reads the game again, with no hurry, for the next visitor. The database may have been asleep, which is no fault. It
   * has to run in the background: this visitor's connection closes as soon as they have their page.
   */
  late?: (again: () => Promise<HomePick | null>) => void;
  picks?: readonly Pick[];
}

/** The newest pick whose day has come and whose game can be shown, or null. It answers in time and never throws. */
export async function homePick(deps: HomePickDeps): Promise<HomePick | null> {
  const { clock, timer = realClock, log = line => console.warn(line) } = deps;
  const today = chicagoDayOf(clock.epochMs());
  const due = (deps.picks ?? picks)
    .filter(({ from }) => from <= today)
    .slice(-1 - BACK)
    .reverse();

  async function read(): Promise<HomePick | null> {
    const games = await deps.shown(due.map(({ slug }) => slug));
    for (const { from, slug, shape } of due) {
      const game = games.find(one => one.slug === slug);
      if (!game?.wide) continue;
      const glance = await deps.glanceOf(slug);
      return {
        slug,
        name: game.name,
        line: game.oneLine,
        maker: game.maker?.name ?? null,
        makerAt: game.maker?.listed ? "@" + game.maker.handle : null,
        clip: game.wide,
        controls: glance?.controls ?? [],
        stills: glance?.pictures ?? [],
        today: from === today,
        ...(shape && { shape }),
      };
    }
    return null;
  }

  let waiting: unknown;
  const slow = new Promise<"slow">(resolve => {
    waiting = timer.setTimeout(() => resolve("slow"), HOME_WAIT_MS);
  });
  try {
    const answer = await Promise.race([read(), slow]);
    if (answer !== "slow") return answer;
    if (!deps.late) log(`home-games: no answer in ${HOME_WAIT_MS} ms, so Home opened without a game.`);
    deps.late?.(() =>
      read().catch(() => {
        log("home-games: the read failed after Home opened without a game.");
        return null;
      }),
    );
  } catch {
    log("home-games: the read failed, so Home opened without a game.");
  } finally {
    timer.clearTimeout(waiting);
  }
  return null;
}
