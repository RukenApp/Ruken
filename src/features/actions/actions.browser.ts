import type { Mark, Taste } from "./ports.ts";
export type { Hidden, Mark, Own, Taste, TasteKind, Direction, Waiting } from "./ports.ts";

type RequestOptions = { method: "PUT" | "POST" | "PATCH" | "DELETE"; id?: string; body?: object };

export function send(path: string, { method, id, body }: RequestOptions, request = fetch) {
  const headers = new Headers();
  if (id !== undefined) headers.set("Idempotency-Key", id);
  if (body !== undefined) headers.set("content-type", "application/json");
  return request(path, { method, headers, body: JSON.stringify(body) });
}

const toggle = (path: string, id: string, on: boolean) => send(path, { method: "PUT", id, body: { on } });
export const mark = (slug: string, kind: Mark, id: string, on: boolean) =>
  toggle(`/api/games/${slug}/marks/${kind}`, id, on);
export const followGame = (slug: string, id: string, on: boolean) => toggle(`/api/games/${slug}/follow`, id, on);
export const followMaker = (handle: string, id: string, on: boolean) => toggle(`/api/makers/${handle}/follow`, id, on);
export const wishlist = (slug: string, id: string, on: boolean) => toggle(`/api/games/${slug}/wishlist`, id, on);
export const taste = (id: string, body: Taste) => send("/api/taste", { method: "PUT", id, body });
export const learning = (id: string, on: boolean) => toggle("/api/me/feed/learning", id, on);
export const fresh = (id: string) => send("/api/me/feed/fresh", { method: "POST", id });
export const deleteChip = (chip: string, id: string) => send(`/api/me/feed/chips/${chip}`, { method: "DELETE", id });
export const undo = (id: string) => send(`/api/commands/${id}/undo`, { method: "POST" });

export { APPEAL_KINDS, type AppealKind, type AppealState, type LookKind } from "./appeals.ts";
export { default as LookAgainRoom } from "./LookAgainRoom.svelte";
export const loadLookAgain = () => import("./LookAgain.svelte").then(module => module.default);
export const loadPostReport = () => import("./PostReport.svelte").then(module => module.default);
