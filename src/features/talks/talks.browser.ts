import { onDestroy } from "svelte";
import { startCommand } from "../../lib/machines/command.ts";
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import { send, type Hidden } from "../actions/actions.browser.ts";

export { default as TalkShell } from "./TalkShell.svelte";
export { default as TalksTile } from "./TalksTile.svelte";
export { default as TalkList } from "./TalkList.svelte";
export { default as TalkThread } from "./TalkThread.svelte";
export { default as TalkForm } from "./TalkForm.svelte";
export { default as ReplyBox } from "./ReplyBox.svelte";
type Post = {
  id: string;
  madeAt: Date | string;
  changedAt: Date | string;
  likeCount: number;
  hidden: Hidden | false;
  liked: boolean;
  mine: boolean;
  writer: { name: string; maker: boolean };
};
type Topic = Post & {
  title: string;
  body: string | null;
  pinnedAt: Date | string | null;
  closedAt: Date | string | null;
  replyCount: number;
  lastReplyAt: Date | string | null;
};
export type List = { talks: Topic[]; next: string | null; total: number };
export type Thread = Topic & { game: { name: string; slug: string } };
export type Answer = Post & { words: string; parentId: string | null };
export type Replies = { replies: (Answer & { children: Answer[]; next: string | null })[]; next: string | null };
export type Access = "signed-out" | "cant-yet" | "rest";

export async function readPage<T>(path: string): Promise<T> {
  const response = await fetch(path, { signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

// Retry only an identical write. An edited draft needs a fresh receipt.
export function writer(update: (phase: "sending" | "failed" | "done", result?: string) => void) {
  let command: ReturnType<typeof startCommand> | undefined;
  let previous: string;
  onDestroy(() => command?.leave());
  return (path: string, method: "POST" | "PUT" | "DELETE", body?: object) => {
    const key = JSON.stringify([path, method, body]);
    if (command?.machine.state === "sending" || command?.machine.state === "queued") return;
    if (previous === key && command?.machine.state === "failed") return command.retry();
    previous = key;
    let result: string | undefined;
    command = startCommand(async id => {
      const response = await send(path, { method, id, body });
      if (!response.ok) return false;
      if (method === "POST") result = (await response.json()).id;
      return method !== "POST" || !!result;
    });
    command.machine.subscribe(state => {
      if (state === "queued" || state === "sending") update("sending");
      if (state === "failed" || state === "done") update(state, result);
    });
    command.tap();
  };
}
