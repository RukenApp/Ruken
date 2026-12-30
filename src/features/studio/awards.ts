import type { OwnerAsk } from "../games/games.browser.ts";
import type { SellingWords } from "../../lib/words/selling/index.ts";
import { LOOKS as EXTRA_LOOKS } from "./extras.ts";

/** What a maker said about an achievement. How to earn it is null until they have said it. */
export interface AwardParts {
  name: string;
  how: string | null;
  secret: boolean;
}
type Working = "draft" | "waiting" | "sent_back";
/** An achievement as its maker sees it: a new one, or one that was accepted, with the change beside it. */
export interface MyAward extends AwardParts {
  id: string;
  code: string;
  /** Once it was sent its game may use its code, so that can't change any more. */
  codeFixed: boolean;
  state: Working | "live" | "retired";
  words: string;
  /** What an Owner is asked about what is being worked on, or why one sent it back. */
  ask?: Pick<OwnerAsk, "by" | "back"> | null;
  /** How many of its players have it: "few" while fewer than 10 do, and null while the game is too new for a number. */
  percent: number | "few" | null;
  change: (AwardParts & { state: Working; words: string; ask?: Pick<OwnerAsk, "by" | "back"> | null }) | null;
  /** Why a person at Ruken sent it, or the change, back. It stands until it is sent again. */
  why: string | null;
}

/** How a state shows: in `data-listing`, and as a pill. */
export const LOOKS = { ...EXTRA_LOOKS, live: ["live", "live"], retired: ["retired", "retired"] } as const;

/** What its maker is working on: the change beside one that was accepted, or a new one. */
export const workOn = (award: MyAward) =>
  award.change ?? (award.state === "live" || award.state === "retired" ? null : award);

/** Its questions, in order. The last one sends a new achievement for a check. */
export const STEPS = ["name", "how", "secret"] as const;
export type Step = (typeof STEPS)[number];
/** One that was never sent. It is asked question after question, and has no screen of its own yet. */
export const isFresh = ({ state, codeFixed, ask }: Pick<MyAward, "state" | "codeFixed" | "ask">) =>
  state === "draft" && !codeFixed && !ask;
/** Where its maker goes on. Whether it is a secret has an answer from the start, so that question is asked last each time. */
export const nextStep = ({ how }: AwardParts): Step => (how === null ? "how" : "secret");

/** One row of the room: its name, and how to earn it or which question comes next. */
export function rowOf(award: MyAward, w: SellingWords) {
  const { name, how, secret, state } = award,
    { achievements } = w;
  return {
    title: secret ? achievements.secret(name) : name,
    line: isFresh(award)
      ? w.goOn(STEPS.indexOf(nextStep(award)) + 1)
      : state === "retired"
        ? achievements.kept
        : secret
          ? achievements.secretLine
          : (how ?? w.state.draft),
  };
}

/** For the tile on a game's home: how many players can earn, and how many wait for a check, with a change to one that is out. */
export const awardTally = (awards: Pick<MyAward, "state" | "change">[]) => ({
  live: awards.filter(({ state }) => state === "live").length,
  waiting: awards.filter(({ state, change }) => state === "waiting" || change?.state === "waiting").length,
});
