import { offNow } from "../../lib/hidden.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { readLook } from "./look.ts";
import { PICTURE_MAX_BYTES, storePicture } from "./pictures.ts";
import { randomKey, uploadBytes } from "./media.ts";
import { recordClips } from "./clips.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickVersionWords } from "../../lib/words/versions/index.ts";
import { isAdultOn, quietTeam } from "../accounts/accounts.ts";
import { hasAgreed, recordAgreement } from "./agreement.ts";
import { contentFrom, isOtherRating } from "./content.ts";
import {
  aboutProblem,
  factFields,
  factsFrom,
  hasFiles,
  AGAIN_MS,
  MADE_WITH,
  filesFrom,
  freeSlug,
  GameError,
  nameProblem,
  oneLineProblem,
  playsOnFromControls,
  slugOf,
  text,
  websites,
} from "./fields.ts";
import { clearedHeld, hasChanges, holdsUp, mergedAnswers, withoutHeld, type HeldAnswers } from "./held.ts";
import { backTo } from "./history.ts";
import { kindsFrom } from "./kinds.ts";
import { canPutBack } from "./live-send.ts";
import { forOwner, ownGameOr404 } from "./own-game.ts";
import type { Changes, GamesRepository, GameStore, Hand, MakerGame, State } from "./ports.ts";
import { firstUnanswered, isAnswered, QUESTIONS, type Part } from "./questions.ts";
import { releaseAt } from "./release.ts";
import { gamesRepository, ladderRepository, mayEditNow, type StillOpen } from "./repository.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { pickHistoryWords } from "../../lib/words/history/index.ts";
import { deleteRemoved } from "./undo.ts";
import { sameRating, versionsOf } from "./versions.ts";

const words = inAsked(pickMakerWords),
  changesWords = inAsked(language => pickChangesWords(language).wrong);
/** The most letters an Owner writes when they send a change back. */
const BACK_MAX = 300;
/** Why an Owner sends a change back, as it is kept: empty from a team that sends no notes, for `noteIn` to read. */
export async function whyBack(said: unknown, studioId: string) {
  if (await quietTeam(studioId)) return "";
  const why = text(said).trim();
  if (!why) throw new GameError(changesWords.why);
  if ([...why].length > BACK_MAX) throw new GameError(changesWords.long);
  return why;
}

/** The most games one maker has at once. It only stops a script: nobody makes that many by hand. */
export const MAX_GAMES = 100;

const w = inAsked(language => pickMakerWords(language).questions);
/** What a game keeps is in English, for whoever reads it later (`refusalFor`). */
const NO_PULL = pickMakerWords("en").questions.noPull;
const now = (clock: Clock) => new Date(clock.epochMs());
const changed = (game: MakerGame, clock: Clock) => new Date(Math.max(clock.epochMs(), Number(game.changedAt) + 1));

function check(problem: string | undefined) {
  if (problem) throw new GameError(problem);
}

async function address(store: GameStore, name: string, requested?: unknown, current?: string) {
  check(nameProblem(name));
  const slug = requested === undefined ? (current ?? slugOf(name) ?? "game") : text(requested);
  if (current === slug) return slug;
  const other = await freeSlug(slug, store.taken);
  if (other !== slug) throw new GameError(w.taken(slug, other), 409, "name", other);
  return slug;
}

function checkClips(game: MakerGame) {
  if (!game.clipCount) throw new GameError(w.noClip, 400, "clips");
  if (!game.encodedClips) throw new GameError(w.encoding, 400, "clips");
  if (game.pictures < 3) throw new GameError(w.pictures, 400, "clips");
}

function checkFiles(game: MakerGame) {
  if (game.pullProblem) throw new GameError(w.refusedPull, 400, "files");
  if (!game.newestPullId) throw new GameError(w.noPull, 400, "files");
}

/** The parts of a game that hold its files, which are an Owner's to change. */
const OWNERS_PARTS: readonly string[] = ["files", "other_websites"];

/** When nothing waits in a live game any more, nobody has to say yes to it. */
async function settle(store: GameStore, game: MakerGame) {
  if (game.state !== "live" || hasChanges(game)) return;
  await store.dropAsk(game.id);
  await store.uncredit(game.id);
}

/** What someone answers one question with. */
interface Answering {
  store: GameStore;
  game: MakerGame;
  body: Record<string, unknown>;
  clock: Clock;
}
/** The answer, which waits when the game is live, and what is saved with it at once. */
interface Answered {
  held: HeldAnswers;
  data?: Changes;
}

/** Reads the answer to each question. */
const READS: Record<string, (asking: Answering) => Answered | Promise<Answered>> = {
  async name({ store, game, body }) {
    const name = text(body.name).trim();
    if (game.state !== "draft" && body.slug !== undefined && body.slug !== game.slug) throw new GameError(w.fixed);
    return { held: { name }, data: { slug: await address(store, name, body.slug, game.slug) } };
  },
  line({ body }) {
    const one_line = text(body.oneLine).trim();
    check(oneLineProblem(one_line));
    return { held: { one_line } };
  },
  files({ game, body }) {
    const current = (game.state === "live" && game.heldAnswers?.files) || game;
    if (body.zip === true && !current.zipName) throw new GameError(w.noPull);
    const { connectHosts, ...files } = filesFrom(body, body.zip === true ? current.zipName : null);
    return {
      held: { files, other_websites: connectHosts },
      data: isSamePlace(files, current) ? {} : { pullProblem: NO_PULL, pendingPullId: null },
    };
  },
  websites: ({ body }) => ({ held: { other_websites: websites(body.connectHosts) } }),
  about({ body }) {
    const about = text(body.about);
    check(aboutProblem(about));
    return { held: { about } };
  },
  kind: ({ body }) => ({ held: { kind: kindsFrom(body.kind) } }),
  facts: ({ body }) => ({ held: { facts: factsFrom(body) } }),
  "whats-in"({ game, body, clock }) {
    const { contentAnswers, contentNote, ageRating, contentMarks } = contentFrom(body.contentAnswers, body.contentNote);
    if (game.pendingSince && ageRating === "age_18" && !isAdultOn(game.adultOn, clock))
      throw new GameError(words.content.adult);
    return {
      held: { age_rating: { contentAnswers, contentNote } },
      data:
        game.state === "live"
          ? { heldAgeRating: ageRating, heldContentMarks: contentMarks }
          : { ageRating, contentMarks },
    };
  },
  when: ({ body, clock }) => ({ held: { release: releaseAt(body.release, clock)?.toISOString() ?? null } }),
};

type Place = Pick<MakerGame, "repoFullName" | "repoBranch" | "repoFolder">;
const isSamePlace = (a: Place, b: Place) =>
  a.repoFullName === b.repoFullName && a.repoBranch === b.repoBranch && a.repoFolder === b.repoFolder;

/**
 * A draft needs to distinguish an explicit "Right away" from an unanswered last question. The marker lives only until send, when
 * the eight answers are written back on their own.
 */
function markRightAway(game: MakerGame, held: HeldAnswers): Changes {
  if (game.state !== "draft" || (held.release === undefined && !held.age_rating)) return {};
  const rightAway = held.release === null || (held.release === undefined && game.releaseAnswered && !game.releasedAt),
    answers = held.age_rating?.contentAnswers ?? game.contentAnswers;
  if (!answers) return { contentAnswers: rightAway ? { rightAway } : null };
  const { contentAnswers } = contentFrom(answers);
  return { contentAnswers: rightAway ? { ...contentAnswers, rightAway } : contentAnswers };
}

/** New files, or a copy for new websites, would take the place of what waits, so they need every answer before anything is touched. */
function staysSent(game: MakerGame, held: HeldAnswers, data: Changes, clock: Clock) {
  if (game.state !== "live" || !game.pendingSince) return;
  const was = { ...game, ...mergedAnswers(game) },
    next = { ...was, ...held.files, connectHosts: held.other_websites ?? was.connectHosts };
  if (!isSamePlace(next, was) || next.connectHosts.join() !== was.connectHosts.join())
    mustBeWhole({ ...game, ...data } as MakerGame, clock);
}

async function answer(store: GameStore, game: MakerGame, body: Record<string, unknown>, clock: Clock) {
  if (game.state === "taken_down") throw new GameError(w.locked);
  const { question } = body;
  if (question === "clips") {
    checkClips(game);
    return { slug: game.slug };
  }
  if (typeof question !== "string" || !Object.hasOwn(READS, question)) throw new GameError(w.invalid);
  const changedAt = changed(game, clock),
    { held, data: atOnce } = await READS[question]!({ store, game, body, clock });
  const parts = Object.keys(held) as Part[],
    fixed: Part[] = held.facts ? [...parts, "plays_on"] : parts;
  if (fixed.some(part => OWNERS_PARTS.includes(part))) forOwner(game);
  const data: Changes = {
    changedAt,
    ...atOnce,
    ...(game.state === "live"
      ? { heldAnswers: { ...game.heldAnswers, ...held } }
      : { ...mergedAnswers({ ...clearedHeld, heldAnswers: held }), ...markRightAway(game, held) }),
    toFix: game.toFix.filter(part => !fixed.includes(part) || part === "files"),
  };
  staysSent(game, held, data, clock);
  await store.save(game.id, data);
  await store.credit(game.id, parts, now(clock));
  return { slug: data.slug ?? game.slug };
}

/** The age and marks a maker says their game has. What isn't sent stays as it was. */
function ratingFrom(
  game: MakerGame,
  age: MakerGame["ageRating"] | undefined,
  marks: MakerGame["contentMarks"] | undefined,
  clock: Clock,
): Pick<MakerGame, "contentMarks"> & { ageRating: NonNullable<MakerGame["ageRating"]> } {
  const current = game.heldAgeRating ?? game.ageRating,
    ageRating = age ?? current;
  if (!age && current !== "age_18") throw new GameError("This question is only for games that are 18+.");
  if (!ageRating) throw new GameError(w.invalid);
  if (ageRating !== "age_18") return { ageRating, contentMarks: [] };
  const selected = marks ?? (game.heldAgeRating ? game.heldContentMarks : game.contentMarks);
  if (!selected.length && (marks || game.state !== "draft"))
    throw new GameError("Choose at least one, or None of these.", 400, "marks");
  if (game.pendingSince && !isAdultOn(game.adultOn, clock)) throw new GameError(words.content.adult);
  return { ageRating, contentMarks: selected.includes("none") ? ["none"] : [...new Set(selected)] };
}

/** What is left to fix once the look of its page is new. */
const withoutLook = (game: MakerGame) => game.toFix.filter(part => part !== "page_look");

/** An Owner's pick of colours shows at once. What someone who can edit picks waits for an Owner, and so does their picture. */
function lookSaved(game: MakerGame, look: ReturnType<typeof readLook>, clock: Clock): Changes {
  const clean = { changedAt: changed(game, clock), toFix: withoutLook(game) };
  if (game.hand?.edits) return { heldAnswers: { ...game.heldAnswers, page_look: look }, ...clean };
  return {
    look,
    ...(game.heldAnswers?.page_look && { heldAnswers: withoutHeld(game, "page_look").heldAnswers, ...clean }),
  };
}

/**
 * Whether a new banner waits for the rest instead of going to a person now. A check takes all that waits in a game. In a studio the
 * rest waits for an Owner who looked at it, and this waits with it. Facts that are only half answered wait too, until the maker sends
 * them with the rest. So do new files while an answer is missing.
 */
function bannerWaits(game: MakerGame, clock: Clock) {
  if (game.hand?.edits) return true;
  if (game.pendingSince) return false;
  return (
    (!!game.hand && !game.hand.own && hasChanges(game)) ||
    isHalf(game.heldAnswers?.facts) ||
    (hasNewFiles(game) && !isWhole({ ...game, changedAt: changed(game, clock), toFix: withoutLook(game) }, clock))
  );
}
const bannerSaved = (game: MakerGame, key: string, waits: boolean, clock: Clock): Changes => ({
  heldBannerKey: key,
  changedAt: changed(game, clock),
  toFix: withoutLook(game),
  ...(!waits && {
    pendingSince: game.pendingSince ?? now(clock),
    pendingPullId: game.pendingPullId ?? game.livePullId,
  }),
});

/**
 * Looks whether a game is whole, so it can go to a person. Answers what is written down with it as it goes. A live game needs only what
 * holds up its changes, or with `all` every answer.
 */
function whole(game: MakerGame, clock: Clock, live: boolean, all = !live) {
  const preview = { ...game, ...mergedAnswers(game) };
  // Only a live game's yes puts its waiting clips and pictures where players see them.
  if (live) {
    preview.clipCount += game.heldClipCount ?? 0;
    preview.encodedClips += game.heldEncodedClips ?? 0;
    preview.pictures += game.addedPictures ?? 0;
  }
  preview.hasFiles = hasFiles(preview, !!preview.newestPullId);
  const missing = all
    ? firstUnanswered(preview)
    : QUESTIONS.find(question => !isAnswered(question, preview) && holdsUp(question, preview));
  if (missing === "files") checkFiles(game);
  if (missing === "clips") checkClips(preview);
  if (missing) throw new GameError(w.unfinished, 400, missing);
  check(nameProblem(preview.name));
  if (!live || game.heldAnswers?.one_line !== undefined) check(oneLineProblem(preview.oneLine!));
  // What is still blank here is something players see it without already.
  if (isAnswered("about", preview)) check(aboutProblem(preview.about!));
  if (isAnswered("kind", preview)) kindsFrom([...preview.genres, ...preview.moods]);
  if (preview.madeWith) filesFrom({ ...preview, repoBranch: preview.repoBranch ?? "main" }, preview.zipName);
  const facts = isAnswered("facts", preview) ? factsFrom(preview) : undefined;
  const content = isAnswered("whats-in", preview)
    ? contentFrom(preview.contentAnswers, preview.contentNote ?? "")
    : undefined;
  if (content && isOtherRating(game, content)) throw new GameError(w.unfinished, 400, "whats-in");
  if ((content ?? preview).ageRating === "age_18" && !isAdultOn(game.adultOn, clock))
    throw new GameError(words.content.adult);
  if ((content ?? preview).ageRating === "age_18" && offNow("adults")) throw new GameError(words.content.notNow);
  if (game.toFix.length) throw new GameError(w.fix);
  return { ...content, ...facts };
}

/** Stops a live game that couldn't go to a person even with new files, so they aren't copied for nothing. What was wrong with the ones before doesn't count. */
export const mustBeWhole = (game: MakerGame, clock = systemClock) =>
  void whole({ ...game, pullProblem: null, toFix: game.toFix.filter(part => part !== "files") }, clock, true, true);

/** Whether files wait in it that players don't have. */
const hasNewFiles = (game: Pick<MakerGame, "pendingPullId" | "livePullId">) =>
  !!game.pendingPullId && game.pendingPullId !== game.livePullId;

/** Whether a live game could go to a person once it has new files. */
export function isWhole(game: MakerGame, clock: Clock) {
  try {
    mustBeWhole(game, clock);
    return true;
  } catch (error) {
    if (error instanceof GameError) return false;
    throw error;
  }
}

/** New files that wait keep every answer they were sent with, so a change that takes one away is stopped. */
function staysWhole(game: MakerGame, changes: Partial<Changes>, clock: Clock) {
  const after = { ...game, ...changes } as MakerGame;
  if (game.state === "live" && after.pendingSince && hasNewFiles(after) && isWhole(game, clock))
    mustBeWhole(after, clock);
}

/** `seen` is when the game last changed as an Owner's page showed it: what was changed since isn't sent unread. */
async function send(store: GameStore, game: MakerGame, clock: Clock, live: boolean, seen?: Date | null) {
  forOwner(game);
  if (seen !== undefined && +(seen ?? 0) !== +(game.changedAt ?? 0)) throw new GameError(changesWords.changed, 409);
  if (live ? game.state !== "live" : !["draft", "sent_back", "taken_off"].includes(game.state))
    throw new GameError(w.locked);
  if (live && !hasChanges(game)) throw new GameError(w.noChanges);
  const said = whole(game, clock, live);
  if (!(await hasAgreed(store, game.makerUserId))) throw new GameError(w.agreement);
  // The files players had come back, unless newer ones landed since: those are the pending ones.
  const pendingPullId = game.pendingPullId ?? game.livePullId ?? game.newestPullId;
  if (!pendingPullId || !(await store.ownsPull(game.id, pendingPullId))) throw new GameError(w.noPull);
  await store.save(game.id, {
    pendingPullId,
    pendingSince: now(clock),
    changedAt: changed(game, clock),
    toFix: [],
    ...(!live && { state: "waiting", ...said }),
  });
  await store.dropAsk(game.id);
  // An Owner said yes to all that is in it now, so only what is changed from here on is someone's to look at.
  await store.uncredit(game.id);
  await store.versionSent(game.id, pendingPullId, now(clock));
  await store.notedSent(game, pendingPullId === game.livePullId ? null : pendingPullId, now(clock));
}

/** Sends a game that was sent back again as it is, with nothing fixed, for a person to look at. */
export const sendAsIs = (store: GameStore, game: MakerGame, clock: Clock) =>
  send(store, { ...game, toFix: [] }, clock, game.state === "live");

/**
 * What is new since a person last checked a game that leaves Ruken. A live game keeps what is new apart, and that is thrown
 * away here. Any other game's own answers are the new ones, so "Put it back" has to know that nobody looked at them.
 */
const unchecked = (game: MakerGame, clock: Clock) =>
  game.state === "live" ? null : (game.changedAt ?? (game.state === "taken_off" ? null : now(clock)));

async function leaveLive(
  store: GameStore,
  game: MakerGame,
  state: "taken_off" | "taken_down",
  reason: string | null,
  clock: Clock,
) {
  // What was changed in a game that isn't live goes nowhere, so an Owner still has it to look at once it is back.
  const keys = await store.discardHeld(game.id, game.state !== "live");
  if (game.heldBannerKey) keys.push(game.heldBannerKey);
  await store.save(game.id, {
    state,
    stateReason: reason,
    ...clearedHeld,
    changedAt: unchecked(game, clock),
    toFix: [],
    pendingPullId: null,
    pendingSince: null,
    pullProblem: null,
    playtestAsking: false,
  });
  await store.versionsUnsent(game.id);
  return keys;
}

const factKeys = {
  plays: "controls",
  players: "playerModes",
  servers: "serverAreas",
  languages: "languages",
  offline: "playsOffline",
  alsoTrue: "goodToKnow",
} as const;
type SingleField = keyof typeof factKeys | "address" | "madeWith";

/** Whether some of a game's facts still wait for an answer. */
const isHalf = (facts: HeldAnswers["facts"]) => !!facts && (!facts.playerModes.length || facts.playsOffline === null);

// Read sibling answers under the same lock as the write. A draft can answer the facts in any order.
async function changeField(store: GameStore, game: MakerGame, key: SingleField, value: unknown, clock: Clock) {
  if (game.state === "taken_down") throw new GameError(w.locked);
  if (key === "address") {
    if (game.state !== "draft") throw new GameError(w.fixed);
    return answer(store, game, { question: "name", name: game.name, slug: value }, clock);
  }
  const current = { ...game, ...mergedAnswers(game) };
  if (key === "madeWith") {
    forOwner(game);
    const madeWith = text(value);
    if (!MADE_WITH.includes(madeWith)) throw new GameError(w.engine);
    if (game.state === "draft" && !current.repoFullName && !current.zipName)
      return store.save(game.id, { madeWith, changedAt: changed(game, clock) });
    return answer(store, game, { ...current, question: "files", madeWith, zip: !!current.zipName }, clock);
  }
  if (key === "offline" ? typeof value !== "boolean" : !Array.isArray(value)) throw new GameError(w.invalid);
  const input = { ...current, [factKeys[key]]: value };
  const fields = factFields(input);
  if (key === "players" && !fields.playerModes.length) throw new GameError(w.choose);
  if (key === "players" && !fields.playerModes.includes("online")) fields.serverAreas = [];
  if (game.state === "draft") {
    await store.save(game.id, {
      ...fields,
      ...(typeof value === "boolean" && { playsOffline: value }),
      changedAt: changed(game, clock),
    });
    await store.credit(game.id, ["facts"], now(clock));
    return;
  }
  const online = fields.playerModes.includes("online"),
    { playsOffline } = input;
  if (online && !fields.serverAreas.length) throw new GameError(w.choose);
  // A game from before these questions can go live with some of them blank, so each answer is kept until the rest are in. A maker
  // switching a live game to online play can choose its servers first, too.
  const facts = { ...fields, playsOffline: typeof playsOffline === "boolean" ? playsOffline : null };
  const waits = isHalf(facts) || (key === "servers" && !online);
  if (waits && !game.pendingSince) {
    await store.save(game.id, {
      changedAt: changed(game, clock),
      ...(game.state === "live" ? { heldAnswers: { ...game.heldAnswers, facts } } : facts),
    });
    await store.credit(game.id, ["facts"], now(clock));
    return;
  }
  return answer(store, game, { ...input, question: "facts" }, clock);
}

/**
 * Stops an Owner who sends a game from where they aren't shown what is new in it, as in a terminal, while someone else's work waits there.
 */
export async function mustLook(store: Pick<GameStore, "othersWork">, game: Pick<MakerGame, "id">) {
  if (await store.othersWork(game.id)) throw new GameError(changesWords.look, 409);
}

/** The games of a studio as someone on its team works on them. Without a `hand` it is a maker with their own. */
export const gamesBy = (hand?: Hand, clock?: Clock) => createGames(gamesRepository(undefined, undefined, hand), clock);

/**
 * What is written down of a game's versions, with the one players have now. The Worker before versions writes nothing down, so
 * whatever it let in is added here. A live game keeps new answers apart, so its own say who those files were let in for.
 */
async function versionsWritten(store: GameStore, game: MakerGame, clock: Clock) {
  const sent = await store.versions(game.id),
    [last] = sent.live,
    isLive = game.state === "live";
  if (!game.livePullId) return sent;
  if (last?.pullId === game.livePullId) {
    const unknown = !last.ageRating || (last.ageRating === "age_18" && !last.contentMarks.length);
    // That Worker can let the same files in for another age, which only the review of them says.
    const review = sent.sent.find(one => one.pullId === last.pullId)?.review;
    const missed = review?.decision === "accepted" && review.decidedAt > last.at && !sameRating(last, game);
    if (!isLive || (!unknown && !missed)) return sent;
  }
  await store.versionLive(game.id, game.livePullId, now(clock), isLive ? game : { ageRating: null, contentMarks: [] });
  return store.versions(game.id);
}

export function createGames(
  repository: GamesRepository = gamesRepository(),
  clock: Clock = systemClock,
  random = () => crypto.getRandomValues(new Uint8Array(10)),
) {
  /** One thing done to a maker's own game with its row held. What differs in it after that goes into its history. */
  function own<T>(
    slug: string,
    userId: string,
    work: (store: GameStore, game: MakerGame, tx: Parameters<StillOpen>[0]) => Promise<T>,
    undoesId?: number,
  ) {
    return repository.locked(slug, userId, async (store, tx) => {
      const game = await ownGameOr404(store, slug, userId);
      mayEditNow(game);
      let after = game,
        threw = false;
      const done = await work(
        {
          ...store,
          async save(id, changes) {
            await store.save(id, changes);
            after = { ...after, ...changes } as MakerGame;
          },
          async discardHeld(id, keepWho) {
            threw = true;
            return store.discardHeld(id, keepWho);
          },
        },
        game,
        tx,
      );
      if (after !== game) await store.noted(game, after, now(clock), { threw, undoesId });
      return done;
    });
  }
  const measured = async (slug: string, userId: string, files?: FileStore) => {
    if (files) await recordClips(files, (await ownGameOr404(repository, slug, userId)).id, ladderRepository(clock));
  };
  async function submit(slug: string, userId: string, live: boolean, files?: FileStore, seen?: Date | null) {
    await measured(slug, userId, files);
    return own(slug, userId, (store, game) => send(store, game, clock, live, seen));
  }
  const justBegun = (userId: string, name: string) =>
    repository.justBegun(userId, text(name).trim(), new Date(clock.epochMs() - AGAIN_MS));
  return {
    gameForMaker: repository.gameForMaker,
    mustLook: (game: MakerGame) => mustLook(repository, game),
    /** Keeps how a game's page looks, and says whether a new picture waits to be sent with what else waits. With `stillOpen` the bytes are a new picture for it, which goes to a person once that has been asked. */
    async saveLook(
      owner: MakerGame,
      request: Request,
      files: FileStore,
      stillOpen?: StillOpen,
      keyOf = randomKey,
    ): Promise<boolean | undefined> {
      const banner = !!stillOpen;
      if (owner.state !== "live") throw new GameError(w.missing, 404);
      const bytes = await uploadBytes(
        request,
        banner ? PICTURE_MAX_BYTES : 1024,
        banner ? words.media.largePicture : () => words.look.invalid,
      );
      const input = banner ? request.headers.get("x-game-look") : new TextDecoder().decode(bytes);
      let draft: unknown;
      try {
        draft = input === null ? undefined : JSON.parse(input);
      } catch {
        throw new GameError(words.look.invalid);
      }
      const look = draft === undefined ? undefined : readLook(draft);
      let unsent = false;
      const save = (key?: string) =>
        own(owner.slug, owner.makerUserId, async (store, game, tx) => {
          if (game.id !== owner.id || game.state !== "live") throw new GameError(w.missing, 404);
          const data: Changes = look ? lookSaved(game, look, clock) : {};
          if (key) {
            const waits = bannerWaits(game, clock);
            if (!waits) {
              await stillOpen?.(tx);
              if (withoutLook(game).length || game.pullProblem || !game.livePullId) throw new GameError(w.fix);
            }
            Object.assign(data, bannerSaved(game, key, waits, clock));
          }
          await store.save(game.id, data);
          const after = { ...game, ...data };
          if (after.heldBannerKey || after.heldAnswers?.page_look)
            await store.credit(game.id, ["page_look"], now(clock));
          else await store.uncredit(game.id, ["page_look"]);
          await settle(store, after);
          unsent = !!key && !data.pendingSince && !game.pendingSince;
          return game.heldBannerKey;
        });
      if (!banner) {
        await save();
        return undefined;
      }
      const { key, old } = await storePicture(
        files,
        owner,
        bytes,
        keyOf,
        async ({ key }) => ({ key, old: await save(key) }),
        true,
      );
      if (old && old !== key) await deleteRemoved(files, [old], clock);
      return unsent || undefined;
    },
    changeField: (slug: string, userId: string, key: SingleField, value: unknown) =>
      own(slug, userId, (store, game) => changeField(store, game, key, value, clock)),
    removeBanner: (slug: string, userId: string) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (game.state !== "live") throw new GameError(w.missing, 404);
        const data: Changes = {
          bannerKey: null,
          heldBannerKey: null,
          changedAt: changed(game, clock),
          toFix: game.toFix.filter(part => part !== "page_look"),
        };
        if (game.heldBannerKey && !hasChanges({ ...game, ...data }))
          Object.assign(data, { pendingPullId: null, pendingSince: null });
        await store.save(game.id, data);
        if (!game.heldAnswers?.page_look) await store.uncredit(game.id, ["page_look"]);
        await settle(store, { ...game, ...data });
        return [game.bannerKey, game.heldBannerKey].filter((key): key is string => !!key);
      }),
    freeSlug: (slug: string) => freeSlug(slug, repository.taken),
    hasAgreed: (userId: string) => hasAgreed(repository, userId),
    recordAgreement: (userId: string) => recordAgreement(repository, clock, userId),
    /** Keeps that a game's maker said it is theirs to send. It changes nothing in the game, so a page that is open still shows the newest. */
    sayMine: (slug: string, userId: string) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (!game.mineAt) await store.save(game.id, { mineAt: now(clock) });
      }),
    /** A draft of this name that they just began: asked for again, the first answer got lost. */
    justBegun,
    async createGame(userId: string, name: string, requested?: string) {
      name = text(name).trim();
      const begun = await justBegun(userId, name);
      if (begun && begun.slug === requested) return begun;
      const slug = await address(repository, name, requested);
      if ((await repository.gameCount(userId)) >= MAX_GAMES) throw new GameError(w.tooMany(MAX_GAMES), 409);
      const publicId = Array.from(random(), b => "abcdefghijklmnopqrstuvwxyz234567"[b % 32]).join("");
      const made = await repository.create({ name, slug, makerUserId: userId, publicId });
      await repository.notedLines(
        { id: made.id, makerUserId: userId },
        [{ what: "state", after: "draft", out: true }],
        now(clock),
      );
      return made;
    },
    // A V1 rating is a declaration, never a substitute for the eight content answers.
    declareRating: (
      slug: string,
      userId: string,
      age?: NonNullable<MakerGame["ageRating"]>,
      marks?: MakerGame["contentMarks"],
    ) =>
      own(slug, userId, async (store, game) => {
        if (game.state === "taken_down") throw new GameError(w.locked);
        const rating = ratingFrom(game, age, marks, clock),
          { ageRating, contentMarks } = rating,
          live = game.state === "live",
          same = sameRating(game, rating);
        if (live && same && !game.heldAgeRating) return;
        if (!same && game.contentAnswers && (game.pendingSince || (!live && game.state !== "draft")))
          throw new GameError(w.unfinished, 400, "whats-in");
        const held = same
          ? withoutHeld(game, "age_rating")
          : { heldAgeRating: ageRating, heldContentMarks: contentMarks };
        if (live) staysWhole(game, held, clock);
        await store.save(game.id, {
          changedAt: changed(game, clock),
          toFix: game.toFix.filter(part => part !== "age_rating"),
          ...(live ? held : { ageRating, contentMarks }),
          ...(!live && !same && game.contentAnswers
            ? {
                contentAnswers: game.releaseAnswered && !game.releasedAt ? { rightAway: true } : null,
              }
            : {}),
        });
        if (!live) return store.credit(game.id, ["age_rating"], now(clock));
        if (same) await store.uncredit(game.id, ["age_rating"]);
        else await store.credit(game.id, ["age_rating"], now(clock));
        await settle(store, { ...game, ...held });
      }),
    answers: (slug: string, userId: string, input: Record<string, unknown>) =>
      own(slug, userId, (store, game) => answer(store, game, input, clock)),
    /**
     * An Owner puts one part of a game back to what it was before a line of its history. When players had that before it shows at once, and
     * else it waits with whatever else waits. Only the newest line of a part can be undone: an older one says less than what is there now.
     */
    undo: (slug: string, userId: string, id: number) =>
      own(
        slug,
        userId,
        async (store, game) => {
          forOwner(game);
          if (game.state === "taken_down") throw new GameError(w.locked);
          const found = await store.lineOf(game.id, id),
            back = found?.newest ? backTo(game, found.line, now(clock)) : null;
          if (!found || !back) throw new GameError(pickHistoryWords(asked()).wrong.newer, 409);
          const part = found.line.what as keyof HeldAnswers,
            after = { ...game, ...back.data };
          staysWhole(game, back.data, clock);
          await store.save(game.id, back.data);
          await store.undid(id, now(clock));
          if (
            part === "age_rating" &&
            game.pendingSince &&
            (after.heldAgeRating ?? after.ageRating) === "age_18" &&
            !isAdultOn(game.adultOn, clock)
          )
            throw new GameError(words.content.adult);
          if (game.state !== "live" || after.heldAnswers?.[part])
            await store.creditBack(game, found.line, part, now(clock));
          // A new banner that waits is whoever put it there's.
          else if (part !== "page_look" || !game.heldBannerKey) await store.uncredit(game.id, [part]);
          await settle(store, after as MakerGame);
          return { atOnce: back.atOnce };
        },
        id,
      ),
    sendForReview: (slug: string, userId: string, files?: FileStore, seen?: Date | null) =>
      submit(slug, userId, false, files, seen),
    sendLiveChanges: (slug: string, userId: string, files?: FileStore, seen?: Date | null) =>
      submit(slug, userId, true, files, seen),
    /** Someone who can edit asks an Owner to say yes to what they changed, once it is whole. Only an Owner can put a game back. */
    async askOwner(slug: string, userId: string, files?: FileStore) {
      await measured(slug, userId, files);
      return own(slug, userId, async (store, game) => {
        // A key that can edit is not its person's yes, and in their own games there is nobody else to ask.
        if (game.hand?.own) throw new GameError(pickHistoryWords(asked()).wrong.sendYourself, 403);
        const live = game.state === "live";
        if (!live && game.state !== "draft" && game.state !== "sent_back") throw new GameError(changesWords.owner, 403);
        if (live && !hasChanges(game)) throw new GameError(w.noChanges);
        whole(game, clock, live);
        await store.askOwner(game.id, now(clock));
      });
    },
    /** An Owner sends a change back to whoever asked, with why. What was changed stays, for them to go on with. */
    sendBackAsk: (slug: string, userId: string, said: unknown) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (!(await store.sendBackAsk(game.id, await whyBack(said, game.makerUserId), now(clock))))
          throw new GameError(changesWords.gone, 409);
        // Another Owner who has it open says yes to what one just sent back, so that is an old page now.
        await store.save(game.id, { changedAt: changed(game, clock) });
      }),
    takeOff: (slug: string, userId: string) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (game.state !== "live") throw new GameError(w.live);
        return leaveLive(store, game, "taken_off", null, clock);
      }),
    versions: async (slug: string, userId: string) => {
      const game = await ownGameOr404(repository, slug, userId);
      const sent = await repository.versions(game.id);
      if (!game.livePullId || sent.live[0]?.pullId === game.livePullId) return versionsOf(game, sent);
      return own(slug, userId, async (store, game) => versionsOf(game, await versionsWritten(store, game, clock)));
    },
    /** Names the version that was sent last after what its maker said is new in it. */
    nameVersion: (slug: string, userId: string, name: string) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (game.pendingPullId) await store.versionNamed(game.id, game.pendingPullId, name);
      }),
    /**
     * Gives players an older version again, or a newer one they had before. A person checked it then, so it doesn't wait for another
     * (owner, 2026-12-05). What waits for a check goes on waiting.
     */
    useVersion: (slug: string, userId: string, number: unknown) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (game.state !== "live") throw new GameError(w.live);
        const sent = await versionsWritten(store, game, clock),
          all = versionsOf(game, sent);
        const version = all.find(one => one.number === number);
        if (!version) throw new GameError(w.missing, 404);
        if (version.state === "live") return all;
        if (!version.ready) throw new GameError(pickVersionWords(asked()).notReady, 409);
        const { pullId } = sent.sent.find(one => one.number === number)!,
          had = all.find(one => one.state === "live");
        // Words that wait for a check alone go out with the version players have, which is this one from here on.
        const waits = game.pendingPullId !== null && game.pendingPullId === game.livePullId;
        await store.save(game.id, {
          livePullId: pullId,
          ...(waits && { pendingPullId: pullId, changedAt: changed(game, clock) }),
        });
        await store.versionLive(
          game.id,
          pullId,
          now(clock),
          sent.live.find(one => one.pullId === pullId)!,
        );
        await store.notedLines(
          game,
          [{ what: "used", before: had && { version: had.number }, after: { version: version.number }, out: true }],
          now(clock),
        );
        return versionsOf(
          { ...game, livePullId: pullId, ...(waits && { pendingPullId: pullId }) },
          await store.versions(game.id),
        );
      }),
    deleteLeftFiles: (slug: string, userId: string) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (game.state !== "taken_off") throw new GameError(w.off);
        const pulls = await store.pullIds(game.id);
        await store.save(game.id, {
          livePullId: null,
          pendingPullId: null,
          pullProblem: NO_PULL,
          changedAt: changed(game, clock),
        });
        await store.versionsGone(game.id, now(clock));
        return pulls.map(id => `files/${game.publicId}/${id}/`);
      }),
    /** Puts a game back that its maker took off. With `seen` an Owner looked at what someone else changed in it, as it was then. */
    putBack: (slug: string, userId: string, seen?: Date | null) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (game.state !== "taken_off") throw new GameError(w.off);
        if (!canPutBack(game)) {
          if (seen === undefined) await mustLook(store, game);
          return send(store, game, clock, false, seen);
        }
        return store.save(game.id, { state: "live" });
      }),
    throwAway: (slug: string, userId: string) =>
      own(slug, userId, async (store, game) => {
        forOwner(game);
        if (
          game.state !== "draft" &&
          game.state !== "taken_off" &&
          (game.everLive || !["waiting", "sent_back"].includes(game.state))
        )
          throw new GameError(w.throw);
        await store.discardHeld(game.id);
        await store.save(game.id, {
          state: "thrown_away",
          slug: "x-" + game.publicId,
          livePullId: null,
          pendingPullId: null,
          pendingSince: null,
          changedAt: changed(game, clock),
          toFix: [],
          ...clearedHeld,
        });
        await store.versionsGone(game.id, now(clock));
        return ["files", "clips", "pictures", "uploads"].map(folder => folder + "/" + game.publicId + "/");
      }),
    takeBackHeld: (slug: string, userId: string, part?: string) =>
      own(slug, userId, async (store, game) => {
        if (game.state !== "live") throw new GameError(w.live);
        if (
          part
            ? OWNERS_PARTS.includes(part)
            : OWNERS_PARTS.some(one => Object.hasOwn(game.heldAnswers ?? {}, one)) || game.pendingPullId
        )
          forOwner(game);
        const keys: string[] = [];
        const data: Changes = { changedAt: changed(game, clock) };
        if (part) {
          if (part === "page_look") {
            if (!game.heldBannerKey && !game.heldAnswers?.page_look) throw new GameError(w.invalid);
            Object.assign(data, withoutHeld(game, part), { heldBannerKey: null });
            if (game.heldBannerKey) keys.push(game.heldBannerKey);
          } else {
            if (!(part === "age_rating" && game.heldAgeRating) && !Object.hasOwn(game.heldAnswers ?? {}, part))
              throw new GameError(w.invalid);
            Object.assign(data, withoutHeld(game, part as keyof HeldAnswers));
          }
          data.toFix = game.toFix.filter(item => item !== part);
          if (part === "files") {
            data.pullProblem = null;
            data.pendingPullId = game.pendingSince ? game.livePullId : null;
          }
        } else {
          Object.assign(data, clearedHeld, { pendingPullId: null, pullProblem: null });
          keys.push(...(await store.discardHeld(game.id)));
          if (game.heldBannerKey) keys.push(game.heldBannerKey);
        }
        if (!part || !hasChanges({ ...game, ...data }))
          Object.assign(data, { pendingPullId: null, pendingSince: null, toFix: [] });
        staysWhole(game, data, clock);
        await store.save(game.id, data);
        if (part) {
          await store.uncredit(game.id, [part as Part]);
          await settle(store, { ...game, ...data });
        }
        return keys;
      }),
  };
}

export type Decision = {
  state: State;
  pullId: string;
  seen: Date | null;
} & ({ decision: "accepted" } | { decision: "sent_back"; parts: Part[] } | { decision: "taken_down"; reason: string });

const conflict = () => new GameError(w.changed, 409);
const RESET = { pendingSince: null, pendingPullId: null, changedAt: null };
type Kind<D extends Decision["decision"]> = Extract<Decision, { decision: D }>;

/** Writes down what a person decided about a game that waits, or takes one down. Answers the files nothing uses any more. */
export function applyDecision(
  id: string,
  decision: Decision,
  clock: Clock = systemClock,
  repository = gamesRepository(),
) {
  return repository.byId(id, async (store, game) => {
    if (game.state !== decision.state || game.changedAt?.getTime() !== decision.seen?.getTime()) throw conflict();
    if (decision.decision === "taken_down") return takeDown(store, game, decision, clock);
    if (
      !(game.state === "live" || game.state === "waiting") ||
      !game.pendingSince ||
      game.pendingPullId !== decision.pullId ||
      !(await store.ownsPull(id, decision.pullId)) ||
      game.pullProblem
    )
      throw conflict();
    return decision.decision === "sent_back"
      ? sendBack(store, game, decision)
      : letIn(store, game, decision.pullId, clock);
  });
}

async function takeDown(store: GameStore, game: MakerGame, { pullId, reason }: Kind<"taken_down">, clock: Clock) {
  if (
    (!["live", "taken_off"].includes(game.state) && !game.everLive) ||
    !reason.trim() ||
    [...reason].length > 500 ||
    pullId !== (game.livePullId ?? game.pendingPullId ?? game.newestPullId)
  )
    throw conflict();
  if (game.state === "live") await store.notedThrown(game.id, now(clock));
  return leaveLive(store, game, "taken_down", reason, clock);
}

async function sendBack(store: GameStore, game: MakerGame, { parts }: Kind<"sent_back">) {
  if (!parts.length) throw new GameError(w.invalid);
  const rejected = parts.includes("page_look") && game.heldBannerKey;
  await store.save(game.id, {
    ...RESET,
    state: game.state === "live" ? "live" : "sent_back",
    toFix: parts,
    ...(rejected && { heldBannerKey: null }),
    ...(game.everLive && game.pendingPullId !== game.livePullId && { pendingPullId: game.pendingPullId }),
  });
  return rejected ? [rejected] : [];
}

/** When a game that is let in comes out: its own day while that is ahead, or now. A live game keeps its day unless a new one waited. */
function releaseOn({ releasedAt }: Changes, game: MakerGame, at: Date) {
  if (releasedAt === undefined && game.state === "live") return game.releasedAt;
  const release = releasedAt === undefined ? game.releasedAt : releasedAt;
  return release && release > at ? release : at;
}

async function letIn(store: GameStore, game: MakerGame, pullId: string, clock: Clock) {
  const { id } = game,
    at = now(clock),
    changes = mergedAnswers(game);
  // Held against what was written down, not against the game: one that isn't live has its new age on it already.
  const rated = {
    ageRating: changes.ageRating ?? game.ageRating,
    contentMarks: changes.contentMarks ?? game.contentMarks,
  };
  if (rated.ageRating === "age_18" && !isAdultOn(game.adultOn, clock)) throw new GameError(words.content.adult);
  const [last] = (await versionsWritten(store, game, clock)).live;
  if (last?.pullId !== pullId || !sameRating(last, rated)) await store.versionLive(id, pullId, at, rated);
  await store.save(id, {
    ...changes,
    ...clearedHeld,
    ...RESET,
    state: "live",
    livePullId: pullId,
    releasedAt: releaseOn(changes, game, at),
    playsOn: playsOnFromControls(changes.controls ?? game.controls),
    stateReason: null,
    toFix: [],
    ...(!game.everLive && { acceptedSeenAt: null }),
  });
  await store.uncredit(id);
  await store.dropAsk(id);
  await store.notedOut(id, at);
  const unused = game.state === "live" ? await store.promoteMedia(id, at) : [];
  if (game.heldBannerKey && game.bannerKey && game.bannerKey !== game.heldBannerKey) unused.push(game.bannerKey);
  return unused;
}

/**
 * Takes back a take-down. A game that was live then is live again, as Put it back does for one its maker took off. One its
 * maker had already taken off, or whose files are gone, is off Ruken, and its maker puts it back. False when it isn't down.
 */
export function undoTakeDown(id: string, wasUp: boolean, repository = gamesRepository()) {
  return repository.byId(id, async (store, game) => {
    if (game.state !== "taken_down") return false;
    await store.save(id, {
      state: wasUp && canPutBack({ ...game, state: "taken_off" }) ? "live" : "taken_off",
      stateReason: null,
    });
    return true;
  });
}

/** New files came. `noted` writes that in the game's history, when they aren't sent or said there already. */
export function pullLanded(
  id: string,
  pullId: string,
  clock: Clock = systemClock,
  repository = gamesRepository(),
  noted = false,
) {
  return repository.byId(id, async (store, game) => {
    if (game.state === "taken_down" || !(await store.ownsPull(id, pullId))) throw new GameError(w.changed, 409);
    if (game.state === "live" && game.pendingSince) mustBeWhole(game, clock);
    await store.save(id, {
      pullProblem: null,
      pendingPullId: game.state === "draft" ? null : pullId,
      changedAt: changed(game, clock),
      toFix: game.toFix.filter(part => part !== "files"),
    });
    // It takes the place of the one that waited, so it is sent too.
    if (game.pendingSince) await store.versionSent(id, pullId, now(clock));
    if (noted) await store.notedLines(game, [{ what: "files" }], now(clock));
  });
}

/** Says that a game's files come from this .zip from here on. A live game says so once a person let them in. */
export function zipLanded(id: string, zipName: string, clock: Clock = systemClock, repository = gamesRepository()) {
  return repository.byId(id, async (store, game) => {
    const files = { repoFullName: null, repoBranch: null, repoFolder: "", zipName };
    const madeWith = game.heldAnswers?.files?.madeWith ?? game.madeWith ?? "other";
    const data: Changes =
      game.state === "live" ? { heldAnswers: { ...game.heldAnswers, files: { ...files, madeWith } } } : files;
    await store.save(id, data);
    await store.noted(game, { ...game, ...data } as MakerGame, now(clock));
    await store.credit(id, ["files"], now(clock));
  });
}

export function pullRefused(id: string, problem: string, clock: Clock = systemClock, repository = gamesRepository()) {
  return repository.byId(id, async (store, game) => {
    if (game.state === "taken_down") throw new GameError(w.locked);
    await store.save(id, { pullProblem: problem, changedAt: changed(game, clock) });
  });
}

export function setPlaytestAsking(id: string, asking: boolean, repository = gamesRepository()) {
  return repository.byId(id, async (store, game) => {
    if (game.state !== "live") throw new GameError(w.live);
    await store.save(id, { playtestAsking: asking });
  });
}
