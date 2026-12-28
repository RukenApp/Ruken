import { systemClock } from "../../lib/clock.ts";
import { editsAs, isTheirs, type Viewer } from "../accounts/accounts.browser.ts";

export interface PlayViewer {
  userId: string;
  /** The studios they are on the team of. Playing a game of theirs is playing your own. */
  teams?: Viewer["teams"];
  isStaff: boolean;
  isPlaytester?: boolean;
  isMember: boolean;
  ageBand: "under16" | "under18" | "adult";
  ageVerified: boolean;
}

export interface PlayGame {
  id: string;
  publicId: string;
  state: string;
  releasedAt: Date | null;
  waitingHosts?: string[];
  testPullId?: string | null;
  livePullId: string | null;
  connectHosts: string[];
  ageRating: "age_3" | "age_7" | "age_12" | "age_16" | "age_18" | null;
  freeToPlay: boolean;
  makerUserId: string;
}

export type PlayBasis = "own_game" | "staff" | "free_game" | "playtest" | "member";

// Only member plays count for pay. A member's own game, staff play and free play take precedence.
export function playBasis({ game, viewer }: {
  game: Pick<PlayGame, "freeToPlay" | "makerUserId">;
  viewer: Pick<PlayViewer, "userId" | "teams" | "isStaff" | "isMember" | "isPlaytester"> | null;
}): PlayBasis | null {
  if (!viewer) return null;
  if (isTheirs(viewer, game.makerUserId)) return "own_game";
  if (viewer.isStaff) return "staff";
  if (game.freeToPlay) return "free_game";
  if (viewer.isPlaytester) return "playtest";
  return viewer.isMember ? "member" : null;
}

export type PlayDecision =
  | { refused: "missing" | "not-out" | "sign-in" | "age-check" | "join" }
  | { basis: PlayBasis; userId: string; game: PlayGame; pullId: string };

export function mayPlay(game: PlayGame | null, viewer: PlayViewer | null, now = new Date(systemClock.epochMs())): PlayDecision {
  if (!game) return { refused: "missing" };
  const basis = playBasis({ game, viewer });
  // Nobody checked the newest files yet, so they are for who acts for the maker. Someone who only sees a studio's numbers plays what is out.
  const own = !!viewer && editsAs(viewer).includes(game.makerUserId);
  const live = game.state === "live" && game.ageRating ? game.livePullId : null;
  const pullId = own && game.testPullId !== undefined ? game.testPullId : live;
  if (!pullId) return { refused: "missing" };
  if (game.releasedAt && game.releasedAt > now && !own && basis !== "staff" && !viewer?.isPlaytester) return { refused: "not-out" };
  if (game.ageRating === "age_18" && viewer?.ageBand !== "adult") return { refused: "missing" };
  if (game.ageRating === "age_16" && viewer?.ageBand === "under16") return { refused: "missing" };
  if (!viewer) return { refused: "sign-in" };
  if (game.ageRating === "age_18" && !viewer.ageVerified) return { refused: "age-check" };
  if (!basis) return { refused: "join" };
  if (pullId !== game.livePullId) game = { ...game, connectHosts: game.waitingHosts ?? [] };
  return { basis, userId: viewer.userId, game, pullId };
}

/**
 * What the browser says it is: a phone (`Mobi` is in an iPhone's and most Androids' User-Agent), a tablet (an iPad, or an
 * Android with no `Mobile`), or a computer. An iPad that says it is a Mac is told apart by the page's script.
 */
export function deviceOf(userAgent: string | null): "phone" | "tablet" | "computer" {
  const says = userAgent ?? "";
  if (/iPad|Tablet/.test(says) || (/Android/.test(says) && !/Mobile/.test(says))) return "tablet";
  if (/Mobi/.test(says)) return "phone";
  return "computer";
}
