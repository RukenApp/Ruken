import type { Team, TeamRole } from "./teams.ts";

// Keys that let an AI helper or a script act for someone (slice 4b): for one maker, and no more than a role. A computer someone let in
// (computer-keys.ts) may do all they can. Both kinds look the same, and only the SHA-256 of one is kept.

/** The most keys one person can have. */
export const MAX_HELPER_KEYS = 20;
export const KEY_NAME_MAX = 60;

/** What a key may do: this much, for this maker. `name` is what the key is called. */
export interface Scope {
  makerId: string;
  role: TeamRole;
  name: string;
}
export interface HelperKeyRow {
  id: string;
  name: string;
  role: TeamRole;
  createdAt: Date;
  lastUsedAt: Date | null;
  /** Not used for so long that it doesn't work any more. */ stopped: boolean;
}

const RANK = { numbers: 0, edit: 1, owner: 2 } as const satisfies Record<TeamRole, number>;
/** The lesser of the two: a key never does more than its person may. */
const least = (a: TeamRole, b: TeamRole) => (RANK[a] < RANK[b] ? a : b);

/**
 * The teams a key may act for: the one it was made for, as if they worked there. Their own games are a team of one here, so that the role
 * counts there too. None when they are off that team or the studio is paused.
 */
export function scopedTeams(
  teams: readonly Team[],
  person: { id: string; name: string; handle: string | null },
  { makerId, role }: Scope,
): Team[] {
  if (makerId === person.id) return [{ ...person, role, working: true }];
  return teams
    .filter(team => team.id === makerId)
    .map(team => ({ ...team, role: least(role, team.role), working: true }));
}

/** Whether someone who is `most` there may give a key this role. */
export const mayGive = (most: TeamRole | null, role: TeamRole) => most !== null && RANK[role] <= RANK[most];
