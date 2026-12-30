import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { ladderFolderOf, lookIn, type Part } from "../games/games.ts";
import type { checksRepository } from "./repository.ts";
import { lapsed } from "./decision-day.ts";

const words = pickMakerWords("en").checks;
export type Case = NonNullable<Awaited<ReturnType<ReturnType<typeof checksRepository>["game"]>>>;

export function standing(
  game: Pick<Case, "state" | "pendingSince" | "changedAt" | "pendingPullId" | "livePullId" | "reviews">,
) {
  const held = game.reviews.find(r => r.goesOutOn && !r.outcome && !lapsed(r, game));
  const back =
    !!game.livePullId ||
    game.reviews.some(r => r.decision === "accepted" && (!r.goesOutOn || r.outcome?.result === "applied"));
  const kind: "game" | "back" | "update" = game.state === "live" ? "update" : back ? "back" : "game";
  const decided = !held ? null : held.decision === "accepted" ? words.yes : words.back;
  return { kind, decided, day: held?.goesOutOn?.toISOString().slice(0, 10) } as const;
}

function rating(age: Case["ageRating"], marks: string[]) {
  if (!age) return null;
  const names = Object.entries(words.marks)
    .filter(([mark]) => marks.includes(mark))
    .map(([, name]) => name);
  return age.slice(4) + "+" + (names.length ? " · " + names.join(", ") : "");
}

export function heldParts(game: Case): Part[] {
  const parts = Object.keys(game.heldAnswers ?? {}) as Part[];
  if (game.heldAgeRating) parts.push("age_rating");
  if (game.heldBannerKey && !parts.includes("page_look")) parts.push("page_look");
  if (game.heldPictures.length) parts.push("pictures");
  if (game.updates.length) parts.push("updates");
  for (const clip of game.heldClips) parts.push(clip.shape === "wide" ? "wide_video" : "upright_video");
  return parts;
}

export function lookAnswer(game: Case, look: string, playedSeconds: number, origin: string) {
  const video = (clip?: Case["clips"][number]) =>
    clip?.ladder.length ? new URL("/media/" + ladderFolderOf(clip.key) + clip.ladder[0] + ".mp4", origin).href : null;
  const changes: { part: string; now: unknown; waiting: unknown }[] = [];
  for (const clip of game.heldClips) {
    const current = game.clips.find(c => c.shape === clip.shape && c.position === clip.position);
    changes.push({ part: clip.shape + "_video", now: video(current), waiting: video(clip) });
  }
  const current = rating(game.ageRating, game.contentMarks);
  if (game.heldAgeRating)
    changes.push({ part: "age_rating", now: current, waiting: rating(game.heldAgeRating, game.heldContentMarks) });
  const videoOrRating = changes.length > 0;
  const live: Record<string, unknown> = {
    name: game.name,
    one_line: game.oneLine,
    about: game.about,
    release: game.releasedAt,
    kind: { genres: game.genres, moods: game.moods },
    other_websites: game.connectHosts,
    facts: {
      controls: game.controls,
      playerModes: game.playerModes,
      languages: game.languages,
      playsOffline: game.playsOffline,
      serverAreas: game.serverAreas,
      goodToKnow: game.goodToKnow,
    },
  };
  for (const [part, waiting] of Object.entries(game.heldAnswers ?? {})) {
    if (part === "page_look") changes.push({ part, now: lookIn(game.look), waiting: lookIn(waiting) });
    else if (part !== "age_rating") changes.push({ part, now: live[part] ?? null, waiting });
  }
  const media = (key: string) => new URL("/media/" + key, origin).href;
  if (game.heldBannerKey)
    changes.push({
      part: "page_look",
      now: game.bannerKey && media(game.bannerKey),
      waiting: media(game.heldBannerKey),
    });
  for (const picture of game.heldPictures) {
    const old = game.pictures.find(p => p.position === picture.position);
    changes.push({ part: "pictures", now: old ? media(old.key) : null, waiting: media(picture.key) });
  }
  for (const update of game.updates)
    changes.push({ part: "updates", now: update.waiting ? null : update.title, waiting: update });
  const { kind, decided } = standing(game);
  const pull = game.pendingPull!;
  return {
    says: [words.look, videoOrRating && words.video, game.changedAt && words.seen].filter(Boolean).join(" "),
    game: game.slug,
    name: game.name,
    kind,
    decided,
    look,
    uprightVideo: video(game.clips.find(c => c.shape === "upright")),
    wideVideo: video(game.clips.find(c => c.shape === "wide")),
    oneLine: game.oneLine,
    rating: current,
    websites: words.sites(pull.connectHosts),
    files: words.files(pull.fileCount, Math.ceil(Number(pull.totalBytes) / 1_000_000)),
    playedSeconds,
    ...(changes.length && { changes }),
    ...(game.changedAt && { seen: game.changedAt.toISOString() }),
  };
}
