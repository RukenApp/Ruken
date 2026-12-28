// The studios someone is on the team of, as every request knows them. A studio is an account nobody signs in to, so its games and page name it
// as they name any maker, and these say who may act for it.

/** `owner` does everything there. `numbers` sees numbers and reviews, and changes nothing. */
export type TeamRole = "owner" | "numbers";
export interface Team {
  id: string;
  name: string;
  handle: string | null;
  role: TeamRole;
  /** The one they work in now. With none, it is their own. */
  working: boolean;
}
type Person = { userId: string; teams?: readonly Team[] };

/** Whether this maker is them, or a studio they are on the team of. So nobody earns from, reviews or votes for a game of their own team. */
export const isTheirs = (person: Person | null | undefined, makerUserId: string) =>
  !!person && (person.userId === makerUserId || !!person.teams?.some(team => team.id === makerUserId));

/** The makers someone may act for: themselves, and each studio they own. */
export const ownsAs = ({ userId, teams = [] }: Person) => [userId, ...teams.filter(team => team.role === "owner").map(team => team.id)];

/** Who they work as now: a studio they own and work in, or themselves. */
export const worksAs = ({ userId, teams = [] }: Person) => teams.find(team => team.working && team.role === "owner")?.id ?? userId;
