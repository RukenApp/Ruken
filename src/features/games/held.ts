import type { Age, Mark } from "./page.ts";
import type { ContentAnswers } from "./content.ts";
import type { factsFrom, filesFrom } from "./fields.ts";
import type { Look } from "./game-theme.ts";
import type { kindsFrom } from "./kinds.ts";

export type HeldAnswers = {
  name?: string;
  one_line?: string;
  about?: string;
  kind?: ReturnType<typeof kindsFrom>;
  /** `playsOffline` is null while a game from before that question still needs its answer. */
  facts?: Omit<ReturnType<typeof factsFrom>, "playsOffline"> & { playsOffline: boolean | null };
  files?: Omit<ReturnType<typeof filesFrom>, "connectHosts">;
  other_websites?: string[];
  age_rating?: { contentAnswers: ContentAnswers; contentNote: string };
  release?: string | null;
  /** How the page looks. An Owner's pick shows at once, so only what someone who can edit picked waits. */
  page_look?: Look;
};

export interface Held {
  heldAnswers: HeldAnswers | null;
  heldAgeRating: Age | null;
  heldContentMarks: Mark[];
  heldBannerKey: string | null;
}

export const clearedHeld: Held = { heldAnswers: null, heldAgeRating: null, heldContentMarks: [], heldBannerKey: null };

/** Whether a live game has something that players don't have yet. */
export const hasChanges = (game: Held & { hasHeldMedia: boolean; pendingPullId: string | null; livePullId: string | null }) =>
  !!(game.heldAnswers || game.heldAgeRating || game.heldBannerKey || game.hasHeldMedia ||
    (game.pendingPullId && game.pendingPullId !== game.livePullId));

export function mergedAnswers(game: Held) {
  const held = game.heldAnswers ?? {};
  return {
    ...(held.name !== undefined && { name: held.name }),
    ...(held.one_line !== undefined && { oneLine: held.one_line }),
    ...(held.about !== undefined && { about: held.about }),
    ...held.kind, ...held.facts, ...held.files,
    ...(held.other_websites && { connectHosts: held.other_websites }),
    ...held.age_rating,
    ...(game.heldAgeRating && { ageRating: game.heldAgeRating, contentMarks: game.heldContentMarks }),
    ...(held.release !== undefined && { releasedAt: held.release === null ? null : new Date(held.release) }),
    ...(held.page_look && { look: held.page_look }),
    ...(game.heldBannerKey && { bannerKey: game.heldBannerKey }),
  };
}

export function withoutHeld(game: Held, part: keyof HeldAnswers) {
  const heldAnswers = { ...game.heldAnswers };
  delete heldAnswers[part];
  return {
    heldAnswers: Object.keys(heldAnswers).length ? heldAnswers : null,
    ...(part === "age_rating" && { heldAgeRating: null, heldContentMarks: [] }),
  };
}
