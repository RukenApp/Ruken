import type { Age, Mark } from "./page.ts";
import type { MakerGame } from "./ports.ts";
import type { Part } from "./questions.ts";

type Fix = { part: Part; reason: string; note: string | null };

/** Who files were let in for, and what an 18+ page says is in them. */
export interface Rated {
  ageRating: Age | null;
  contentMarks: Mark[];
}

/** What is written down of a game's versions, the newest first. */
export interface Sent {
  sent: {
    pullId: string;
    number: number;
    name: string | null;
    sentAt: Date;
    goneAt: Date | null;
    bytes: number;
    review: { decision: string; decidedAt: Date; parts: Fix[] } | null;
  }[];
  /** Each time that players got one, the newest first. */
  live: ({ pullId: string; at: Date } & Rated)[];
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
export const nextLabel = (versions: readonly Pick<Version, "number">[]) =>
  versionLabel((versions[0]?.number ?? -1) + 1);

const old = (age: Age) => Number(age.slice(4));

/** Whether files that were let in for one age, with what was in them, fit what the game's page says now. */
function fits(was: Rated | undefined, game: Rated) {
  if (!was?.ageRating || !game.ageRating || old(was.ageRating) > old(game.ageRating)) return false;
  return (
    was.ageRating !== "age_18" ||
    (!!was.contentMarks.length && was.contentMarks.every(mark => mark === "none" || game.contentMarks.includes(mark)))
  );
}

export const sameRating = (a: Rated, b: Rated) =>
  a.ageRating === b.ageRating &&
  a.contentMarks.length === b.contentMarks.length &&
  a.contentMarks.every(mark => b.contentMarks.includes(mark));

/** Every version of a game that was sent, the newest first, as its maker reads them. */
export function versionsOf(
  game: Pick<MakerGame, "state" | "livePullId" | "pendingPullId" | "pendingSince" | "ageRating" | "contentMarks">,
  { sent, live }: Sent,
): Version[] {
  return sent.map(({ pullId, number, name, sentAt, goneAt, bytes, review }, i) => {
    const from = live.findIndex(one => one.pullId === pullId);
    const isLive = game.state === "live" && game.livePullId === pullId;
    const waits = !!game.pendingSince && game.pendingPullId === pullId && game.livePullId !== pullId;
    const back = i === 0 && from < 0 && review?.decision === "sent_back" && ["live", "sent_back"].includes(game.state);
    // A new age for the same files is written down as one more time, so go back to when they first took over.
    let start = from;
    while (from >= 0 && live[start + 1]?.pullId === pullId) start++;
    return {
      number,
      name,
      bytes,
      label: versionLabel(number),
      state: isLive ? "live" : waits ? "waiting" : back ? "sentBack" : from < 0 ? "unused" : "before",
      at: waits ? game.pendingSince! : back ? review.decidedAt : from < 0 ? sentAt : live[start]!.at,
      // The files were let in for one age, and 18+ ones for what is in them. A page that says less now can't have them without a new look.
      ready: game.state === "live" && !isLive && !waits && !goneAt && fits(live[from], game),
      fixes: back ? review.parts : [],
    };
  });
}
