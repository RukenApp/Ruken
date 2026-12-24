/** The most stats and events a game lists, together. A stopped one keeps its numbers, so it counts too. */
export const SIGNALS_MAX = 20;
/** The most times one report counts an event. A page sends one every ten seconds, so only a game that says it on every frame meets this. */
export const TIMES_MAX = 1000;
