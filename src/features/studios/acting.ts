import type { Viewer } from "../accounts/accounts.ts";
import { madeBy } from "./repository.ts";

type Request = { route: string; method: string; slug?: string | null };
type Team = NonNullable<Viewer["teams"]>[number];

/** Addresses where someone works on games: there they act for the studio. Everywhere else they are themselves. */
const WORK = /^\/(?:api\/)?make(?:\/|$)|^\/api\/inbox\/studio$|^\/api\/v1\/(?:games|page|agreement|github)(?:\/|$)/;
/** All that someone who can see numbers may open, and only to read it. A new address is shut to them until it is named here. */
const NUMBERS = /^\/make$|^\/make\/\[game\]$|^\/(?:api\/)?make\/\[game\]\/(?:numbers|reviews)(?:\/|$)|^\/api\/v1\/games$|^\/api\/v1\/games\/\[game\]$|^\/api\/v1\/games\/\[game\]\/(?:numbers|reviews)$/;

/**
 * Which studio someone acts for at this address. At a game's own it is the studio that made it, whichever they work in now. Null when they
 * act for themselves, and `refused` when they may see that studio's numbers and this is more than that.
 */
export async function actingAt(teams: readonly Team[] | undefined, { route, method, slug }: Request): Promise<Team | "refused" | null> {
  if (!teams?.length || !WORK.test(route)) return null;
  const team = slug ? await madeBy(slug, teams.map(one => one.id)).then(id => teams.find(one => one.id === id)) : teams.find(one => one.working);
  if (!team) return null;
  return team.role === "owner" || ["GET", "HEAD"].includes(method) && NUMBERS.test(route) ? team : "refused";
}

/** The person as that studio: what they open and change there is its own, as if it had signed in. Staff and team rights stay with the person. */
export const asStudio = (viewer: Viewer, { id, name, handle }: Team): Viewer => ({ ...viewer, userId: id, name, handle, isStaff: false, teams: [] });
