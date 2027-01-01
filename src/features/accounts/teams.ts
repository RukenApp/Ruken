// The studios someone is on the team of, as every request knows them. A studio is an account nobody signs in to, so its games and page name it
// as they name any maker, and these say who may act for it.

/** `owner` does everything there. `edit` changes its games, and an Owner says yes to that before Ruken checks it. `numbers` sees numbers and reviews, and changes nothing. */
export type TeamRole = "owner" | "edit" | "numbers";
/** A role as it is kept: someone who can edit is someone who sees numbers, with `edits` beside it, so an older Worker still reads their team. */
export const keptRole = (role: TeamRole) => ({
  role: role === "owner" ? role : ("numbers" as const),
  edits: role === "edit",
});
export const roleOf = ({ role, edits }: { role: "owner" | "numbers"; edits: boolean }): TeamRole =>
  role === "owner" ? role : edits ? "edit" : "numbers";
export interface Team {
  id: string;
  name: string;
  handle: string | null;
  /** Where its picture is, while its page is up. */
  photo?: string | null;
  role: TeamRole;
  /** The one they work in now. With none, it is their own. */
  working: boolean;
}
type Person = { userId: string; teams?: readonly Team[] };

/** Whether this maker is them, or a studio they are on the team of. So nobody earns from, reviews or votes for a game of their own team. */
export const isTheirs = (person: Person | null | undefined, makerUserId: string) =>
  !!person && (person.userId === makerUserId || !!person.teams?.some(team => team.id === makerUserId));

/** The makers someone may act for: themselves, and each studio they own. */
export const ownsAs = ({ userId, teams = [] }: Person) => [
  userId,
  ...teams.filter(team => team.role === "owner").map(team => team.id),
];
/** The makers whose games someone may change: those, and each studio where they can edit. */
export const editsAs = ({ userId, teams = [] }: Person) => [
  userId,
  ...teams.filter(team => team.role !== "numbers").map(team => team.id),
];
