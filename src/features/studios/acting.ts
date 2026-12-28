import type { Viewer } from "../accounts/accounts.ts";
import type { Hand } from "../games/games.ts";
import { madeBy } from "./repository.ts";

type Request = { route: string; method: string; slug?: string | null; /** Who the page that asks was opened for: a studio, or `me`. */ as?: string | null };
type Team = NonNullable<Viewer["teams"]>[number];

/** GitHub sends them back without saying for which game, so what they come back with says who it was for (`finishGitHub`). */
const BACK = "/make/github/callback";
/** Addresses where someone works on games: there they act for the studio. Everywhere else they are themselves. */
const WORK = /^\/(?:api\/)?make(?:\/|$)|^\/api\/inbox\/studio$|^\/api\/v1\/(?:games|page|agreement|github)(?:\/|$)/;
/** All that someone who can see numbers may open, and only to read it. A new address is shut to them until it is named here. */
const NUMBERS = /^\/make$|^\/make\/\[game\]$|^\/(?:api\/)?make\/\[game\]\/(?:numbers|reviews)(?:\/|$)|^\/api\/v1\/games$|^\/api\/v1\/games\/\[game\]\/(?:numbers|reviews)$/;
/**
 * What someone who can edit may open and change besides: what players read and see of a game, its updates, achievements, languages and talks, and asking an
 * Owner. Not its files, prices, playtesters or signals, nor adding a game or taking one off. The features refuse what an address alone can't tell.
 */
const EDIT = /^\/make\/\[game\]\/(?:\[question=question\]|achievements|check|clips|kit|languages|page|play|report|talks)(?:\/|$)|^\/make\/inbox$|^\/api\/inbox\/studio$|^\/api\/make\/\[game\]\/(?:answers|clips|pictures|look|send|state|updates|achievements|languages|talks)(?:\/|$)|^\/api\/v1\/games\/\[game\](?:$|\/(?:clips|pictures|look|banner|colours|updates|achievements|languages|send|state|talks|videos|waiting)(?:\/|$))/;

/**
 * Which studio someone acts for at this address. At a game's own it is the studio that made it, whichever they work in now.
 * Elsewhere it is the one the page was opened for, so two tabs can be open in two studios, and else the one they work in. Null when they
 * act for themselves, and `refused` when this is more than they may do there.
 */
export async function actingAt(teams: readonly Team[] = [], { route, method, slug, as }: Request): Promise<Team | "refused" | null> {
  if (route === BACK || !WORK.test(route)) return null;
  const team = slug ? teams.length ? await madeBy(slug, teams.map(one => one.id)).then(id => teams.find(one => one.id === id)) : undefined
    : as ? teams.find(one => one.id === as) : teams.find(one => one.working);
  // They were let go from the studio that page was opened for, so what it sends has nowhere to go.
  if (!team) return !slug && as && as !== "me" ? "refused" : null;
  // Which GitHub is connected isn't about one game. Someone who only sees numbers can't use the studio's, so it is about their own.
  if (team.role !== "owner" && !slug && route.startsWith("/api/v1/github")) return null;
  const reads = ["GET", "HEAD"].includes(method);
  // What a page itself takes in is an Owner's. All that someone who can edit changes goes to an address of the API.
  if (team.role === "owner" || team.role === "edit" && EDIT.test(route) && (reads || route.startsWith("/api/"))) return team;
  return reads && NUMBERS.test(route) ? team : "refused";
}

/** The person as that studio: what they open and change there is its own, as if it had signed in. Staff and team rights stay with the person. */
export const asStudio = (viewer: Viewer, { id, name, handle }: Team): Viewer => ({ ...viewer, userId: id, name, handle, isStaff: false, teams: [] });

/** Who changes a game for a studio, so its team sees who did, and what someone who can edit changes waits for an Owner. Nothing for their own games. */
export const handOf = (personId: string | undefined, team: Pick<Team, "role"> | null): Hand | undefined => team && personId ? { personId, edits: team.role !== "owner" } : undefined;
