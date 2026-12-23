export { default as SetUp } from "../SetUp.svelte";

/** Each thing Is everything working asks after. */
export const SERVICES = ["site", "database", "decisions", "writer", "pictures", "links"] as const;
/** How one is. `rules` works by rules of Ruken's own, with nobody outside asked, and `practice` is the preview's made-up answers. */
export type ServiceState = "working" | "down" | "resting" | "rules" | "practice";
export interface UpView { checkedAt: number; services: Record<(typeof SERVICES)[number], ServiceState> }
export interface SetUpView { up: UpView }
