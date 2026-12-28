// Both in one file: each has the list of files its card needs, and beside each other they share most of it.
export const loadGrownUpGate = () => import("./GrownUpGate.svelte").then(module => module.default);
export const loadVersionPick = () => import("./VersionPick.svelte").then(module => module.default);
