import { getContext, setContext } from "svelte";
import type { StaffWords } from "../../lib/words/staff/index.ts";

/** Whether staff can lock words and what is in a game here (`rooms/locks.ts`), and whether the Owner looks, who has nobody to tell. */
export interface Locks { open: boolean; owner: boolean }
const LOCKS = Symbol("locks");

/** Said once, by the frame round every staff page. */
export const setLocks = (locks: Locks) => setContext(LOCKS, locks);
export const locksHere = () => getContext<Locks | undefined>(LOCKS) ?? { open: true, owner: false };
/** What the buttons beside something can still do: take it down, nothing as it is hidden, or nothing as they are about something else. */
export type Beside = "up" | "hidden" | "other";
const TELLS = { up: ["openPost", "postOwner"], hidden: ["hiddenPost", "hiddenOwner"], other: ["onlyTell", "onlyReport"] } as const;
/** What to do about words that could harm a child where there is no lock for them. */
export const tellLine = ({ harm }: StaffWords["held"], { owner }: Locks, beside: Beside = "up") => harm[TELLS[beside][owner ? 1 : 0]];
/** The address that tells the Owner which post or message it is. Nothing opens it once it was taken down. */
export const caseAddress = (kind: string, id: string) => "/staff/reports/" + (kind === "message" ? "help/" : `post/${kind}/`) + id;
