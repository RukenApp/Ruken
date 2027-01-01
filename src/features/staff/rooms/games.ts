import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { pickSellingWords } from "../../../lib/words/selling/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty, type Whose } from "../../actions/actions.ts";
import { GAME_PARTS, NOTE_LETTERS, type Fix } from "../../checks/checks.ts";
import { recordLines } from "../../record/record.ts";
import { GameError } from "../../games/games.ts";
import { mayLockPosts } from "../../looks/looks.ts";
import { storePaymentsOf } from "../../store/store.ts";
import { caseView, findingsOf, revision } from "../case.ts";
import { may } from "../jobs.ts";
import { sentAt, storeNow, storesOffNow, turnStore, withWords, type StoreTurn } from "../repository.ts";
import type { GameStore, ReportQueue } from "../views.ts";
import { findingFor, seriousFirst } from "./ai.ts";
import { mayLock } from "./child-safety.ts";
import { whyIn } from "./people.ts";
import { ownFor, pressOf, restOf, TAKES_DOWN, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";
import type { Languages, Listing, Review } from "../views.ts";

const words = pickMakerWords("en").checks;

export async function queue({ checks, userId }: Access) {
  const { waiting, week } = await checks.list(userId);
  const rows = await seriousFirst(
    waiting.filter(game => !game.decided),
    game => ({ purpose: "game", kind: "game", id: game.id, since: sentAt(game) }),
  );
  return {
    waiting: rows.map(({ game, name, maker, kind, since, flagged, seen }) => ({
      game,
      name,
      maker,
      kind,
      since,
      flagged,
      seen,
    })),
    listings: await checks.listings(userId),
    week,
    now: systemClock.epochMs(),
  };
}

export type StoreRoot = Partial<Pick<AppRoot, "auth">>;
/** Whether anybody can buy an extra here. Where nobody can, no store is there to turn off. */
const sells = ({ auth }: StoreRoot) => !!auth && storePaymentsOf({ auth }).name !== "off";

/** A game's store on its page, or on its reports, for whoever may turn it, and for the others while it is off. `whose` is who made and reported it. */
export async function storeOf({ staff, slug }: Access, root: StoreRoot, whose: Whose): Promise<GameStore | null> {
  if (!sells(root)) return null;
  const { maker, extras, off } = await storeNow(slug);
  const can =
    !!(extras || off) && may(staff.job, staff.ticks, "reports") && !(await ownFor({ staff, power: "reports" }, whose));
  return off || can ? { maker, off, can } : null;
}

/** The games whose store is off, for the list of reports, each only for someone who may turn it on again. */
export async function storesOff(access: Access, root: StoreRoot): Promise<ReportQueue["stores"]> {
  if (!sells(root)) return [];
  const all = await Promise.all(
    (await storesOffNow()).map(async store =>
      (await ownFor(access, (await access.checks.whoseGame(access.userId, store.slug)).down)) ? [] : [store],
    ),
  );
  return all.flat();
}

/** The calls on a game that its page names once nothing about it waits. A take-down is one only while the game is off: it may have been put back since. */
const CALLS: Record<string, NonNullable<Review["decision"]>["did"]> = {
  "game.let_in": "gameIn",
  "game.send_back": "gameBack",
  "game.take_down": "tookDown",
  "report.game.take_down": "tookDown",
};

export async function review(access: Access, root: StoreRoot) {
  const { checks, userId, slug } = access;
  const game = await checks.gameForReview(userId, slug);
  if (!["live", "waiting", "taken_off", "sent_back"].includes(game.state)) throw new GameError(words.missing, 404);
  const { notCopied, day, ...view } = caseView(game, await checks.files(userId, game)),
    whose = await checks.whoseGame(userId, slug);
  // Someone who reported the game may still let it in or send it back, but not take it down. For who sent it back it is the other way round.
  const letIn = await ownFor(access, whose.check),
    down = await ownFor(access, whose.down, TAKES_DOWN);
  const can = { canPlay: view.canPlay && !letIn, waiting: view.waiting && !letIn, canRemove: view.canRemove && !down };
  const rest = notCopied
    ? ("not_copied" as const)
    : can.waiting && view.canRemove
      ? restOf(down)
      : can.canRemove && view.waiting && letIn
        ? letIn === "first_call"
          ? ("let_in_first" as const)
          : ("let_in" as const)
        : null;
  const { id, pendingSince, changedAt } = game;
  const waits = pendingSince && !day,
    asked = waits ? await checks.asked(id) : null;
  // A game somebody asked about waits again as it was, so what the AI found before still holds.
  const ai = waits
    ? await findingFor(access, {
        purpose: "game",
        kind: "game",
        id,
        since: asked ? new Date(0) : sentAt({ pendingSince, changedAt }),
      })
    : null;
  const calls = Object.keys(CALLS).filter(action => game.state === "taken_off" || CALLS[action] !== "tookDown");
  const [last] = waits
    ? []
    : (await recordLines({ see: "every", about: { kind: "game", id }, any: { actions: calls } }))!.lines;
  const decision = last
    ? { did: CALLS[last.action]!, by: { actor: last.actor, actorName: last.actorName }, at: last.at, day: day ?? null }
    : null;
  const lock = await mayLock(access, whose.down.writer);
  return {
    ...(lock ? await withWords(view) : view),
    ...can,
    played: can.waiting && (await checks.played(userId, game)),
    decision,
    rest,
    ai,
    asked,
    own: can.waiting || can.canRemove || notCopied ? null : (letIn ?? down),
    lock,
    locks: mayLockPosts(access.looks),
    store: await storeOf(access, root, whose.down),
  };
}

function fixes(parts: unknown) {
  if (!Array.isArray(parts)) throw new GameError(words.tick);
  return parts.map((item: Partial<Fix> | null): Fix => {
    const part = GAME_PARTS.find(key => key === item?.part);
    if (!part || typeof item?.reason !== "string" || (item.note != null && typeof item.note !== "string"))
      throw new GameError(words.reason);
    return { part, reason: item.reason, note: item.note };
  });
}

/**
 * The most bytes a call on a game can be: a full note on every part, and the "Take it down" note that may be typed too. JSON
 * writes a letter of any script in 4 bytes or fewer, and in 6 when it has to be escaped. The rest is what any press may be.
 */
export const DECIDE_GAME_BYTES = (GAME_PARTS.length + 1) * NOTE_LETTERS * 6 + 8192;

/** A call on a game waiting to get in. "Play it yourself" is one too, because it opens a session on the game's own address. */
export const decideGame: PressRun = async (access, body) => {
  const { checks, userId, slug } = access,
    press = pressOf(access, body.do === "take-down" ? TAKES_DOWN : undefined);
  // The features below staff keep their own check of who may do this, and it comes before anything the body says.
  await checks.requireStaff(userId);
  if (typeof body.version !== "string") throw new GameError(words.changed, 409);
  const game = await checks.gameForReview(userId, slug);
  if (revision(game) !== body.version) throw new GameError(words.changed, 409);
  const limited = await tooMany(access);
  if (limited) return limited;
  const seen = game.changedAt?.toISOString();
  const reason = typeof body.reason === "string" ? body.reason : "";
  switch (body.do) {
    case "look":
      return Response.json(await checks.look(press, game, body.runs === true));
    case "accept":
      return Response.json(await checks.decide(press, game, { do: "accept", seen }));
    case "send-back":
      return Response.json(await checks.decide(press, game, { do: "send-back", parts: fixes(body.parts), seen }));
    case "take-down":
      return Response.json(await checks.decide(press, game, { do: "take-down", reason, seen }));
    default:
      throw new GameError(words.action);
  }
};

/** An extra, an achievement or a version that waits for a check, for the page. */
export async function listingCase(access: Access, id: string): Promise<Listing> {
  const { view, writer } = await access.checks.listing(access.userId, id),
    lock = await mayLock(access, writer);
  const inStore = view.kind === "extra" ? view.out?.picture : null,
    shown = view.kind === "extra" ? [...new Set([view.asked.picture, inStore])] : [];
  const pictures = shown.flatMap(src =>
    src ? [{ key: src.slice("/media/".length), src, held: src !== inStore }] : [],
  );
  const found =
    view.kind === "edition" && view.files.flags
      ? {
          findings: findingsOf({
            flags: view.files.flags,
            outsideHosts: view.files.outside,
            unlistedHosts: view.files.unlisted,
          }),
        }
      : {};
  return {
    ...view,
    ...found,
    own: await ownFor(access, { writer, reporters: [] }),
    played: view.kind !== "language" && (await access.checks.playedListing(access.userId, id)),
    lock,
    locks: mayLockPosts(access.looks),
    pictures: lock ? (await withWords({ clips: [], pictures })).pictures : pictures,
  };
}

/** Every language of one game that waits, for one yes to them all. The page sends each its own answer, so each has its own line in the record. */
export async function languagesCase(access: Access): Promise<Languages> {
  const { view, writer } = await access.checks.languages(access.userId, access.slug);
  return { ...view, own: await ownFor(access, { writer, reporters: [] }) };
}

/** An answer about an extra or an achievement, or "Play it yourself", which opens the game it is in. */
export const decideListing: PressRun = async (access, body, { params }) => {
  const { checks, userId } = access,
    press = pressOf(access),
    id = params.listing!,
    { version, decision, reasons, note = null } = body;
  await checks.requireStaff(userId);
  if (typeof version !== "number") throw new GameError(words.changed, 409);
  const limited = await tooMany(access);
  if (limited) return limited;
  if (body.do === "look") return Response.json(await checks.lookListing(press, id, version, body.runs === true));
  if (decision === "accepted") return Response.json(await checks.decideListing(press, id, { version, decision }));
  if (decision !== "sent_back") throw new GameError(words.action);
  if (
    !Array.isArray(reasons) ||
    !reasons.every(reason => typeof reason === "string") ||
    (note !== null && typeof note !== "string")
  )
    throw new GameError(pickSellingWords("en").check.reason);
  return Response.json(await checks.decideListing(press, id, { version, decision, reasons, note }));
};

/** What a press on a store sent, or null for any other shape. */
function turnIn({ off, why: typed, at, ...rest }: Record<string, unknown>): StoreTurn | null {
  if (Object.keys(rest).length) return null;
  const why = whyIn(typed);
  if (off === true && why && at === undefined) return { off, why };
  return off === false && typed === undefined && typeof at === "string" ? { off, at } : null;
}

/** Turns one game's store off, with a why, or back on. Players keep what they bought. The answer is the store as it is now. */
export const pressStore: PressRun = async (access, body, { locals }) => {
  const turn = turnIn(body);
  if (!turn) return empty(400);
  if (!sells(locals.root)) return empty(404);
  const limited = await tooMany(access);
  if (limited) return limited;
  const no = await turnStore(pressOf(access), access.slug, turn);
  if (no === "missing") return empty(404);
  const now = { off: (await storeNow(access.slug)).off };
  return no ? Response.json({ says: pickStaffWords("en").shell.fresh, now }, { status: 409 }) : Response.json(now);
};
