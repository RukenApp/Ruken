import type { CreatorsWords } from "../../../lib/words/creators/index.ts";
import type { OwnClip, OwnState } from "../../creators/creators.browser.ts";
import { timedFetch } from "../../../lib/machines/budget.ts";

// What the list and the page of a clip say alike, and the press that takes something back.

/** The colour of each state. What is plain waits for nobody but its creator, or for nobody. */
export const PILL: Record<OwnState, "live" | "waiting" | "sentBack" | "notFinished"> = {
  draft: "notFinished",
  making: "waiting",
  waiting: "waiting",
  "asked-again": "waiting",
  shown: "live",
  failed: "sentBack",
  "sent-back": "sentBack",
  "taken-down": "sentBack",
  hidden: "notFinished",
  checking: "notFinished",
};

/** A reason we have no words for yet, as one that was added since, is the plainest we have. */
const wordOf = <T>(words: Record<string, T>, key: string | null, plain: T) =>
  key !== null && Object.hasOwn(words, key) ? words[key]! : plain;
export const reasonOf = ({ why }: Pick<OwnClip, "why">, w: CreatorsWords) =>
  wordOf<{ what: string; fix: string }>(w.why, why, w.why.other);
export const brokeBy = ({ why }: Pick<OwnClip, "why">, w: CreatorsWords) => wordOf<string>(w.broke, why, w.broke.ours);
export const hiddenLine = (
  { hidden, game }: Pick<OwnClip, "hidden" | "game">,
  { clip: { hidden: w } }: CreatorsWords,
) => (hidden === "game" ? w.game(game.name) : hidden === "ready" ? w.ready : w.else);

/** The one line under a clip in the list. None for one that is being checked: that is all its creator hears of it. */
export function lineOf(clip: OwnClip, w: CreatorsWords, number: (n: number) => string): string | null {
  switch (clip.state) {
    case "shown":
      return w.clip.watched(number(clip.watched), clip.watched);
    case "making":
    case "waiting":
    case "asked-again":
      return w.clip.tell;
    case "sent-back":
    case "taken-down":
      return reasonOf(clip, w).what;
    case "failed":
      return brokeBy(clip, w);
    case "hidden":
      return hiddenLine(clip, w);
    case "draft":
    case "checking":
      return null;
  }
}

/** Deletes a clip or unlinks a channel. `gone`: it wasn't there any more, or they aren't signed in any more. */
export async function takeBack(path: string): Promise<"done" | "gone" | "failed"> {
  const response = await timedFetch(path, { method: "DELETE" }).catch(() => null);
  return response?.ok ? "done" : response?.status === 404 ? "gone" : "failed";
}
