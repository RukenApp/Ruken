/** The most stats and events a game lists, together. A stopped one keeps its numbers, so it counts too. */
export const SIGNALS_MAX = 20;
/** The most times one report counts an event. A page sends one every ten seconds, so only a game that says it on every frame meets this. */
export const TIMES_MAX = 1000;
/** The most times a person's day counts an event, however many reports say it. */
export const DAY_TIMES_MAX = 10_000;
/** How long no event of a person is kept after their no, so that a report already on its way leaves nothing behind. */
export const FORGET_MS = 60_000;
