import { offNow } from "../../lib/hidden.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { markOff } from "../../lib/files/off.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import { deleteRemoved, GameError, type Decision, type Hand, type StillOpen } from "../games/games.ts";
import type { AppealState, Decider } from "../actions/actions.ts";
import { blot, type NewLine, type Press } from "../record/record.ts";
import { reportsOpen } from "../kit/kit.ts";
import { dropPicture } from "../store/store.ts";
import { acceptanceWords } from "./acceptance.ts";
import { sendDay } from "./decision-day.ts";
import type { ListingCall } from "./listings.ts";
import type { Call, ReviewSnapshot } from "./ports.ts";
import { askable, checksRepository, sentOrChanged, type Tx } from "./repository.ts";
import { heldParts, lookAnswer, standing, type Case } from "./review.ts";
import type { ReviewOrder } from "./review-order.ts";
import { dayWords, decisionDaysDue, nextDecisionDay } from "./seats.ts";
import { makerWords, noteProblem, NOTE_LETTERS, type ObviousNo, partsProblem, typedReasons } from "./send-back.ts";
import { mayCheck, mayReadReports, ownerPhone } from "./staff.ts";

const words = inAsked(language => pickMakerWords(language).checks);
const staff = inAsked(language => pickMakerWords(language).staff);

type ReportCase = NonNullable<Awaited<ReturnType<ReturnType<typeof checksRepository>["reportCase"]>>>;
async function reportVersion(game: ReportCase) {
  const bytes = new TextEncoder().encode(JSON.stringify(game));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), byte =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
/**
 * Who a line names: the person who decides, or Ruken for the review job (no `by`), which has a secret and no person. A case of
 * their own (no `press`) is not theirs to decide, and answers as a missing one does.
 */
function named(by: Decider | null, press: Press | null): { actor: "system" } | ({ actor: "person" } & Press) {
  if (!by) return { actor: "system" };
  if (!press) throw new GameError(words.missing, 404);
  return { actor: "person", ...press };
}
const ACTIONS = {
  accept: "let_in",
  "send-back": "send_back",
  "take-down": "take_down",
  "leave-up": "leave_up",
} as const;
const conflict = () => new GameError(words.changed, 409);

function checkSnapshot(before: ReviewSnapshot, after: ReviewSnapshot, call: Call) {
  if (
    before.state !== after.state ||
    before.pendingPullId !== after.pendingPullId ||
    before.livePullId !== after.livePullId ||
    before.pendingSince?.getTime() !== after.pendingSince?.getTime() ||
    before.changedAt?.getTime() !== after.changedAt?.getTime()
  )
    throw conflict();
  if (call.seen !== undefined || (call.do === "accept" && after.changedAt)) {
    if (Date.parse(call.seen ?? "") !== after.changedAt?.getTime()) throw conflict();
  }
}

function decisionFor(game: Case, call: Call): Decision {
  const snapshot = { state: game.state, seen: game.changedAt };
  if (call.do === "take-down") {
    const problem = noteProblem(call.reason);
    if (problem) throw new GameError(problem);
    const pullId = game.livePullId ?? game.pendingPullId ?? game.pulls[0]?.id;
    if (!pullId || !["live", "taken_off", "waiting", "sent_back"].includes(game.state)) throw conflict();
    return { ...snapshot, pullId, decision: "taken_down", reason: call.reason.trim() };
  }
  if (
    !game.pendingSince ||
    !game.pendingPull ||
    game.pendingPull.gameId !== game.id ||
    !["live", "waiting"].includes(game.state) ||
    game.pullProblem
  )
    throw new GameError(words.noReview, 409);
  const pullId = game.pendingPull.id;
  if (call.do === "accept" && (game.heldAgeRating ?? game.ageRating) === "age_18" && offNow("adults"))
    throw new GameError(pickMakerWords(asked()).content.notNow, 409);
  if (call.do === "accept") return { ...snapshot, pullId, decision: "accepted" };
  const problem = partsProblem(call.parts);
  if (problem) throw new GameError(problem);
  const parts = call.parts.map(p => p.part);
  if (game.state === "live") {
    const allowed = new Set(["name", "one_line", "files", ...heldParts(game)]);
    if (parts.some(part => !allowed.has(part))) throw new GameError(words.liveParts);
  }
  return { ...snapshot, pullId, decision: "sent_back", parts };
}

export function createChecks(
  root: Pick<AppRoot, "play" | "files"> & Partial<Pick<AppRoot, "auth">>,
  clock: Clock = systemClock,
  rows = checksRepository(clock),
) {
  const now = () => new Date(clock.epochMs());
  async function requireStaff(userId: string | null, reports = false) {
    if (!userId || !(reports ? mayReadReports : mayCheck)(await rows.roles(userId)))
      throw new GameError(words.missing, 404);
  }

  async function list(userId: string) {
    await requireStaff(userId);
    const waiting = (await rows.waiting()).map(game => {
      const { kind, decided } = standing(game);
      return {
        id: game.id,
        pendingSince: game.pendingSince!,
        changedAt: game.changedAt,
        game: game.slug,
        name: game.name,
        kind,
        decided,
        since: game.pendingSince!.toISOString(),
        maker: game.maker.name,
        flagged: !!game.pendingPull?.scan?.flags.length,
      };
    });
    const week = nextDecisionDay(now())!;
    return { waiting, week: { ...week, taken: await rows.taken(new Date(week.day)) } };
  }

  async function files(userId: string, game: Case) {
    await requireStaff(userId);
    return game.pendingPull?.gameId === game.id ? rows.files(game.pendingPull.id) : [];
  }

  async function reports(userId: string) {
    await requireStaff(userId, true);
    return rows.reports();
  }

  /** Every reported game, each with the version its case has. */
  async function reportQueue(userId: string) {
    await requireStaff(userId, true);
    return Promise.all(
      (await rows.reportCases(userId)).map(async ({ game, ...waiting }) => ({
        id: game.id,
        slug: game.slug,
        name: game.name,
        ...waiting,
        version: await reportVersion(game),
      })),
    );
  }

  async function gameForReview(userId: string, slug: string) {
    await requireStaff(userId);
    const game = await rows.game(slug);
    if (!game || game.state === "thrown_away") throw new GameError(words.missing, 404);
    return game;
  }

  /** Whose case a game is, for the page. */
  async function whoseGame(userId: string, slug: string) {
    await requireStaff(userId, true);
    return rows.whoseGame(slug);
  }

  /** `runs` is whether their browser can run an Unreal game. Without an address nothing was played, and no line says so. */
  async function look(by: Decider, game: Case, runs = true) {
    await requireStaff(by.actorId);
    const { answer, threads } = await open(by.actorId, by, game, runs);
    return { look: answer?.look, threads };
  }

  async function open(userId: string, by: Decider | null, game: Case, runs = true) {
    const pull = game.pendingPull;
    if (!game.pendingSince || !pull || pull.gameId !== game.id) throw new GameError(words.noReview, 409);
    const line = (press: Press | null): NewLine => ({
      ...named(by, press),
      at: now(),
      action: "game.look",
      room: "games",
      subjectKind: "game",
      subjectId: game.id,
    });
    const made = await rows.look(by, line, runs, root.play, userId, game, pull, clock.epochMs());
    if (!made) throw new GameError(words.unavailable, 503);
    return {
      answer:
        made.url === null
          ? undefined
          : lookAnswer(game, made.url, await rows.playedSeconds(game.id), root.play.siteOrigin),
      threads: made.threads,
    };
  }

  async function reported(userId: string, slug: string) {
    await requireStaff(userId, true);
    const [game, page] = await Promise.all([rows.reportCase(slug), rows.game(slug)]);
    if (!game || !page) throw new GameError(words.missing, 404);
    return {
      id: game.id,
      slug,
      name: game.name,
      state: game.state,
      reports: game.reports,
      page,
      version: await reportVersion(game),
    };
  }

  type Resolution = { do: "leave-up" } | Extract<Call, { do: "take-down" }>;
  async function resolveReports(by: Decider, slug: string, version: string, call: Resolution) {
    await requireStaff(by.actorId, true);
    const before = await rows.reportCase(slug);
    if (!before?.reports.length) throw conflict();
    return commit(by.actorId, by, before, call, { slug, version });
  }

  async function decide(by: Decider, before: ReviewSnapshot, call: Call) {
    await requireStaff(by.actorId);
    return commit(by.actorId, by, before, call);
  }

  /** The extras, achievements and versions that wait for a check, for the queue after the games. */
  async function listings(userId: string) {
    await requireStaff(userId);
    return rows.waitingListings();
  }

  /** One of them, for whoever answers about it, and who made it. */
  async function listing(userId: string, id: string) {
    await requireStaff(userId);
    const found = await rows.waitingListing(id);
    if (!found) throw new GameError(words.missing, 404);
    return found;
  }

  /** Every language of one game that waits, for whoever reads them together, and who wrote them. */
  async function languages(userId: string, slug: string) {
    await requireStaff(userId);
    const found = await rows.waitingLanguages(slug);
    if (!found) throw new GameError(words.missing, 404);
    return found;
  }

  /** Whether this person played what waits in a game, so its page asks for that before it offers a yes. */
  async function played(userId: string, game: Case) {
    await requireStaff(userId);
    return rows.played(userId, game);
  }
  async function playedListing(userId: string, id: string) {
    await requireStaff(userId);
    return rows.playedListing(userId, id);
  }

  /** Where its checker plays the game with it. */
  async function lookListing(by: Decider, id: string, version: number, runs = true) {
    await requireStaff(by.actorId);
    const made = await rows.lookListing(by, id, version, root.play, runs);
    if (!made) throw new GameError(words.unavailable, 503);
    return { look: made.url ?? undefined, threads: made.threads };
  }

  /** Accepts an extra or an achievement, which is out at once, or sends it back. No achievement is let in where none can be earned. */
  async function decideListing(by: Decider, id: string, call: ListingCall) {
    await requireStaff(by.actorId);
    const { check } = pickSellingWords(asked()),
      { auth } = root;
    await dropPicture(root.files, await rows.decideListing(by, id, call, !!auth && reportsOpen({ auth })), clock);
    return { says: call.decision === "accepted" ? check.accepted : check.returned };
  }

  type Locks = Parameters<Parameters<typeof rows.locked>[0]>[0];
  type Locked = NonNullable<Awaited<ReturnType<Locks["game"]>>>;

  /** Closes the reports that staff read about a game, and no other. */
  async function closeReported(
    tx: Locks,
    game: Locked,
    reports: { slug: string; version: string },
    call: Call | Resolution,
    at: Date,
  ) {
    const current = await tx.reportCase(reports.slug, game.id);
    if (!current || current.id !== game.id || (await reportVersion(current)) !== reports.version) throw conflict();
    // The game row blocks new references. Lock existing reports before closing just the set staff read.
    const outcome = call.do === "leave-up" ? "left_up" : "taken_down";
    const closed = await tx.closeReports(game.id, outcome, at, game.makerUserId);
    if (closed !== current.reports.length) throw conflict();
    return closed;
  }

  /** The next day that decisions go out on, whose news hasn't gone yet. */
  async function nextFreeDay(tx: Locks, at: Date) {
    let next = nextDecisionDay(at);
    while (next && (await tx.alreadySent(new Date(next.day)))) next = nextDecisionDay(next.at);
    return next;
  }

  /** What staff read once it is done. Without a day it is so at once. */
  function saidOf(
    name: string,
    call: Call,
    next: ReturnType<typeof nextDecisionDay> | null,
    taken: number,
    update: boolean,
  ) {
    if (call.do === "take-down") return words.down(name);
    if (call.do === "send-back") return words.sentBack(name, next && dayWords(next.day));
    return next ? words.accepted(name, dayWords(next.day), taken + 1, next.seats) : words.live(name, update);
  }

  async function commit(
    userId: string,
    by: Decider | null,
    before: ReviewSnapshot,
    call: Call | Resolution,
    reports?: { slug: string; version: string },
    ai?: { tx: Tx; aiCallId: string },
  ) {
    const { says, removed, down } = await rows.locked(async tx => {
      if (!(await tx.lock(before.id))) throw conflict();
      const game = await tx.game(before.id);
      if (!game) throw conflict();
      const who = named(
        by,
        by && (await tx.pressOn(by, game.id, reports || call.do === "take-down" ? "down" : "check")),
      );
      const decidedAt = new Date(Math.max(clock.epochMs(), Number(game.changedAt)));
      const record = (detail?: NewLine["detail"]) =>
        tx.record({
          // The maker is told a machine looked by finding the AI's line at the moment of the decision.
          ...who,
          at: ai ? decidedAt : now(),
          aiCallId: ai?.aiCallId,
          action: (reports ? "report.game." : "game.") + ACTIONS[call.do],
          room: reports ? "reports" : "games",
          subjectKind: "game",
          subjectId: game.id,
          detail,
          ...(call.do === "take-down" && { why: call.reason.trim() }),
          ...(call.do === "send-back" && { why: typedReasons(call.parts, note => blot(note, now())) }),
        });
      const closed = reports ? await closeReported(tx, game, reports, call, decidedAt) : 0;
      if (call.do === "leave-up") {
        await record({ reports: closed });
        return { says: staff.keep(game.name), removed: [], down: null };
      }
      checkSnapshot(before, game, call);
      const decision = decisionFor(game, call);
      const { kind, day } = standing(game);
      if (day) throw new GameError(words.decided(game.name, dayWords(day)), 409);
      // A person plays everything that gets in, as it was sent in or last changed. The review job has no person.
      if (by && call.do === "accept" && !(await tx.playedBy(by.actorId, game.id, sentOrChanged(game))))
        throw new GameError(words.unplayed);
      const next = kind === "game" && call.do !== "take-down" ? await nextFreeDay(tx, decidedAt) : null;
      const goesOutOn = next && new Date(next.day);
      const taken = goesOutOn ? await tx.taken(goesOutOn) : 0;
      if (next && call.do === "accept" && taken >= next.seats) throw new GameError(words.full, 409);
      if (call.do === "take-down" && !(await tx.owns(game.id, decision.pullId))) throw conflict();
      const removed = next ? [] : await tx.apply(game.id, decision);
      const parts = call.do === "send-back" ? call.parts.map(p => ({ ...p, note: p.note?.trim() || null })) : [];
      await tx.review(
        {
          gameId: game.id,
          staffUserId: userId,
          pullId: decision.pullId,
          decision: decision.decision,
          decidedAt,
          goesOutOn,
          wasUp: call.do === "take-down" ? game.state === "live" : null,
        },
        parts,
      );
      // Each part's reason is a code. What staff typed is the line's why, and stays whole with the review.
      await record(
        reports
          ? { reports: closed }
          : call.do === "send-back"
            ? Object.fromEntries(parts.map(({ part, reason }) => [part, reason]))
            : undefined,
      );
      const says = saidOf(game.name, call, next, taken, kind === "update");
      return { says, removed, down: call.do === "take-down" ? game.publicId : null };
    }, ai?.tx);
    // Whoever has it open can't open it again. The hourly job writes a mark that didn't get through (`keepOff`).
    if (down)
      await markOff(root.files, down).catch((error: unknown) =>
        console.error("game:off", error instanceof Error ? error.name : typeof error),
      );
    await deleteRemoved(root.files, removed, clock);
    return { says };
  }

  /**
   * The staff AI's one call on a game (staff spec, section 6.3.1): an obvious no goes back, in the transaction that keeps what
   * the AI said. It has no way to let one in. It answers false, and changes nothing, for a game that changed after `read`,
   * that is decided, that a person has opened or been asked about, or whose files a person already let in.
   */
  async function turnDown(tx: Tx, id: string, read: Date, reason: ObviousNo, aiCallId: string) {
    return rows.locked(async store => {
      const game = (await store.lock(id)) && (await store.game(id));
      if (
        !game?.pendingSince ||
        !game.pendingPull ||
        game.pullProblem ||
        !["waiting", "live"].includes(game.state) ||
        standing(game).day ||
        game.pendingPullId === game.livePullId ||
        game.pendingSince > read ||
        (game.changedAt && game.changedAt > read)
      )
        return false;
      const userId = await store.nobodys(id, game.pendingSince);
      if (!userId) return false;
      await commit(
        userId,
        null,
        game,
        { do: "send-back", parts: [{ part: "files", reason }], seen: game.changedAt?.toISOString() },
        undefined,
        { tx, aiCallId },
      );
      return true;
    }, tx);
  }

  /** A maker asks a different person to look at a game that was sent back or taken down. `stillOpen` is asked when the game has changed since. */
  async function askAgain(
    userId: string,
    slug: string,
    said: unknown,
    stillOpen: StillOpen,
    hand?: Hand,
    seen?: Date | null,
  ) {
    const why = typeof said === "string" ? said.trim() : "";
    if (!why || why.includes("\0")) throw new GameError(words.askWhy);
    if ([...why].length > NOTE_LETTERS) throw new GameError(words.long);
    if (!(await rows.askLimit(userId)).allowed) throw new GameError(words.askLater, 429);
    await rows.askAgain(userId, slug, why, stillOpen, hand, seen);
  }

  async function review(order: ReviewOrder) {
    const userId = await rows.firstGameStaff();
    if (!userId) throw new GameError(words.noStaff, 409);
    if (order.do === "list") {
      const { waiting, week } = await list(userId);
      return {
        says: words.list(waiting.length) + " " + words.seats(week.taken, week.seats, dayWords(week.day)),
        waiting: waiting.map(({ game, name, kind, decided, since }) => ({ game, name, kind, decided, since })),
      };
    }
    if (order.do === "reports") {
      const reported = await reports(userId);
      return { says: words.reports(reported.length), reported };
    }
    const game = await gameForReview(userId, order.game);
    // No browser is asked about here, so there is always an address.
    return order.do === "look" ? (await open(userId, null, game)).answer! : commit(userId, null, game, order);
  }

  async function sendOutDecisionDays() {
    const sent = new Set((await rows.sentDays()).map(row => +row.day));
    const says: string[] = [];
    for (const moment of decisionDaysDue(now())) {
      if (sent.has(Date.parse(moment.day))) continue;
      const line = await rows.locked(tx => sendDay(tx, moment));
      if (line) says.push(line);
    }
    return says;
  }

  async function makerState(userId: string, slug: string) {
    const game = await rows.makerState(userId, slug);
    if (!game) throw new GameError(words.missing, 404);
    const newest = game.reviews[0];
    const accepted =
      game.state === "live" && !game.acceptedSeenAt && newest?.decision === "accepted" && newest.goesOutOn
        ? await rows.acceptedCount(newest.goesOutOn)
        : null;
    const pending = game.pendingSince && game.pendingPullId;
    const first = game.state === "waiting" && !game.livePullId && !game._count.reviews;
    const waiting = pending ? words.waiting(first ? dayWords(nextDecisionDay(now())!.day) : null) : null;
    const fixes =
      !pending && newest?.decision === "sent_back" && ["live", "sent_back"].includes(game.state)
        ? newest.parts.map(p => ({
            part: p.part,
            reason: makerWords(p.part, p.reason, p.note, game.name),
            fixed: !game.toFix.includes(p.part),
          }))
        : [];
    // It still says so once the maker asked, while the game waits for the first person to look.
    const byAi = newest?.decision === "sent_back" && (await rows.byAi(game.id, newest.decidedAt));
    const look: AppealState | null = !newest
      ? null
      : ((await rows.askOn(newest.id)) ?? (askable(game, newest) ? "open" : null));
    return {
      state: game.state,
      reason: game.stateReason,
      releasedAt: game.releasedAt,
      accepted,
      waiting,
      fixes,
      byAi,
      look,
    };
  }

  return {
    requireStaff,
    list,
    files,
    reports,
    reportQueue,
    reported,
    resolveReports,
    gameForReview,
    whoseGame,
    look,
    decide,
    listings,
    listing,
    languages,
    played,
    playedListing,
    lookListing,
    decideListing,
    review,
    sendOutDecisionDays,
    makerState,
    turnDown,
    askAgain,
    markAcceptedSeen: rows.markAcceptedSeen,
    limit: rows.limit,
    asked: rows.asked,
    acceptance: async () => acceptanceWords(await rows.acceptance()),
    grantFirstOwner: (phone: string) => rows.grantFirstOwner(ownerPhone(phone)),
  };
}
