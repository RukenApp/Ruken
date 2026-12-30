// Who changed what in a game, written down with the change itself, so an Owner can see it and undo it (slice 4b). A line that players don't
// have yet is written again while the same person goes on with it. Once it is out, sent by an Owner or changed by someone else, it stays.
import { contentFrom, type ContentAnswers } from "./content.ts";
import { playsOnFromControls } from "./fields.ts";
import { clearedHeld, hasChanges, mergedAnswers, withoutHeld, type HeldAnswers } from "./held.ts";
import type { ChangeKind } from "./history-rows.ts";
import type { Age, Mark } from "./page.ts";
import type { Changes, MakerGame } from "./ports.ts";

/** How long a line is kept. */
export const HISTORY_DAYS = 365;

interface Said {
  name: string;
  one_line: string | null;
  about: string | null;
  kind: Pick<MakerGame, "genres" | "moods">;
  facts: Pick<MakerGame, "controls" | "playerModes" | "serverAreas" | "languages" | "playsOffline" | "goodToKnow">;
  other_websites: string[];
  files: Pick<MakerGame, "repoFullName" | "repoBranch" | "repoFolder" | "zipName" | "madeWith">;
  age_rating: {
    contentAnswers: ContentAnswers | null;
    contentNote: string | null;
    ageRating: Age | null;
    contentMarks: Mark[];
  };
  release: string | null;
  page_look: unknown;
}
export type SaidKind = keyof Said;

/** What a game says now: with what waits in it, unless `clearedHeld` was put over that. */
function saidIn(game: MakerGame): Said {
  const now = { ...game, ...mergedAnswers(game) },
    answers = { ...(now.contentAnswers as Record<string, unknown> | null) };
  // It says when the game comes out, which is a line of its own.
  delete answers.rightAway;
  return {
    name: now.name,
    one_line: now.oneLine,
    about: now.about,
    kind: { genres: now.genres, moods: now.moods },
    facts: {
      controls: now.controls,
      playerModes: now.playerModes,
      serverAreas: now.serverAreas,
      languages: now.languages,
      playsOffline: now.playsOffline,
      goodToKnow: now.goodToKnow,
    },
    other_websites: now.connectHosts,
    files: {
      repoFullName: now.repoFullName,
      repoBranch: now.repoBranch,
      repoFolder: now.repoFolder,
      zipName: now.zipName,
      madeWith: now.madeWith,
    },
    age_rating: {
      contentAnswers: Object.keys(answers).length ? (answers as ContentAnswers) : null,
      contentNote: now.contentNote,
      ageRating: now.ageRating,
      contentMarks: now.contentMarks,
    },
    release: now.releasedAt?.toISOString() ?? null,
    page_look: now.look ?? null,
  };
}

/** The same whatever order the database gives the parts in. */
const written = (value: unknown) =>
  JSON.stringify(value ?? null, (_, part: unknown) =>
    part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  );
export const same = (a: unknown, b: unknown) => written(a) === written(b);

export interface Line {
  what: ChangeKind;
  subjectId?: string;
  subject?: string;
  before?: unknown;
  after?: unknown;
  /** Players had what it was before. */
  wasOut?: boolean;
  /** Players have it at once. */
  out?: boolean;
  undoesId?: number;
}
const UPLOADS: readonly ChangeKind[] = ["clips", "pictures", "updates"];
/** What differs in a game after one thing was done to it, and in `back` the parts where what waited was taken back. `threw` says that the clips, pictures and news that waited were thrown away with it. */
export function linesOfGame(
  was: MakerGame,
  now: MakerGame,
  { threw = false, undoesId }: { threw?: boolean; undoesId?: number } = {},
) {
  const [said, says, had, has] = [
    saidIn(was),
    saidIn(now),
    saidIn({ ...was, ...clearedHeld }),
    saidIn({ ...now, ...clearedHeld }),
  ];
  const live = was.state === "live",
    back = new Array<ChangeKind>(...(threw && live ? UPLOADS : [])),
    lines: Line[] = [];
  for (const what of Object.keys(said) as SaidKind[]) {
    if (same(said[what], says[what])) continue;
    const shown = same(says[what], has[what]);
    if (live && !undoesId && shown && same(had[what], has[what])) back.push(what);
    else
      lines.push({
        what,
        before: said[what],
        after: says[what],
        wasOut: live && same(said[what], had[what]),
        out: live && now.state === "live" && shown,
        undoesId,
      });
  }
  const [old, next] = [was.heldBannerKey ?? was.bannerKey, now.heldBannerKey ?? now.bannerKey];
  if (old !== next) {
    if (live && next === now.bannerKey && was.bannerKey === now.bannerKey) back.push("banner");
    else lines.push({ what: "banner", after: !!next, out: live && !now.heldBannerKey });
  }
  if (was.state !== now.state && ["live", "taken_off", "thrown_away"].includes(now.state))
    lines.push({ what: "state", before: was.state, after: now.state, out: true });
  return { lines, back };
}

export type ThingKind = "updates" | "extra" | "achievement";
/** One update, extra or achievement: what it says now, with a change that waits, and what players have of it. */
export interface Thing {
  id: string;
  name: string;
  said: Record<string, unknown>;
  out: Record<string, unknown> | null;
}
/** The same for a game's updates, extras or achievements, by the ids of what was taken back. Whether one is `off` is a line of its own, as it happens at once. */
export function linesOfThings(what: ThingKind, was: readonly Thing[], now: readonly Thing[], undoesId?: number) {
  const lines: Line[] = [],
    back: string[] = [];
  for (const id of new Set([...was, ...now].map(thing => thing.id))) {
    const old = was.find(thing => thing.id === id),
      next = now.find(thing => thing.id === id),
      about = { what, subjectId: id, subject: (next ?? old)!.name, undoesId };
    if (!old) lines.push({ ...about, before: null, after: next!.said });
    else if (!next) lines.push({ ...about, before: old.said, after: null, out: !!old.out });
    else {
      const [before, after, had, out] = [old.said, next.said, old.out, next.out].map(notOff),
        [wasOff, isOff] = [old.said.off, next.said.off];
      if (wasOff !== isOff)
        lines.push({ ...about, before: { off: wasOff }, after: { off: isOff }, wasOut: true, out: true });
      if (same(before, after)) continue;
      const shown = !!next.out && same(after, out);
      if (shown && !undoesId && same(had, out)) back.push(id);
      else lines.push({ ...about, before, after, wasOut: !!old.out && same(before, had), out: shown });
    }
  }
  return { lines, back };
}
function notOff(said: Record<string, unknown> | null) {
  const rest = { ...said };
  delete rest.off;
  return rest;
}

/** What an undo looks at. */
export interface Undoing {
  id: number;
  what: ChangeKind;
  subjectId: string | null;
  before: unknown;
  after: unknown;
  wasOut: boolean;
  outAt: Date | null;
  undoneAt: Date | null;
  isUndo: boolean;
}

/** The parts of a game's page that an Owner can put back. Files and websites need new files, and a day can be past. */
const PUT_BACK = ["name", "one_line", "about", "kind", "facts", "age_rating", "page_look"] as const;
type PutBack = (typeof PUT_BACK)[number];
const putsBack = (what: ChangeKind): what is PutBack => (PUT_BACK as readonly string[]).includes(what);
/** An answer that was never given. Going back to it would leave a hole in the game's page. */
function blank(what: PutBack, value: unknown) {
  // The page's own look before anybody picked one.
  if (what === "page_look") return false;
  if (!value) return true;
  if (what === "kind") return !Object.values(value).flat().length;
  if (what === "facts")
    return !(value as Said["facts"]).playerModes.length || (value as Said["facts"]).playsOffline === null;
  return (
    what === "age_rating" && !((value as Said["age_rating"]).contentAnswers && (value as Said["age_rating"]).ageRating)
  );
}
/** Whether a line has something to go back to. Whether that still fits is asked under the game's lock. */
export function hasUndo({
  what,
  before,
  after,
  undoneAt,
  isUndo,
}: Pick<Undoing, "what" | "before" | "after" | "undoneAt" | "isUndo">) {
  if (undoneAt || isUndo) return false;
  if (putsBack(what)) return !blank(what, before);
  const [old, now] = [before, after] as (Record<string, unknown> | null)[];
  // A new one is deleted where it is, and one that was deleted is gone. A retired achievement stays retired, and the file of a picture that was
  // taken out can be gone.
  return (
    ["updates", "extra", "achievement"].includes(what) &&
    !!old &&
    !!now &&
    !(what === "achievement" && "off" in now) &&
    old.picture === now.picture
  );
}
/** Going back shows at once: players had it before, and a person at Ruken had looked at it, but for a page's colours, which nobody checks. An age is always looked at again. */
export const undoneAtOnce = ({ what, wasOut, outAt }: Pick<Undoing, "what" | "wasOut" | "outAt">, live: boolean) =>
  live && (what === "page_look" || (!!outAt && wasOut && what !== "age_rating"));

/** What to save so a part says again what it said before this line. Null when the game says something else by now. */
export function backTo(game: MakerGame, line: Undoing, at: Date): { data: Changes; atOnce: boolean } | null {
  const { what, before } = line;
  if (!putsBack(what) || !hasUndo(line) || !same(saidIn(game)[what], line.after)) return null;
  const live = game.state === "live",
    toFix = game.toFix.filter(part => part !== what && !(what === "facts" && part === "plays_on"));
  const changedAt = new Date(Math.max(+at, Number(game.changedAt) + 1));
  const rating = before as unknown as Said["age_rating"],
    facts = before as unknown as Said["facts"];
  const columns = {
    name: { name: before },
    one_line: { oneLine: before },
    about: { about: before },
    kind: before,
    facts: { ...facts, ...(live && { playsOn: playsOnFromControls(facts?.controls ?? []) }) },
    age_rating: {
      ...rating,
      ...(!live &&
        game.state === "draft" &&
        game.releaseAnswered &&
        !game.releasedAt && { contentAnswers: { ...rating?.contentAnswers, rightAway: true } }),
    },
    page_look: { look: before },
  }[what] as Changes;
  if (!live) return { data: { ...columns, toFix, changedAt }, atOnce: false };
  const rest = withoutHeld(game, what),
    clean = { toFix, changedAt };
  const left = { ...game, ...rest };
  // What a check was asked for is gone, so nobody has to look.
  const idle = game.pendingSince && !hasChanges(left) ? { pendingPullId: null, pendingSince: null, toFix: [] } : {};
  if (undoneAtOnce(line, true))
    return {
      data: { ...columns, ...rest, ...(game.pendingSince || game.heldAnswers?.[what] ? { ...clean, ...idle } : {}) },
      atOnce: true,
    };
  if (same(saidIn({ ...game, ...clearedHeld })[what], before))
    return { data: { ...rest, ...clean, ...idle }, atOnce: true };
  const held = (
    what === "age_rating" ? { contentAnswers: rating.contentAnswers, contentNote: rating.contentNote ?? "" } : before
  ) as never;
  const age = what === "age_rating" ? contentFrom(rating.contentAnswers, rating.contentNote ?? "") : null;
  return {
    data: {
      heldAnswers: { ...game.heldAnswers, [what]: held } as HeldAnswers,
      ...clean,
      ...(age && { heldAgeRating: age.ageRating, heldContentMarks: age.contentMarks }),
    },
    atOnce: false,
  };
}
