import type { Component } from "svelte";
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { NoticeKind } from "./kinds.ts";
import type { PlayerChoices, PlayerKind } from "./player-kinds.ts";

export { isSoon, type NoticeChoices, type NoticeKind } from "./kinds.ts";

async function save(to: string, kind: string, on: boolean): Promise<boolean> {
  const response = await fetch(to, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ kind, on }),
    signal: AbortSignal.timeout(WAIT_BUDGET_MS),
  });
  if (!response.ok) throw new Error("Not saved");
  return (await response.json()).on;
}
/** What a maker is emailed. Answers whether it is on now. Throws when it didn't save. */
export const savePick = (kind: NoticeKind, on: boolean) => save("/api/notices", kind, on);
/** The same for what a player is emailed. */
export const savePlayerPick = (kind: PlayerKind, on: boolean) => save("/api/notices/player", kind, on);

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
