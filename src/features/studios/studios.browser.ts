import type { Component } from "svelte";
import type { Account } from "./rules.ts";

export type UseAsProps = {
  open?: boolean;
  /** Where the name stands that opens it, on a computer. */ near?: { x: number; y: number };
  visit?: (path: string) => void;
  onclose?: () => void;
  /** For the catalogue. */
  sample?: {
    accounts?: Account[];
    /** They may start a studio. */ starts?: boolean;
    problem?: string;
    failed?: boolean;
  };
};
/** The accounts someone may use Ruken as. Every page takes a card from here, so this one and its words come only to whoever takes it. */
export const UseAs = import.meta.glob<{ default: Component<UseAsProps, object, "open"> }>("./UseAs.svelte")[
  "./UseAs.svelte"
]!;
/** What a page says when its account changed. */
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
