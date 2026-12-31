import { systemClock } from "../../lib/clock.ts";
import { offNow } from "../../lib/hidden.ts";
import { editsAs, isTheirs, type Viewer } from "../accounts/accounts.browser.ts";

export interface PlayViewer {
  userId: string;
  /** The studios they are on the team of. Playing a game of theirs is playing your own. */
  teams?: Viewer["teams"];
  isStaff: boolean;
  isPlaytester?: boolean;
  /** They came by the game's try link, so a playtester gets its newest files. */
  tries?: boolean;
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
  /** The new files were sent back, so nobody but the maker tries them. */
  testSentBack?: boolean;
  /** The age that waits with the new files. */
  heldAgeRating?: PlayGame["ageRating"];
  livePullId: string | null;
  connectHosts: string[];
  ageRating: "age_3" | "age_7" | "age_12" | "age_16" | "age_18" | null;
  freeToPlay: boolean;
  makerUserId: string;
}

export type PlayBasis = "own_game" | "staff" | "free_game" | "playtest" | "member";

// Only member plays count for pay. A member's own game, staff play and free play take precedence.
export function playBasis({
  game,
  viewer,
}: {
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

const AGES = ["age_3", "age_7", "age_12", "age_16", "age_18"] as const;
/** The older of two ages. */
export const stricter = (a: PlayGame["ageRating"], b: PlayGame["ageRating"]) =>
  a && b && AGES.indexOf(b) > AGES.indexOf(a) ? b : a;

export type PlayDecision =
  | { refused: "missing" | "not-out" | "sign-in" | "age-check" | "join" }
  | { basis: PlayBasis; userId: string; game: PlayGame; pullId: string };

/** Which files they get: the newest for the maker's own people, and for who tries it unless they were sent back. */
function filesFor({ testPullId, testSentBack }: PlayGame, live: string | null, own: boolean, tries: boolean) {
  if (own && testPullId !== undefined) return testPullId;
  return tries && live && testPullId && !testSentBack ? testPullId : live;
}

/** An 18+ game is there for grown-ups alone, so it is hidden from someone signed out too. */
const isTooYoung = ({ ageRating }: PlayGame, viewer: PlayViewer | null) =>
  (ageRating === "age_18" && viewer?.ageBand !== "adult") || (ageRating === "age_16" && viewer?.ageBand === "under16");

/** While 18+ games are held back, only who makes one opens it, and nobody's face is checked. */
const isHeld = ({ ageRating }: PlayGame) => ageRating === "age_18" && offNow("adults");
const needsFace = (game: PlayGame, viewer: PlayViewer) =>
  game.ageRating === "age_18" && !isHeld(game) && !viewer.ageVerified;

export function mayPlay(
  game: PlayGame | null,
  viewer: PlayViewer | null,
  now = new Date(systemClock.epochMs()),
): PlayDecision {
  if (!game) return { refused: "missing" };
  const reason = playBasis({ game, viewer });
  // Nobody checked the newest files yet, so they are for who acts for the maker, and who can edit is one. Someone who only sees a studio's numbers
  // plays the ones that passed, before the day it comes out too, as the feed's button says.
  const own = !!viewer && editsAs(viewer).includes(game.makerUserId),
    tries = reason !== "own_game" && !!viewer?.tries && !!viewer.isPlaytester;
  // A try is a playtest whoever makes it, staff and members too, so it never counts for pay.
  const basis = tries ? "playtest" : reason;
  const live = game.state === "live" && game.ageRating ? game.livePullId : null,
    pullId = filesFor(game, live, own, tries);
  if (!pullId) return { refused: "missing" };
  // The new files may be for older people than the game that passed its check.
  if (tries && pullId !== live) game = { ...game, ageRating: stricter(game.ageRating, game.heldAgeRating ?? null) };
  const early = basis === "own_game" || basis === "staff" || viewer?.isPlaytester;
  if (game.releasedAt && game.releasedAt > now && !early) return { refused: "not-out" };
  if (isTooYoung(game, viewer) || (isHeld(game) && basis !== "own_game")) return { refused: "missing" };
  if (!viewer) return { refused: "sign-in" };
  if (needsFace(game, viewer)) return { refused: "age-check" };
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
