import { makerWords, partTitle } from "../../../../features/checks/checks.ts";
import {
  addedTo,
  contentFrom,
  counterOf,
  firstUnanswered,
  GameError,
  hasFiles,
  holdsUp,
  isAnswered,
  isOtherRating,
  mergedAnswers,
  QUESTIONS,
  v1MakerGames,
  liveSendOf,
  slugProblem,
  type HeldAnswers,
  type QuestionId,
} from "../../../../features/games/games.ts";

type Game = Awaited<ReturnType<typeof v1MakerGames>>[number];

const states = {
  draft: "Not sent yet",
  waiting: "Waiting for review",
  live: "Live",
  sent_back: "Sent back",
  taken_off: "Taken off Ruken",
  taken_down: "Taken down",
  thrown_away: "Thrown away",
};

function answers(game: Game) {
  const live = game.state === "live";
  const { rightAway, ...content } = (game.contentAnswers ?? {}) as Record<string, unknown>;
  return {
    contentAnswers: Object.keys(content).length ? content : null,
    releaseAnswered: !!rightAway || !!game.releasedAt || game.state !== "draft",
    hasFiles: hasFiles(game, game.pulls.length > 0),
    encodedClips: game._count.clips + (live ? game._count.heldClips : 0),
    pictures: game.pictures.length + (live ? addedTo(game.pictures, game.heldPictures) : 0),
  };
}

/**
 * What is still to answer, each by the name `ruken set` has for it. A game's answers that wait count as given. A live game lists only what
 * holds up what waits in it, or with `all` what new files need too, which `newFilesNeed` says apart.
 */
function stillToAnswer(game: Game, all = game.state !== "live") {
  const merged = {
    ...game,
    ...mergedAnswers({ ...game, heldAnswers: game.heldAnswers as HeldAnswers | null, heldBannerKey: null }),
  };
  const now = { ...merged, ...answers(merged) };
  const from = now.repoFullName || now.zipName;
  const names = {
    // A game from before that question has its files, and only that is left to say.
    files: [
      ...(from && !now.madeWith ? ["madeWith"] : []),
      ...(!from || (!now.hasFiles && now.madeWith) || now.pullProblem ? ["files"] : []),
    ],
    facts: [...(now.playerModes.length ? [] : ["players"]), ...(now.playsOffline === null ? ["offline"] : [])],
    clips: [...(now.encodedClips ? [] : ["upright"]), ...(now.pictures < 3 ? ["pictures"] : [])],
    "whats-in": ["content"],
    when: ["release"],
  };
  // A rating they set by itself can say something else than their answers do.
  const off =
    game.heldAgeRating &&
    now.contentAnswers &&
    isOtherRating(game, contentFrom(now.contentAnswers, now.contentNote ?? ""));
  const left = QUESTIONS.filter(question => !isAnswered(question, now) || (question === "whats-in" && off));
  const named = (question: QuestionId) => (question in names ? names[question as keyof typeof names] : [question]);
  const missing = left
      .filter(
        question =>
          all ||
          holdsUp(question, {
            ...game,
            heldAnswers: game.heldAnswers as HeldAnswers | null,
            encodedClips: now.encodedClips,
          }),
      )
      .flatMap(named),
    every = left.flatMap(named);
  return {
    next: missing[0] ?? every[0] ?? null,
    missing,
    newFilesNeed: every.filter(one => !missing.includes(one)),
    named,
  };
}

/** An answer to a send that stopped at a question: which one that is, as the command line calls it. */
export async function unanswered(slug: string, userId: string, stopped: GameError["question"]) {
  const { missing, named } = stillToAnswer(await readGame(slug, userId), true);
  const [question] = [...QUESTIONS.filter(one => one === stopped).flatMap(named), ...missing];
  return question ? { question } : {};
}

function rating(age: Game["ageRating"], marks: Game["contentMarks"]) {
  if (!age) return null;
  const names = { sex_or_nudity: "Sex or nudity", gore: "Gore", drugs: "Drugs", none: "" };
  const labels = (Object.keys(names) as Game["contentMarks"]).filter(key => marks.includes(key) && names[key]);
  return age.slice(4) + "+" + (labels.length ? " · " + labels.map(key => names[key]).join(", ") : "");
}

export function liveSend(game: Game) {
  return liveSendOf({
    hasPending: !!game.pendingSince,
    sentBackLast: game.reviews[0]?.decision === "sent_back",
    pullProblem: game.pullProblem,
    toFix: game.toFix.map(part => ({ part })),
  });
}

function listWords(game: Game) {
  if (game.state === "draft") {
    const question = firstUnanswered({ ...game, ...answers(game) });
    const number = question && counterOf(question).n;
    return number ? `Not finished. Go on from question ${number}.` : "Ready to send.";
  }
  if (game.state === "live") {
    if (game.pendingSince) return "Live. Your update is waiting for review";
    if (game.toFix.length) return "Live. Your update was sent back. See what to fix.";
    if (liveSend(game) === "again") return "Live. Your update is fixed. Send it again.";
  }
  if (game.state === "sent_back") return game.toFix.length ? "Sent back. See what to fix." : "Fixed. Send it again.";
  if (game.state === "taken_down") return "Taken down. See why.";
  return states[game.state];
}

export async function gameList(userId: string) {
  return (await v1MakerGames(userId)).map(row => ({ game: row.slug, name: row.name, words: listWords(row) }));
}

export function gameSlug(slug: string | undefined) {
  if (!slug || slugProblem(slug)) throw new GameError("We can't find that game.", 404);
  return slug;
}

export async function readGame(slug: string | undefined, userId: string) {
  const [game] = await v1MakerGames(userId, gameSlug(slug));
  if (!game) throw new GameError("We can't find that game.", 404);
  return game;
}

export function gameView(game: Game) {
  const video = (shape: "upright" | "wide") => {
    const held = game.heldClips.find(row => row.shape === shape);
    const clip = held ?? game.clips.find(row => row.shape === shape);
    return { added: !!clip, bytes: clip?.bytes ?? null, waitsForReview: !!held };
  };
  const held = game.heldAnswers as HeldAnswers | null;
  const saved = answers(game);
  const facts = held?.facts ?? game;
  const kind = held?.kind ?? game;
  const waitsForReview = !!game.pendingSince,
    { next, missing, newFilesNeed } = stillToAnswer(game);
  const reason = waitsForReview ? null : game.stateReason;
  let words = states[game.state];
  if (game.state === "live") {
    if (waitsForReview) words = "Live. Your update is waiting for review";
    else if (reason || game.toFix.length) words = "Live. Your update was sent back";
  }
  const toFix = game.toFix.map(part => {
    const fix = game.reviews[0]?.parts.find(row => row.part === part);
    const note = fix?.note ?? null;
    return {
      part,
      title: partTitle(part, game.name),
      words: fix ? makerWords(part, fix.reason, note, game.name) : "",
      note,
    };
  });
  return {
    address: game.slug,
    about: held?.about ?? game.about,
    kind: [...kind.genres, ...kind.moods],
    plays: facts.controls,
    players: facts.playerModes,
    servers: facts.serverAreas,
    languages: facts.languages,
    offline: facts.playsOffline,
    alsoTrue: facts.goodToKnow,
    madeWith: held?.files?.madeWith ?? game.madeWith,
    content: held?.age_rating?.contentAnswers ?? saved.contentAnswers,
    note: held?.age_rating?.contentNote ?? game.contentNote,
    release: held?.release !== undefined ? held.release : game.releasedAt,
    releaseAnswered: saved.releaseAnswered,
    game: game.slug,
    name: game.name,
    state: game.state,
    words: reason ? words + ": " + reason : words,
    reason,
    oneLine: game.oneLine,
    ageRating: game.ageRating,
    rating: rating(game.ageRating, game.contentMarks),
    heldRating: rating(game.heldAgeRating, game.heldContentMarks),
    contentMarks: game.contentMarks,
    heldAgeRating: game.heldAgeRating,
    heldContentMarks: game.heldContentMarks,
    playerCount: game.showsPlayerCount,
    files: { repo: game.repoFullName, zip: game.zipName, branch: game.repoBranch, folder: game.repoFolder },
    websites: game.connectHosts,
    pullProblem: game.pullProblem,
    videos: { upright: video("upright"), wide: video("wide") },
    waitsForReview,
    next,
    missing,
    newFilesNeed,
    toFix,
  };
}
