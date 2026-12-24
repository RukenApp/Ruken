import { getContext, setContext } from "svelte";
import type { StaffWords } from "../../lib/words/staff/index.ts";

/** Whether staff can lock words and what is in a game here (`rooms/locks.ts`), and whether the Owner looks, who has nobody to tell. */
export interface Locks { open: boolean; owner: boolean }
const LOCKS = Symbol("locks");

/** Said once, by the frame round every staff page. */
export const setLocks = (locks: Locks) => setContext(LOCKS, locks);
export const locksHere = () => getContext<Locks | undefined>(LOCKS) ?? { open: true, owner: false };
/** What to do about words that could harm a child where there is no lock for them. */
export const tellLine = ({ harm }: StaffWords["held"], { owner }: Locks) => owner ? harm.tellOwner : harm.tell;
