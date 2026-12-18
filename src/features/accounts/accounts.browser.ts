export const gettingIn = () => import("./GettingInSheets.svelte");
export * from "./countries.ts";
export * from "./handle.ts";
export { ageCheck, ageBand, type BirthDate } from "./age.ts";
export * from "./safe-next.ts";
export type { Viewer } from "./ports.ts";
export { sections, type Section, type Settings } from "./settings.ts";
export const settingsScreen = () => import("./SettingsScreen.svelte");
export const linkComputerPage = () => import("./LinkComputerPage.svelte");
