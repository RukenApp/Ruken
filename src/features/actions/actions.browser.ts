import { checkAccount, pressedAs } from "../../lib/machines/account.ts";
import { send } from "../../lib/send.ts";
import type { Mark, Taste } from "./ports.ts";
export type { Hidden, Mark, Own, Taste, TasteKind, Direction, Waiting } from "./ports.ts";

export { send };

const toggle = (path: string, id: string, on: boolean) =>
  send(path, { method: "PUT", id, body: { on }, as: pressedAs(id) }).then(checkAccount);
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
export { loadLookAgain, loadPostReport } from "./load.ts";
