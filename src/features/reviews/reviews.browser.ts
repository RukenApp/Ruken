import { send, type Hidden } from "../actions/actions.browser.ts";
import { startCommand } from "../../lib/machines/command.ts";
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import type { readReview } from "./rules.ts";
type ReviewInput = NonNullable<ReturnType<typeof readReview>>;
import type { reviewScore } from "./score.ts";
export { default as ReviewShell } from "./ReviewShell.svelte";
export { default as ReviewsTile } from "./ReviewsTile.svelte";
export { default as ReviewsGlance } from "./ReviewsGlance.svelte";
export const loadReviewsGlance = () => import("./ReviewsGlance.svelte").then(module => module.default);
export { default as ReviewForm } from "./ReviewForm.svelte";
export { default as ReviewList } from "./ReviewList.svelte";
export type { ReviewInput };
export { minimumSeconds } from "./rules.ts";

type Post = { name: string; madeAt: Date; changedAt: Date; hidden: Hidden | false };
export type Review = Post & ReviewInput & {
  id: string; photo: string | null; mine: boolean; fromPlaytest: boolean; playedSeconds: number | null;
  yes: number; no: number; voted: string | null; answer: Post & { words: string } | null;
};
type Result = { score: ReturnType<typeof reviewScore>; reviews: Review[]; cursor?: string | null; mine: Review | null };
export type Summary = Result & { slug: string; draftKey?: string; seconds: number; signedIn: boolean; maker: boolean };
export const stateOf = ({ score }: Summary) => !score.count ? "none" : score.mean === null ? "short" : "scored";

export function save(slug: string, id: string, body: ReviewInput | null) {
  return send("/api/games/" + slug + "/review", body ? { method: "PUT", id, body } : { method: "DELETE", id });
}
export function helpful(review: string, id: string, vote: string | null) {
  return send("/api/reviews/" + review + "/helpful", { method: "PUT", id, body: { vote } });
}
export async function read(slug: string, sort: string, cursor?: string | null): Promise<Result> {
  const query = new URLSearchParams({ sort });
  if (cursor) query.set("cursor", cursor);
  const response = await fetch("/api/games/" + slug + "/reviews?" + query, { signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
  if (!response.ok) throw new Error();
  return response.json();
}

// Retry the same payload with its original receipt key. A different choice starts a new command.
export function mutation() {
  let last: string | undefined;
  let command: ReturnType<typeof startCommand> | undefined;
  return {
    leave: () => command?.leave(),
    run(key: string, request: (id: string) => Promise<boolean>, finish: (ok: boolean) => void) {
      if (last === key && command?.machine.state === "failed") return command.retry();
      last = key;
      command?.leave();
      command = startCommand(request);
      command.machine.subscribe(state => {
        if (state === "done" || state === "failed") finish(state === "done");
      });
      command.tap();
    },
  };
}
export { reviewScore } from "./score.ts";
