/** In a file of its own, so a game's page that asks for the notes doesn't bring the maker's playtesters along. */
export const loadPlaytestNotes = () => import("./PlaytestNotes.svelte").then(module => module.default);
