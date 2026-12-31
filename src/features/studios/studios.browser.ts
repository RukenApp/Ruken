/** The switch, and what a page says when its account changed. Few pages open either. */
export const useAs = () => import("./UseAs.svelte");
export const outdatedCard = () => import("./OutdatedCard.svelte");
export {
  type Account,
  type Act,
  handleFrom,
  ROLES,
  typedHandle,
  type HeldTeam,
  type Invitation,
  type MoveView,
  type StudioRow,
  type TeamPerson,
  type TeamView,
} from "./rules.ts";
