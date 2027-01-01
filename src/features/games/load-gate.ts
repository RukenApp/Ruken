// Both in one file: each has the list of files its card needs, and beside each other they share most of it.
export const loadGrownUpGate = () => import("./GrownUpGate.svelte").then(module => module.default);
export const loadVersionPick = () => import("./VersionPick.svelte").then(module => module.default);
/** What a page needs for words that our AI translated. Nobody who reads English gets it. */
export const loadTranslated = () => import("./translated.ts");
/** For a page that seldom shows it, so its script stays out of that page's first load. */
export const loadGamePageScreen = () => import("./GamePageScreen.svelte").then(module => module.default);
