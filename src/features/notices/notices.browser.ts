import type { Component } from "svelte";
import { timedFetch } from "../../lib/machines/budget.ts";
import { send } from "../../lib/send.ts";
import type { NoticeKind } from "./kinds.ts";
import type { PlayerChoices, PlayerKind } from "./player-kinds.ts";

export { isSoon, type NoticeChoices, type NoticeKind } from "./kinds.ts";

async function save(to: string, kind: string, on: boolean): Promise<boolean> {
  const response = await send(to, { method: "PUT", id: crypto.randomUUID(), body: { kind, on } }, timedFetch);
  if (!response.ok) throw new Error("Not saved");
  return (await response.json()).on;
}
/** What a maker is emailed. Answers whether it is on now. Throws when it didn't save. */
export const savePick = (kind: NoticeKind, on: boolean) => save("/api/notices", kind, on);
/** The same for what a player is emailed. */
export const savePlayerPick = (kind: PlayerKind, on: boolean) => save("/api/notices/player", kind, on);

/** Turns off every email like the one the link came in. Throws when it didn't save. */
export async function stopEmails(token: string) {
  const response = await send("/api/notices/stop", { method: "POST", body: { token } }, timedFetch);
  if (!response.ok) throw new Error("Not saved");
}

export interface PlayerEmailsProps {
  choices: PlayerChoices;
  onback: () => void;
  onclose: () => void;
  onlanguage: () => void;
  initial?: "rest" | "saving" | "failed";
}
export const PlayerEmails = import.meta.glob<Component<PlayerEmailsProps>>("./PlayerEmails.svelte", {
  import: "default",
})["./PlayerEmails.svelte"]!;
