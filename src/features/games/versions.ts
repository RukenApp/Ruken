import type { Age } from "./page.ts";
import type { MakerGame } from "./ports.ts";
import type { Part } from "./questions.ts";

type Fix = { part: Part; reason: string; note: string | null };

/** What is written down of a game's versions, the newest first. */
export interface Sent {
  sent: {
    pullId: string; number: number; name: string | null; sentAt: Date; goneAt: Date | null; bytes: number;
    review: { decision: string; decidedAt: Date; parts: Fix[] } | null;
  }[];
  /** Each time that players got one, the newest first. */
  live: { pullId: string; at: Date; ageRating: Age | null }[];
}

export interface Version {
  number: number;
  /** "1.4" */
  label: string;
  name: string | null;
  bytes: number;
  /** Players have it, had it before, or never did: it waits for a check, was sent back, or a newer one took its place. */
  state: "live" | "before" | "waiting" | "sentBack" | "unused";
  /** When players got it last, when it was sent back, or when it was sent. */
  at: Date;
  /** Whether players can have it again right now, with no new check. */
  ready: boolean;
  fixes: Fix[];
}

export const versionLabel = (number: number) => "1." + number;

/** What the next version that is sent is called. */
export const nextLabel = (versions: readonly Pick<Version, "number">[]) => versionLabel((versions[0]?.number ?? -1) + 1);

const old = (age: Age) => Number(age.slice(4));

/** Every version of a game that was sent, the newest first, as its maker reads them. */
export function versionsOf(game: Pick<MakerGame, "state" | "livePullId" | "pendingPullId" | "pendingSince" | "ageRating">, { sent, live }: Sent): Version[] {
  return sent.map(({ pullId, number, name, sentAt, goneAt, bytes, review }, i) => {
    const from = live.findIndex(one => one.pullId === pullId);
    const isLive = game.state === "live" && game.livePullId === pullId;
    const waits = !!game.pendingSince && game.pendingPullId === pullId && game.livePullId !== pullId;
    const back = i === 0 && from < 0 && review?.decision === "sent_back" && ["live", "sent_back"].includes(game.state);
    // A new age for the same files is written down as one more time, so go back to when they first took over.
    let start = from;
    while (from >= 0 && live[start + 1]?.pullId === pullId) start++;
    const rated = live[from]?.ageRating;
    return {
      number, name, bytes, label: versionLabel(number),
      state: isLive ? "live" : waits ? "waiting" : back ? "sentBack" : from < 0 ? "unused" : "before",
      at: waits ? game.pendingSince! : back ? review.decidedAt : from < 0 ? sentAt : live[start]!.at,
      // The files were let in for one age. A game that is for younger players now can't have them without a new look.
      ready: game.state === "live" && !isLive && !waits && !goneAt && !!rated && !!game.ageRating && old(rated) <= old(game.ageRating),
      fixes: back ? review.parts : [],
    };
  });
}
