export { default as Find } from "../Find.svelte";

export type PersonState = "member" | "maker" | "staff" | "paused" | "gone" | "leaving";
export interface PersonFound { id: string; name: string; handle: string | null; since: string; state: PersonState; reported: boolean }
export interface GameFound { id: string; name: string; maker: string }
/** Nothing but the digits and signs a phone number is typed with. */
export const PHONE_SIGNS = /^[\d\s+().\p{Pd}−]+$/u;
/** What a search answers. A phone number finds people alone. */
export interface Found { by: "words" | "phone"; people: PersonFound[]; games: GameFound[] }
export interface FindView { now: number; lately: { id: string; name: string; at: string }[] }
