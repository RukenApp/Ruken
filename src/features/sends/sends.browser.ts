import { send } from "../actions/actions.browser.ts";

export { default as SendCard } from "./SendCard.svelte";
export type { Friend } from "./ports.ts";

export const removeFromYourTurn = (game: string, id: string) =>
  send("/api/your-turn/remove", { method: "POST", id, body: { game } });
export const markSeen = () => send("/api/your-turn/seen", { method: "POST" });
