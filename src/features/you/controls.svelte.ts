import { onDestroy } from "svelte";
import { startCommand } from "../../lib/machines/command.ts";
import { getWords } from "../../lib/ui/words.ts";
import { pickYouWords } from "../../lib/words/you/index.ts";

export type Home = {
  load?: "loading" | "failed";
  recent: { name: string; slug: string | null; poster: string | null; seconds: number }[];
  count: number;
  maker: boolean;
  /** Null is no row: nobody can buy, and this person owns nothing. A null count is a row that says no number. */
  owned: { count: number | null } | null;
  /** The studios they are on the team of. Left out for someone on none, and null when they couldn't be read. */
  studios?:
    { id: string; name: string; handle: string; photo: string | null; listed: boolean; owner: boolean }[] | null;
};
export type Marked = {
  name: string;
  slug: string;
  poster: string | null;
  friends: number;
  post?: string;
  creator?: string;
}[];

export const visit = (path: string) => location.assign(path);
export const words = () => pickYouWords(getWords().locale);

export function saves() {
  let current: ReturnType<typeof startCommand> | undefined;
  let state = $state<"ready" | "failed" | "saving" | "starting-fresh" | "undoing">("ready");
  onDestroy(() => current?.leave());
  return {
    get state() {
      return state;
    },
    retry() {
      current?.retry();
    },
    run(
      send: (id: string) => Promise<Response>,
      accepted: (id: string) => void,
      pending: "saving" | "starting-fresh" | "undoing" = "saving",
    ) {
      if (state !== "ready" && state !== "failed") return;
      current?.leave();
      const command = startCommand(async id => (await send(id)).ok);
      current = command;
      command.machine.subscribe(next => {
        if (next === "done") {
          state = "ready";
          accepted(command.pendingId!);
        } else if (next === "sending" || next === "queued") state = pending;
        else if (next === "failed") state = next;
      });
      command.tap();
    },
  };
}
