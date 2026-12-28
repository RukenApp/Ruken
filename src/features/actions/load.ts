// What is fetched only when it is needed. They stay in one file and are fetched from nowhere else: each file with an `import()`
// brings a list of all that import needs, and every page with these on it pays for the list.
export const loadLookAgain = () => import("./LookAgain.svelte").then(module => module.default);
export const loadPostReport = () => import("./PostReport.svelte").then(module => module.default);
